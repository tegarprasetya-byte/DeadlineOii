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
