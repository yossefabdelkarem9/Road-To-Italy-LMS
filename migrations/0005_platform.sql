-- ===== الامتحان التراكمي كل كام شابتر =====
-- checkpoint = بعد الشابتر ده فيه امتحان تراكمي على كل اللي فات في المادة
ALTER TABLE chapters ADD COLUMN checkpoint boolean NOT NULL DEFAULT false;
INSERT INTO exam_rules VALUES ('checkpoint', 50, 5040, 2);
ALTER TABLE exams DROP CONSTRAINT exams_check2;
ALTER TABLE exams ADD CONSTRAINT exams_chapter_kinds CHECK ((kind IN ('chapter', 'checkpoint')) = (chapter_id IS NOT NULL));
DROP INDEX exams_per_chapter;
CREATE UNIQUE INDEX exams_per_chapter ON exams (cohort_id, kind, chapter_id) WHERE chapter_id IS NOT NULL;

-- ===== الحسابات =====
-- الدخول بالإيميل أو الموبايل. login_failures بقى فيه أي واحد منهم
CREATE UNIQUE INDEX users_email ON users (lower(email)) WHERE email IS NOT NULL;
ALTER TABLE users ADD COLUMN headline text, ADD COLUMN bio text;
ALTER TABLE users ADD COLUMN weekly_goal smallint NOT NULL DEFAULT 4 CHECK (weekly_goal BETWEEN 1 AND 7);

-- ===== شات الحصة =====
ALTER TABLE class_sessions ADD COLUMN chat_on boolean NOT NULL DEFAULT true;
-- rev بيتغير مع كل رسالة أو تعديل، والمتصفح بيطلب اللي بعد آخر rev وصله
CREATE SEQUENCE chat_rev;
CREATE TABLE chat_messages (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id  bigint NOT NULL REFERENCES class_sessions,
  user_id     bigint NOT NULL REFERENCES users,
  body        text NOT NULL CHECK (length(body) BETWEEN 1 AND 500),
  reply_to    bigint REFERENCES chat_messages,
  sent_at     timestamptz NOT NULL DEFAULT now(),
  rev         bigint NOT NULL DEFAULT nextval('chat_rev'),
  pinned      boolean NOT NULL DEFAULT false,
  removed_by  bigint REFERENCES users
);
CREATE INDEX ON chat_messages (session_id, rev);
CREATE INDEX ON chat_messages (user_id, sent_at);
CREATE TABLE chat_likes (
  message_id  bigint NOT NULL REFERENCES chat_messages,
  user_id     bigint NOT NULL REFERENCES users,
  PRIMARY KEY (message_id, user_id)
);
-- طالب ممنوع من الكتابة في شات الدفعة كلها
CREATE TABLE chat_mutes (
  cohort_id  bigint NOT NULL REFERENCES cohorts,
  user_id    bigint NOT NULL REFERENCES users,
  muted_by   bigint NOT NULL REFERENCES users,
  at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (cohort_id, user_id)
);

-- ===== أدوات الطالب =====
CREATE TABLE notes (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     bigint NOT NULL REFERENCES users,
  lesson_id   bigint NOT NULL REFERENCES lessons,
  session_id  bigint REFERENCES class_sessions,
  at_seconds  integer CHECK (at_seconds >= 0),    -- مكانها في الفيديو
  body        text NOT NULL CHECK (length(body) BETWEEN 1 AND 4000),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON notes (user_id, lesson_id);
-- بالكود مش بالـ id عشان السؤال لو اتعدل يفضل محفوظ
CREATE TABLE saved_questions (
  user_id        bigint NOT NULL REFERENCES users,
  question_code  text NOT NULL,
  saved_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, question_code)
);
CREATE TABLE reviews (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id  bigint NOT NULL REFERENCES users,
  subject_id  bigint NOT NULL REFERENCES subjects,
  stars       smallint NOT NULL CHECK (stars BETWEEN 1 AND 5),
  body        text CHECK (length(body) <= 1000),
  created_at  timestamptz NOT NULL DEFAULT now(),
  hidden_by   bigint REFERENCES users,
  UNIQUE (student_id, subject_id)
);
CREATE TABLE certificates (
  code        text PRIMARY KEY,
  student_id  bigint NOT NULL REFERENCES users,
  subject_id  bigint NOT NULL REFERENCES subjects,
  cohort_id   bigint NOT NULL REFERENCES cohorts,
  issued_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, subject_id, cohort_id)
);

-- ===== الإعلانات =====
CREATE TABLE announcements (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cohort_id   bigint NOT NULL REFERENCES cohorts,
  subject_id  bigint REFERENCES subjects,         -- NULL = للدفعة كلها
  author_id   bigint NOT NULL REFERENCES users,
  title       text NOT NULL,
  body        text NOT NULL,
  pinned      boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  removed_at  timestamptz
);
CREATE INDEX ON announcements (cohort_id, created_at);
