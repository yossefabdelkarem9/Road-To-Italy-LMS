-- ===== الدعم الفني =====
CREATE TABLE tickets (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     bigint NOT NULL REFERENCES users,
  category    text NOT NULL CHECK (category IN ('access', 'payment', 'class', 'exam', 'content', 'other')),
  subject     text NOT NULL CHECK (length(subject) BETWEEN 1 AND 120),
  -- open = مستني الفريق، answered = مستني صاحب الطلب
  status      text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'answered', 'closed')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON tickets (user_id, updated_at);
CREATE INDEX ON tickets (status, updated_at);
CREATE TABLE ticket_messages (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ticket_id  bigint NOT NULL REFERENCES tickets,
  author_id  bigint NOT NULL REFERENCES users,
  body       text NOT NULL CHECK (length(body) BETWEEN 1 AND 4000),
  image_key  text,
  sent_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON ticket_messages (ticket_id, id);

-- ===== خطة المذاكرة =====
-- مهام الطالب بنفسه. مهام المنهج بتتحسب من البيانات ومش بتتخزن
CREATE TABLE tasks (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     bigint NOT NULL REFERENCES users,
  title       text NOT NULL CHECK (length(title) BETWEEN 1 AND 160),
  due_on      date NOT NULL,
  done_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON tasks (user_id, due_on);

-- قايمة «أول خطوات» اتقفلت
ALTER TABLE users ADD COLUMN guide_hidden_at timestamptz;

-- صف واحد بس
CREATE TABLE contact (
  id        boolean PRIMARY KEY DEFAULT true CHECK (id),
  whatsapp  text CHECK (whatsapp ~ '^\+[0-9]{8,15}$'),
  email     text,
  hours     text CHECK (length(hours) <= 120)
);
INSERT INTO contact DEFAULT VALUES;
