-- ============================================================
-- Migration: 003_therapists_and_slots.sql
-- Project  : Langkah Naira — LK Naira Kencana
-- Deskripsi: Tabel master terapis & pengaturan slot/kuota jadwal
-- ============================================================

-- 1. TABEL: therapists (Master Data Terapis & Ruangan)
CREATE TABLE IF NOT EXISTS therapists (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID         REFERENCES users(id) ON DELETE SET NULL,
  nip               VARCHAR(50)  UNIQUE,
  name              VARCHAR(150) NOT NULL,
  jabatan           VARCHAR(100),
  education         VARCHAR(100),
  specialty         VARCHAR(100) NOT NULL, -- Contoh: Terapi Wicara, Okupasi, ABA, Sensory Integration
  phone             VARCHAR(20),
  email             VARCHAR(150),
  room              VARCHAR(100) NOT NULL, -- Contoh: Ruang Terapi Wicara 1
  schedule_days     VARCHAR(150) NOT NULL, -- Contoh: Senin - Jumat, 08:00 - 15:00
  default_max_slots INT          NOT NULL DEFAULT 10 CHECK (default_max_slots >= 1),
  is_active         BOOLEAN      DEFAULT TRUE,
  created_at        TIMESTAMP    DEFAULT NOW(),
  updated_at        TIMESTAMP    DEFAULT NOW()
);

-- Pastikan kolom pegawai tersedia jika tabel sudah dibuat sebelumnya
ALTER TABLE therapists ADD COLUMN IF NOT EXISTS nip VARCHAR(50);
ALTER TABLE therapists ADD COLUMN IF NOT EXISTS jabatan VARCHAR(100);
ALTER TABLE therapists ADD COLUMN IF NOT EXISTS education VARCHAR(100);
ALTER TABLE therapists ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
ALTER TABLE therapists ADD COLUMN IF NOT EXISTS email VARCHAR(150);

CREATE UNIQUE INDEX IF NOT EXISTS idx_therapists_nip_unique
  ON therapists (nip)
  WHERE nip IS NOT NULL;

-- 2. TABEL: therapist_slots (Slot Jadwal Harian & Kuota Sesi)
CREATE TABLE IF NOT EXISTS therapist_slots (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  therapist_id  UUID        NOT NULL REFERENCES therapists(id) ON DELETE CASCADE,
  slot_date     DATE        NOT NULL,
  start_time    TIME        NOT NULL,
  end_time      TIME        NOT NULL,
  max_quota     INT         NOT NULL DEFAULT 1 CHECK (max_quota >= 1),
  booked_count  INT         NOT NULL DEFAULT 0 CHECK (booked_count >= 0),
  status        VARCHAR(20) NOT NULL DEFAULT 'available'
                            CHECK (status IN ('available', 'full', 'closed')),
  created_at    TIMESTAMP   DEFAULT NOW(),
  updated_at    TIMESTAMP   DEFAULT NOW(),

  -- Mencegah admin membuat 2 jadwal kembar untuk terapis & jam mulai yang sama
  CONSTRAINT unique_therapist_slot UNIQUE (therapist_id, slot_date, start_time),
  -- Mencegah jumlah pemesan melebihi kuota maksimal
  CONSTRAINT check_quota_limit CHECK (booked_count <= max_quota)
);

-- Index untuk mempercepat pencarian jadwal berdasarkan terapis & tanggal
CREATE INDEX IF NOT EXISTS idx_therapist_slots_therapist_id ON therapist_slots(therapist_id);
CREATE INDEX IF NOT EXISTS idx_therapist_slots_date         ON therapist_slots(slot_date);
CREATE INDEX IF NOT EXISTS idx_therapist_slots_status       ON therapist_slots(status);
