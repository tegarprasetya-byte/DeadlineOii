CREATE TABLE IF NOT EXISTS users_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  display_name TEXT NOT NULL DEFAULT 'Mahasiswa Semester 4',
  nim TEXT DEFAULT '',
  semester SMALLINT DEFAULT 4,
  university TEXT DEFAULT '',
  default_reminders JSONB NOT NULL DEFAULT '[4320, 1440]'::jsonb,
  browser_notif BOOLEAN NOT NULL DEFAULT FALSE,
  email_notif BOOLEAN NOT NULL DEFAULT FALSE,
  email_address TEXT DEFAULT '',
  theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS courses (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  lecturer TEXT DEFAULT '',
  class_code TEXT DEFAULT '',
  schedule_label TEXT DEFAULT '',
  room TEXT DEFAULT '',
  color TEXT NOT NULL DEFAULT '#4F46E5',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS schedules (
  id SERIAL PRIMARY KEY,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  room TEXT DEFAULT '',
  class_code TEXT DEFAULT '',
  lecturer TEXT DEFAULT '',
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS schedule_notes (
  id SERIAL PRIMARY KEY,
  schedule_id INTEGER NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  meeting_date DATE NOT NULL,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS projects (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL,
  description TEXT DEFAULT '',
  group_link TEXT DEFAULT '',
  docs_link TEXT DEFAULT '',
  deadline TIMESTAMPTZ,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS project_members (
  id SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  member_name TEXT NOT NULL,
  role_part TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'belum_mulai'
    CHECK (status IN ('belum_mulai', 'sedang_dikerjakan', 'menunggu_anggota', 'perlu_revisi', 'selesai')),
  internal_deadline TIMESTAMPTZ,
  progress_note TEXT DEFAULT '',
  progress_pct SMALLINT NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tasks (
  id SERIAL PRIMARY KEY,
  course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL,
  project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  task_type TEXT NOT NULL DEFAULT 'individu'
    CHECK (task_type IN ('individu', 'kelompok', 'praktikum', 'laporan', 'kuis', 'ujian', 'proyek', 'presentasi')),
  deadline TIMESTAMPTZ NOT NULL,
  priority TEXT NOT NULL DEFAULT 'sedang'
    CHECK (priority IN ('rendah', 'sedang', 'tinggi')),
  status TEXT NOT NULL DEFAULT 'belum_mulai'
    CHECK (status IN ('belum_mulai', 'sedang_dikerjakan', 'menunggu_anggota', 'perlu_revisi', 'selesai')),
  estimated_minutes INTEGER DEFAULT 60,
  notes TEXT DEFAULT '',
  attachment_url TEXT DEFAULT '',
  attachment_label TEXT DEFAULT '',
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS task_reminders (
  id SERIAL PRIMARY KEY,
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  offset_minutes INTEGER NOT NULL CHECK (offset_minutes > 0),
  label TEXT NOT NULL,
  remind_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'sent', 'skipped', 'cancelled')),
  sent_at TIMESTAMPTZ,
  dismissed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subtasks (
  id SERIAL PRIMARY KEY,
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  assignee TEXT DEFAULT 'Saya',
  status TEXT NOT NULL DEFAULT 'belum_mulai'
    CHECK (status IN ('belum_mulai', 'sedang_dikerjakan', 'selesai')),
  internal_deadline TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS task_equipments (
  id SERIAL PRIMARY KEY,
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  item_name TEXT NOT NULL,
  is_checked BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS task_history (
  id SERIAL PRIMARY KEY,
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  change_type TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notes (
  id SERIAL PRIMARY KEY,
  course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL,
  task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'catatan_kuliah'
    CHECK (category IN ('catatan_kuliah', 'instruksi_dosen', 'perubahan_deadline', 'pertanyaan', 'berkas')),
  content TEXT DEFAULT '',
  resource_url TEXT DEFAULT '',
  resource_type TEXT DEFAULT '',
  description TEXT DEFAULT '',
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS grades (
  id SERIAL PRIMARY KEY,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'tugas'
    CHECK (category IN ('tugas', 'kuis', 'uts', 'uas', 'praktikum', 'presentasi')),
  score NUMERIC(5,2) NOT NULL CHECK (score >= 0),
  max_score NUMERIC(5,2) NOT NULL DEFAULT 100 CHECK (max_score > 0),
  weight NUMERIC(5,2) CHECK (weight IS NULL OR (weight >= 0 AND weight <= 100)),
  graded_date DATE DEFAULT CURRENT_DATE,
  note TEXT DEFAULT '',
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tasks_deadline ON tasks(deadline);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_reminders_due ON task_reminders(status, remind_at);
CREATE INDEX IF NOT EXISTS idx_schedules_day ON schedules(day_of_week);


CREATE TABLE IF NOT EXISTS finance_transactions (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('income', 'expense')),
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  category TEXT NOT NULL DEFAULT 'lainnya',
  description TEXT NOT NULL DEFAULT '',
  transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_finance_transactions_user_date
  ON finance_transactions(user_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_finance_transactions_user_type
  ON finance_transactions(user_id, transaction_type);

ALTER TABLE finance_transactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view own finance transactions" ON finance_transactions;
CREATE POLICY "Users can view own finance transactions" ON finance_transactions FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own finance transactions" ON finance_transactions;
CREATE POLICY "Users can insert own finance transactions" ON finance_transactions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own finance transactions" ON finance_transactions;
CREATE POLICY "Users can update own finance transactions" ON finance_transactions FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own finance transactions" ON finance_transactions;
CREATE POLICY "Users can delete own finance transactions" ON finance_transactions FOR DELETE TO authenticated USING (auth.uid() = user_id);


CREATE TABLE IF NOT EXISTS savings_goals (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  target_amount NUMERIC(14,2) NOT NULL CHECK (target_amount > 0),
  saved_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (saved_amount >= 0 AND saved_amount <= target_amount),
  target_date DATE,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_savings_goals_user ON savings_goals(user_id);
ALTER TABLE savings_goals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view own savings goals" ON savings_goals;
CREATE POLICY "Users can view own savings goals" ON savings_goals FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own savings goals" ON savings_goals;
CREATE POLICY "Users can insert own savings goals" ON savings_goals FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own savings goals" ON savings_goals;
CREATE POLICY "Users can update own savings goals" ON savings_goals FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own savings goals" ON savings_goals;
CREATE POLICY "Users can delete own savings goals" ON savings_goals FOR DELETE TO authenticated USING (auth.uid() = user_id);


DO $$
DECLARE
  table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'courses','schedules','schedule_notes','projects','project_members',
    'tasks','task_reminders','subtasks','task_equipments','task_history'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('DROP POLICY IF EXISTS "Public can read academic data" ON public.%I', table_name);
    EXECUTE format('CREATE POLICY "Public can read academic data" ON public.%I FOR SELECT TO anon, authenticated USING (true)', table_name);
    EXECUTE format('DROP POLICY IF EXISTS "Authenticated users can insert academic data" ON public.%I', table_name);
    EXECUTE format('CREATE POLICY "Authenticated users can insert academic data" ON public.%I FOR INSERT TO authenticated WITH CHECK (true)', table_name);
    EXECUTE format('DROP POLICY IF EXISTS "Authenticated users can update academic data" ON public.%I', table_name);
    EXECUTE format('CREATE POLICY "Authenticated users can update academic data" ON public.%I FOR UPDATE TO authenticated USING (true) WITH CHECK (true)', table_name);
    EXECUTE format('DROP POLICY IF EXISTS "Authenticated users can delete academic data" ON public.%I', table_name);
    EXECUTE format('CREATE POLICY "Authenticated users can delete academic data" ON public.%I FOR DELETE TO authenticated USING (true)', table_name);
  END LOOP;
END $$;
