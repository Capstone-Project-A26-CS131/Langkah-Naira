-- ============================================================
-- Migration: 008_slot_switch_policy_and_session_rules.sql
-- Deskripsi: Dukungan kebijakan switch jadwal & audit pengalihan siswa
-- ============================================================

ALTER TABLE therapists
  ALTER COLUMN schedule_days TYPE TEXT;

ALTER TABLE therapist_slots
  ADD COLUMN IF NOT EXISTS is_switchable BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS switch_policy TEXT NOT NULL DEFAULT 'Apabila siswa di jam tersebut tidak hadir maka langsung di-switch dengan siswa lain.';

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS switched_from_student_id VARCHAR(20) REFERENCES students(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS switch_reason TEXT,
  ADD COLUMN IF NOT EXISTS switched_at TIMESTAMPTZ;

ALTER TABLE bookings
  DROP CONSTRAINT IF EXISTS bookings_status_check;

ALTER TABLE bookings
  ADD CONSTRAINT bookings_status_check
  CHECK (status IN ('confirmed', 'completed', 'cancelled', 'no_show', 'switched'));

-- Pastikan indeks unik hanya berlaku untuk booking aktif (confirmed/completed)
DROP INDEX IF EXISTS idx_unique_active_student_slot;
CREATE UNIQUE INDEX idx_unique_active_student_slot
  ON bookings (student_id, slot_id)
  WHERE status IN ('confirmed', 'completed');