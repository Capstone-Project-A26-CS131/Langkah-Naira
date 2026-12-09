CREATE TABLE IF NOT EXISTS therapist_service_schedules (
  id                       UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  therapist_id             UUID         NOT NULL REFERENCES therapists(id) ON DELETE CASCADE,
  service_type             VARCHAR(100) NOT NULL,
  day_of_week              SMALLINT     NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time               TIME         NOT NULL,
  end_time                 TIME         NOT NULL,
  room                     VARCHAR(100) NOT NULL,
  session_duration_minutes SMALLINT     NOT NULL DEFAULT 60 CHECK (session_duration_minutes > 0),
  created_at               TIMESTAMP    NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMP    NOT NULL DEFAULT NOW(),
  CONSTRAINT check_therapist_service_schedule_time CHECK (end_time > start_time),
  CONSTRAINT unique_therapist_service_schedule
    UNIQUE (therapist_id, service_type, day_of_week)
);

CREATE INDEX IF NOT EXISTS idx_therapist_service_schedules_therapist_day
  ON therapist_service_schedules (therapist_id, day_of_week);
