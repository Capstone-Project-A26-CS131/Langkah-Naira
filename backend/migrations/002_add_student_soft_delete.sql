ALTER TABLE students
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_students_deleted_at ON students(deleted_at);
