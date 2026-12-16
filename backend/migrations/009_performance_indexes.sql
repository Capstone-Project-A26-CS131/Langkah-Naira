-- ============================================================
-- Migration: 009_performance_indexes.sql
-- Deskripsi: Indeks komposit untuk mempercepat query riwayat booking, slot terapis, & portal orang tua
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_bookings_slot_status
  ON bookings (slot_id, status);

CREATE INDEX IF NOT EXISTS idx_bookings_therapist_status
  ON bookings (therapist_id, status);

CREATE INDEX IF NOT EXISTS idx_bookings_student_status
  ON bookings (student_id, status);

CREATE INDEX IF NOT EXISTS idx_therapist_slots_date_start
  ON therapist_slots (slot_date DESC, start_time ASC);

CREATE INDEX IF NOT EXISTS idx_students_parent_active
  ON students (parent_id)
  WHERE deleted_at IS NULL;
