-- مخطط قاعدة البيانات - PostgreSQL 16+. الشرح في docs/03-data-model.md.
-- كل الأوقات timestamptz (UTC)، وكل المبالغ بالقرش، وكل الدرجات بأعشار الدرجة (1.5 = 15).

CREATE TYPE user_role          AS ENUM ('student', 'teacher', 'staff');
CREATE TYPE enrollment_status  AS ENUM ('pending', 'active', 'cancelled');
CREATE TYPE exam_section       AS ENUM ('reading', 'logic', 'biology', 'chemistry', 'physics_math');
CREATE TYPE session_status     AS ENUM ('scheduled', 'live', 'ended', 'cancelled');
CREATE TYPE recording_status   AS ENUM ('none', 'processing', 'ready', 'failed');
CREATE TYPE question_level     AS ENUM ('easy', 'hard');
CREATE TYPE question_pool      AS ENUM ('practice', 'full_exam');
CREATE TYPE exam_kind          AS ENUM ('simple', 'hard', 'cumulative', 'daily_review', 'chapter', 'subject', 'full');
CREATE TYPE attempt_status     AS ENUM ('in_progress', 'submitted', 'expired');
CREATE TYPE item_origin        AS ENUM ('new', 'retry', 'fallback');
CREATE TYPE payment_method     AS ENUM ('bank_transfer', 'instapay', 'other');

-- ===== الدفعة والحسابات =====

CREATE TABLE cohorts (
  id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name                 text NOT NULL,
  starts_on            date NOT NULL,
  ends_on              date NOT NULL,              -- يوم امتحان IMAT، يتغير من لوحة التحكم
  second_due_on        date NOT NULL,              -- القيمة المبدئية لميعاد الدفعة التانية
  grace_days           smallint NOT NULL DEFAULT 3  CHECK (grace_days >= 0),
  reminder_days        smallint NOT NULL DEFAULT 7  CHECK (reminder_days >= 0),
  teacher_change_days  smallint NOT NULL DEFAULT 7  CHECK (teacher_change_days >= 0),
  share_starts_at_rank integer  NOT NULL DEFAULT 31 CHECK (share_starts_at_rank > 0),
  qa_hours             smallint NOT NULL DEFAULT 12 CHECK (qa_hours > 0),
  price_piastres       bigint CHECK (price_piastres > 0),   -- سعر الاشتراك الكامل
  is_current           boolean NOT NULL DEFAULT false,      -- الدفعة اللي التسجيل مفتوح فيها
  CHECK (ends_on > starts_on)
);
CREATE UNIQUE INDEX one_current_cohort ON cohorts (is_current) WHERE is_current;

CREATE TABLE users (
  id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  role                 user_role NOT NULL,
  is_owner             boolean NOT NULL DEFAULT false,   -- يقدر يضيف ويقفل حسابات الفريق
  full_name            text NOT NULL,
  phone                text NOT NULL UNIQUE CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),
  email                text,
  password_hash        text,
  disabled_at          timestamptz,
  created_at           timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT is_owner OR role = 'staff')
);

CREATE TABLE login_failures (
  phone  text NOT NULL,
  at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON login_failures (phone, at);

-- لينك أول دخول أو تغيير كلمة السر، بيطلعه الفريق
CREATE TABLE password_links (
  token_hash  bytea PRIMARY KEY,
  user_id     bigint NOT NULL REFERENCES users,
  created_by  bigint NOT NULL REFERENCES users,
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz
);

CREATE TABLE devices (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id      bigint NOT NULL REFERENCES users,
  token_hash   bytea NOT NULL UNIQUE,
  label        text NOT NULL,                      -- مثال: Chrome على Android
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at   timestamptz,
  revoked_by   bigint REFERENCES users,
  UNIQUE (id, user_id)
);
CREATE INDEX devices_active ON devices (user_id) WHERE revoked_at IS NULL;

CREATE TABLE auth_sessions (
  token_hash  bytea PRIMARY KEY,
  user_id     bigint NOT NULL,
  device_id   bigint NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  FOREIGN KEY (device_id, user_id) REFERENCES devices (id, user_id)
);
CREATE INDEX ON auth_sessions (device_id);

-- أقصى عدد أجهزة = 2. القفل على صف المستخدم بيمنع دخول جهازين في نفس اللحظة.
CREATE FUNCTION enforce_device_limit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1 FROM users WHERE id = NEW.user_id FOR UPDATE;
  IF (SELECT count(*) FROM devices WHERE user_id = NEW.user_id AND revoked_at IS NULL) >= 2 THEN
    RAISE EXCEPTION 'device_limit_reached' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER devices_limit BEFORE INSERT ON devices
  FOR EACH ROW EXECUTE FUNCTION enforce_device_limit();

CREATE TABLE enrollments (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id        bigint NOT NULL REFERENCES users,
  cohort_id         bigint NOT NULL REFERENCES cohorts,
  status            enrollment_status NOT NULL DEFAULT 'pending',
  is_renewal        boolean NOT NULL DEFAULT false,
  parent_name       text,
  parent_phone      text CHECK (parent_phone ~ '^\+[1-9][0-9]{7,14}$'),
  activated_at      timestamptz,
  activated_by      bigint REFERENCES users,
  manual_block_at   timestamptz,                  -- إيقاف يدوي من الفريق
  consented_at      timestamptz,                  -- الموافقة على سياسة الخصوصية
  created_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, cohort_id),
  CHECK (status <> 'active' OR activated_at IS NOT NULL)
);

-- ===== المدفوعات =====

CREATE TABLE installments (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  enrollment_id  bigint NOT NULL REFERENCES enrollments,
  number         smallint NOT NULL CHECK (number > 0),
  amount_piastres bigint NOT NULL CHECK (amount_piastres > 0),
  due_on         date NOT NULL,
  UNIQUE (enrollment_id, number),
  UNIQUE (id, enrollment_id)
);

CREATE TABLE payments (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  enrollment_id   bigint NOT NULL,
  installment_id  bigint NOT NULL,
  amount_piastres bigint NOT NULL CHECK (amount_piastres <> 0),
  method          payment_method NOT NULL,
  reference       text,
  paid_at         timestamptz NOT NULL,           -- وقت التحويل الفعلي
  recorded_at     timestamptz NOT NULL DEFAULT now(),
  recorded_by     bigint NOT NULL REFERENCES users,
  reverses_id     bigint UNIQUE REFERENCES payments,
  FOREIGN KEY (installment_id, enrollment_id) REFERENCES installments (id, enrollment_id),
  CHECK ((reverses_id IS NULL AND amount_piastres > 0) OR (reverses_id IS NOT NULL AND amount_piastres < 0))
);
CREATE INDEX ON payments (enrollment_id);

-- ===== المنهج =====

CREATE TABLE subjects (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code         text NOT NULL UNIQUE,
  name_ar      text NOT NULL,
  section      exam_section,                      -- NULL = المادة مش داخلة في الشامل
  sort         integer NOT NULL
);

CREATE TABLE subject_teachers (
  cohort_id   bigint NOT NULL REFERENCES cohorts,
  subject_id  bigint NOT NULL REFERENCES subjects,
  teacher_id  bigint NOT NULL REFERENCES users,
  PRIMARY KEY (cohort_id, subject_id, teacher_id)
);

-- تاريخ المدرس الأساسي محفوظ، والحالي هو اللي ends_at بتاعه فاضي
CREATE TABLE primary_teachers (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  enrollment_id  bigint NOT NULL REFERENCES enrollments,
  subject_id     bigint NOT NULL REFERENCES subjects,
  teacher_id     bigint NOT NULL REFERENCES users,
  starts_at      timestamptz NOT NULL DEFAULT now(),
  ends_at        timestamptz,
  created_by     bigint NOT NULL REFERENCES users,
  changed_by     bigint REFERENCES users,          -- مين اللي نقل الطالب من المدرس ده
  CHECK (ends_at IS NULL OR ends_at >= starts_at)
);
CREATE UNIQUE INDEX primary_teacher_current ON primary_teachers (enrollment_id, subject_id) WHERE ends_at IS NULL;
CREATE INDEX ON primary_teachers (teacher_id) WHERE ends_at IS NULL;

CREATE TABLE chapters (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  subject_id  bigint NOT NULL REFERENCES subjects,
  code        text NOT NULL UNIQUE,
  title       text NOT NULL,
  sort        integer NOT NULL
);

-- lesson = درس في المنهج. نفس الدرس بيشرحه مدرسين في حصتين مختلفتين.
CREATE TABLE lessons (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chapter_id  bigint NOT NULL REFERENCES chapters,
  code        text NOT NULL UNIQUE,
  title       text NOT NULL,
  sort        integer NOT NULL
);

CREATE TABLE topics (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lesson_id   bigint NOT NULL REFERENCES lessons,
  name        text NOT NULL,
  UNIQUE (lesson_id, name),
  UNIQUE (id, lesson_id)
);

CREATE TABLE study_files (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cohort_id    bigint NOT NULL REFERENCES cohorts,
  lesson_id    bigint NOT NULL REFERENCES lessons,
  title        text NOT NULL,
  storage_key  text NOT NULL,
  uploaded_by  bigint NOT NULL REFERENCES users,
  uploaded_at  timestamptz NOT NULL DEFAULT now(),
  removed_at   timestamptz
);

-- ===== الحصص والفيديو =====

CREATE TABLE class_sessions (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cohort_id           bigint NOT NULL,
  subject_id          bigint NOT NULL,
  lesson_id           bigint NOT NULL REFERENCES lessons,
  teacher_id          bigint NOT NULL,
  status              session_status NOT NULL DEFAULT 'scheduled',
  scheduled_start     timestamptz NOT NULL,
  scheduled_end       timestamptz NOT NULL,
  started_at          timestamptz,
  ended_at            timestamptz,
  youtube_id          text,
  youtube_removed_at  timestamptz,
  vdocipher_id        text,
  recording_status    recording_status NOT NULL DEFAULT 'none',
  UNIQUE (cohort_id, lesson_id, teacher_id),
  FOREIGN KEY (cohort_id, subject_id, teacher_id) REFERENCES subject_teachers,
  CHECK (scheduled_end > scheduled_start),
  CHECK (status <> 'ended' OR ended_at IS NOT NULL),
  CHECK (recording_status <> 'ready' OR vdocipher_id IS NOT NULL)
);
CREATE INDEX ON class_sessions (cohort_id, scheduled_start);

CREATE TABLE attendance (
  session_id      bigint NOT NULL REFERENCES class_sessions,
  student_id      bigint NOT NULL REFERENCES users,
  first_seen_at   timestamptz NOT NULL DEFAULT now(),
  last_seen_at    timestamptz NOT NULL DEFAULT now(),
  present_seconds integer NOT NULL DEFAULT 0 CHECK (present_seconds >= 0),
  PRIMARY KEY (session_id, student_id)
);

-- كل مرة التسجيل يتفتح فيها، عشان لو فيديو اتسرب
CREATE TABLE playback_grants (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id  bigint NOT NULL REFERENCES class_sessions,
  user_id     bigint NOT NULL REFERENCES users,
  device_id   bigint NOT NULL REFERENCES devices,
  granted_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON playback_grants (user_id, granted_at);

CREATE TABLE lesson_progress (
  enrollment_id   bigint NOT NULL REFERENCES enrollments,
  lesson_id       bigint NOT NULL REFERENCES lessons,
  file_opened_at  timestamptz,
  studied_at      timestamptz,                    -- زرار "ذاكرت الملف"
  PRIMARY KEY (enrollment_id, lesson_id),
  CHECK (studied_at IS NULL OR file_opened_at IS NOT NULL)
);

-- ===== بنك الأسئلة =====

CREATE TABLE question_imports (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  file_name    text NOT NULL,
  storage_key  text NOT NULL,
  images_key   text,                              -- ملف الـZIP لو فيه صور
  report       jsonb NOT NULL,                    -- عدد الصفوف والأخطاء
  committed_at timestamptz,
  uploaded_by  bigint NOT NULL REFERENCES users,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- السؤال اللي اتحل قبل كده مش بيتعدل: التعديل بيعمل نسخة جديدة والقديمة تتقفل
CREATE TABLE questions (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code         text NOT NULL,
  version      integer NOT NULL DEFAULT 1 CHECK (version > 0),
  lesson_id    bigint NOT NULL REFERENCES lessons,
  topic_id     bigint,
  level        question_level NOT NULL,
  pool         question_pool NOT NULL DEFAULT 'practice',
  source       text NOT NULL,
  stem         text NOT NULL,
  image_key    text,
  explanation  text NOT NULL,
  import_id    bigint REFERENCES question_imports,
  retired_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (code, version),
  FOREIGN KEY (topic_id, lesson_id) REFERENCES topics (id, lesson_id)
);
CREATE UNIQUE INDEX questions_current ON questions (code) WHERE retired_at IS NULL;
CREATE INDEX questions_pick ON questions (lesson_id, pool, level) WHERE retired_at IS NULL;

CREATE TABLE question_options (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  question_id  bigint NOT NULL REFERENCES questions,
  position     smallint NOT NULL CHECK (position BETWEEN 1 AND 5),
  body         text NOT NULL,
  is_correct   boolean NOT NULL DEFAULT false,
  UNIQUE (question_id, position),
  UNIQUE (question_id, id)
);
CREATE UNIQUE INDEX one_correct_option ON question_options (question_id) WHERE is_correct;

-- وقت الـ commit لازم يبقى للسؤال 5 اختيارات وإجابة صح واحدة
CREATE FUNCTION check_question_options() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE n int; c int;
BEGIN
  SELECT count(*), count(*) FILTER (WHERE is_correct) INTO n, c
    FROM question_options WHERE question_id = NEW.id;
  IF n <> 5 OR c <> 1 THEN
    RAISE EXCEPTION 'question % needs 5 options and 1 correct (has %, %)', NEW.code, n, c;
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER questions_complete AFTER INSERT ON questions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_question_options();

-- ===== الامتحانات =====

-- إعدادات كل نوع، بتتغير من لوحة التحكم وبتتطبق على الامتحانات الجديدة
CREATE TABLE exam_rules (
  kind              exam_kind PRIMARY KEY,
  question_count    smallint NOT NULL CHECK (question_count > 0),
  duration_seconds  integer NOT NULL CHECK (duration_seconds > 0),
  max_attempts      smallint NOT NULL CHECK (max_attempts IN (1, 2))
);
INSERT INTO exam_rules VALUES
  ('simple', 10, 1020, 2), ('hard', 20, 2040, 2), ('cumulative', 20, 2040, 2),
  ('daily_review', 10, 1020, 2), ('chapter', 40, 4020, 2), ('subject', 40, 4020, 2),
  ('full', 60, 6000, 1);

CREATE TABLE exams (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cohort_id         bigint NOT NULL REFERENCES cohorts,
  kind              exam_kind NOT NULL,
  lesson_id         bigint REFERENCES lessons,
  chapter_id        bigint REFERENCES chapters,
  subject_id        bigint REFERENCES subjects,
  title             text NOT NULL,
  opens_at          timestamptz,                  -- NULL = بيفتح بشروط رحلة الطالب
  closes_at         timestamptz,
  question_count    smallint NOT NULL CHECK (question_count > 0),
  duration_seconds  integer NOT NULL CHECK (duration_seconds > 0),
  max_attempts      smallint NOT NULL CHECK (max_attempts IN (1, 2)),
  published_at      timestamptz DEFAULT now(),    -- NULL = مسودة، للشامل قبل مراجعة النموذج
  CHECK (closes_at IS NULL OR closes_at > opens_at),
  CHECK ((kind IN ('simple', 'hard', 'cumulative')) = (lesson_id IS NOT NULL)),
  CHECK ((kind = 'chapter') = (chapter_id IS NOT NULL)),
  CHECK ((kind = 'subject') = (subject_id IS NOT NULL)),
  CHECK (kind NOT IN ('daily_review', 'subject', 'full') OR (opens_at IS NOT NULL AND closes_at IS NOT NULL)),
  CHECK (kind <> 'full' OR max_attempts = 1)
);
CREATE UNIQUE INDEX exams_per_lesson  ON exams (cohort_id, kind, lesson_id)  WHERE lesson_id IS NOT NULL;
CREATE UNIQUE INDEX exams_per_chapter ON exams (cohort_id, chapter_id)       WHERE chapter_id IS NOT NULL;
CREATE UNIQUE INDEX exams_scheduled   ON exams (cohort_id, kind, coalesce(subject_id, 0), opens_at) WHERE lesson_id IS NULL AND chapter_id IS NULL;

-- نموذج الشامل الثابت. UNIQUE على السؤال = السؤال يدخل شامل واحد بس طول عمره.
CREATE TABLE full_exam_questions (
  exam_id      bigint NOT NULL REFERENCES exams,
  question_id  bigint NOT NULL UNIQUE REFERENCES questions,
  position     smallint NOT NULL CHECK (position BETWEEN 1 AND 60),
  PRIMARY KEY (exam_id, position)
);

CREATE TABLE attempts (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  exam_id        bigint NOT NULL REFERENCES exams,
  student_id     bigint NOT NULL REFERENCES users,
  number         smallint NOT NULL CHECK (number IN (1, 2)),
  status         attempt_status NOT NULL DEFAULT 'in_progress',
  started_at     timestamptz NOT NULL DEFAULT now(),
  deadline_at    timestamptz NOT NULL,
  finished_at    timestamptz,
  declined_retry_at timestamptz,                  -- الطالب اتنازل عن المحاولة التانية
  correct_count  smallint,
  wrong_count    smallint,
  blank_count    smallint,
  score_tenths   integer GENERATED ALWAYS AS (correct_count * 15 - wrong_count * 4) STORED,
  max_tenths     integer GENERATED ALWAYS AS ((correct_count + wrong_count + blank_count) * 15) STORED,
  UNIQUE (exam_id, student_id, number),
  CHECK (deadline_at > started_at),
  CHECK ((status = 'in_progress') = (finished_at IS NULL)),
  CHECK ((status = 'in_progress') = (correct_count IS NULL)),
  CHECK (num_nulls(correct_count, wrong_count, blank_count) IN (0, 3))
);
CREATE INDEX attempts_open ON attempts (deadline_at) WHERE status = 'in_progress';
CREATE INDEX ON attempts (student_id, finished_at);

CREATE TABLE attempt_items (
  attempt_id        bigint NOT NULL REFERENCES attempts,
  position          smallint NOT NULL CHECK (position > 0),
  question_id       bigint NOT NULL REFERENCES questions,
  origin            item_origin NOT NULL DEFAULT 'new',
  option_order      bigint[] NOT NULL CHECK (cardinality(option_order) = 5),
  chosen_option_id  bigint,
  client_seq        bigint NOT NULL DEFAULT 0,    -- آخر تعديل من الطالب هو اللي يكسب
  answered_at       timestamptz,
  is_correct        boolean,                      -- بيتملى وقت التصحيح بس
  PRIMARY KEY (attempt_id, position),
  UNIQUE (attempt_id, question_id),
  FOREIGN KEY (question_id, chosen_option_id) REFERENCES question_options (question_id, id)
);
CREATE INDEX ON attempt_items (question_id);

CREATE TABLE outages (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  started_at  timestamptz NOT NULL UNIQUE,
  ended_at    timestamptz NOT NULL,
  CHECK (ended_at > started_at)
);

CREATE TABLE attempt_extensions (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  attempt_id  bigint NOT NULL REFERENCES attempts,
  seconds     integer NOT NULL CHECK (seconds > 0),
  outage_id   bigint REFERENCES outages,          -- تمديد تلقائي
  granted_by  bigint REFERENCES users,            -- تمديد يدوي
  reason      text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (attempt_id, outage_id),
  CHECK (num_nonnulls(outage_id, granted_by) = 1)
);

-- صف واحد: آخر مرة المنصة كانت شغالة فعلًا
CREATE TABLE heartbeat (
  id       boolean PRIMARY KEY DEFAULT true CHECK (id),
  beat_at  timestamptz NOT NULL
);

-- ===== أسئلة الطلبة =====

CREATE TABLE qa_questions (
  id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id           bigint NOT NULL REFERENCES class_sessions,
  student_id           bigint NOT NULL REFERENCES users,
  assigned_teacher_id  bigint NOT NULL REFERENCES users,  -- المدرس الأساسي وقت السؤال
  body                 text NOT NULL,
  image_key            text,
  asked_at             timestamptz NOT NULL DEFAULT now(),
  due_at               timestamptz NOT NULL
);
CREATE INDEX ON qa_questions (assigned_teacher_id, asked_at);

CREATE TABLE qa_replies (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  question_id  bigint NOT NULL REFERENCES qa_questions,
  author_id    bigint NOT NULL REFERENCES users,
  body         text NOT NULL,
  image_key    text,
  replied_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON qa_replies (question_id, replied_at);

-- الإخفاء في جدول لوحده عشان السؤال والرد الأصليين مايتلمسوش
CREATE TABLE qa_hidden (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  question_id  bigint UNIQUE REFERENCES qa_questions,
  reply_id     bigint UNIQUE REFERENCES qa_replies,
  hidden_by    bigint NOT NULL REFERENCES users,
  reason       text NOT NULL,
  hidden_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(question_id, reply_id) = 1)
);

-- ===== التقارير والتنبيهات =====

CREATE TABLE parent_reports (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  enrollment_id  bigint NOT NULL REFERENCES enrollments,
  week_start     date NOT NULL,
  body           text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  sent_at        timestamptz,
  sent_by        bigint REFERENCES users,
  UNIQUE (enrollment_id, week_start)
);

CREATE TABLE teacher_statements (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cohort_id     bigint NOT NULL REFERENCES cohorts,
  teacher_id    bigint NOT NULL REFERENCES users,
  period_start  date NOT NULL,
  period_end    date NOT NULL,
  snapshot      jsonb NOT NULL,                   -- نسخة ثابتة من الكشف وقت إصداره
  issued_by     bigint NOT NULL REFERENCES users,
  issued_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cohort_id, teacher_id, period_start),
  CHECK (period_end > period_start)
);

CREATE TABLE notifications (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     bigint NOT NULL REFERENCES users,
  kind        text NOT NULL,
  dedupe_key  text NOT NULL,                      -- يمنع تكرار نفس التنبيه
  payload     jsonb NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now(),
  read_at     timestamptz,
  emailed_at  timestamptz,
  UNIQUE (user_id, dedupe_key)
);

CREATE TABLE audit_log (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id   bigint REFERENCES users,
  action     text NOT NULL,
  entity     text NOT NULL,
  entity_id  bigint,
  data       jsonb NOT NULL DEFAULT '{}',
  at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON audit_log (entity, entity_id);

-- جداول ماينفعش صف فيها يتعدل أو يتمسح
CREATE FUNCTION reject_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END $$;
CREATE TRIGGER payments_append_only     BEFORE UPDATE OR DELETE ON payments           FOR EACH ROW EXECUTE FUNCTION reject_change();
CREATE TRIGGER qa_questions_append_only BEFORE UPDATE OR DELETE ON qa_questions       FOR EACH ROW EXECUTE FUNCTION reject_change();
CREATE TRIGGER qa_replies_append_only   BEFORE UPDATE OR DELETE ON qa_replies         FOR EACH ROW EXECUTE FUNCTION reject_change();
CREATE TRIGGER statements_append_only   BEFORE UPDATE OR DELETE ON teacher_statements FOR EACH ROW EXECUTE FUNCTION reject_change();
CREATE TRIGGER audit_append_only        BEFORE UPDATE OR DELETE ON audit_log          FOR EACH ROW EXECUTE FUNCTION reject_change();

-- ===== Views =====

-- الدخول للمحتوى بيتحسب لحظيًا: تسجيل الدفعة بيفتح الحساب من غير ما نستنى مهمة مجدولة
CREATE VIEW enrollment_access AS
WITH today AS (SELECT (now() AT TIME ZONE 'Africa/Cairo')::date AS d),
paid AS (SELECT installment_id, sum(amount_piastres) AS total FROM payments GROUP BY installment_id)
SELECT e.id AS enrollment_id, e.student_id, e.cohort_id,
  CASE
    WHEN e.status = 'cancelled'              THEN 'cancelled'
    WHEN e.status = 'pending'                THEN 'pending'
    WHEN (SELECT d FROM today) > c.ends_on   THEN 'ended'
    WHEN e.manual_block_at IS NOT NULL       THEN 'blocked'
    WHEN EXISTS (
      SELECT 1 FROM installments i LEFT JOIN paid p ON p.installment_id = i.id
      WHERE i.enrollment_id = e.id
        AND coalesce(p.total, 0) < i.amount_piastres
        AND (SELECT d FROM today) > i.due_on + c.grace_days
    )                                        THEN 'overdue'
    ELSE 'open'
  END AS access
FROM enrollments e JOIN cohorts c ON c.id = e.cohort_id;

-- ترتيب الدفع: أول دفعة لسه قائمة (مش معكوسة) لكل طالب
CREATE VIEW payment_ranks AS
SELECT e.cohort_id, e.id AS enrollment_id, min(p.paid_at) AS first_paid_at,
  row_number() OVER (PARTITION BY e.cohort_id ORDER BY min(p.paid_at), min(p.id)) AS rank
FROM payments p JOIN enrollments e ON e.id = p.enrollment_id
WHERE p.reverses_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM payments r WHERE r.reverses_id = p.id)
GROUP BY e.cohort_id, e.id;

-- زمن الرد: أول رد من المدرس المسؤول نفسه، مش من الفريق
CREATE VIEW qa_response_times AS
SELECT q.id AS question_id, q.assigned_teacher_id, q.asked_at, q.due_at,
  r.first_reply_at,
  r.first_reply_at - q.asked_at AS response_time,
  coalesce(r.first_reply_at, now()) > q.due_at AS is_late
FROM qa_questions q
LEFT JOIN LATERAL (
  SELECT min(replied_at) AS first_reply_at FROM qa_replies
  WHERE question_id = q.id AND author_id = q.assigned_teacher_id
) r ON true;
