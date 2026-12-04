CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id VARCHAR(20) NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  slot_id UUID NOT NULL REFERENCES therapist_slots(id) ON DELETE RESTRICT,
  therapist_id UUID NOT NULL REFERENCES therapists(id) ON DELETE RESTRICT,
  service_type VARCHAR(100) NOT NULL,
  notes TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'confirmed'
    CHECK (status IN ('confirmed', 'completed', 'cancelled')),
  booked_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_student_slot
  ON bookings (student_id, slot_id)
  WHERE status != 'cancelled';

CREATE INDEX IF NOT EXISTS idx_bookings_student_id ON bookings(student_id);
CREATE INDEX IF NOT EXISTS idx_bookings_slot_id ON bookings(slot_id);
CREATE INDEX IF NOT EXISTS idx_bookings_therapist_id ON bookings(therapist_id);
