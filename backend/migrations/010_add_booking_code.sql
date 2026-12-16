-- Add human-readable booking code
ALTER TABLE bookings
ADD COLUMN IF NOT EXISTS booking_code VARCHAR(30) UNIQUE;

-- Backfill existing bookings with generated code
UPDATE bookings
SET booking_code = 'LN-' || TO_CHAR(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD') || '-' || UPPER(SUBSTRING(MD5(RANDOM()::TEXT || id::TEXT) FROM 1 FOR 6))
WHERE booking_code IS NULL;

-- Make it not null after backfill
ALTER TABLE bookings
ALTER COLUMN booking_code SET NOT NULL;
