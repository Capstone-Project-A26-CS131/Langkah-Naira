# ERD — Langkah Naira Backend

```mermaid
erDiagram
    USERS ||--o{ STUDENTS : "parent_id"
    USERS ||--o{ STUDENTS : "verified_by"
    USERS ||--o{ BOOKINGS : "booked_by"
    USERS ||--o{ THERAPISTS : "user_id"
    THERAPISTS ||--o{ THERAPIST_SLOTS : "therapist_id"
    THERAPISTS ||--o{ BOOKINGS : "therapist_id"
    THERAPISTS ||--o{ THERAPIST_SERVICE_SCHEDULES : "therapist_id"
    THERAPIST_SLOTS ||--o{ BOOKINGS : "slot_id"
    STUDENTS ||--o{ BOOKINGS : "student_id"
    BOOKINGS ||--o| STUDENTS : "switched_from_student_id"

    USERS {
        UUID id PK
        VARCHAR name
        VARCHAR email UK
        VARCHAR password
        VARCHAR role "admin|parent|employee|therapist"
        VARCHAR phone
        BOOLEAN is_active
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    STUDENTS {
        VARCHAR id PK "STU-YYYY-NNN"
        UUID parent_id FK
        VARCHAR photo_url
        VARCHAR full_name
        VARCHAR nickname
        CHAR gender "L|P"
        VARCHAR religion
        VARCHAR religion_other
        VARCHAR birth_place
        DATE birth_date
        VARCHAR living_with
        VARCHAR living_with_other
        TEXT[] hobbies
        VARCHAR hobbies_other
        SMALLINT sibling_older
        SMALLINT sibling_younger
        CHAR blood_type "A|B|AB|O"
        TEXT[] health_aids
        VARCHAR health_aids_other
        TEXT[] health_notes
        VARCHAR health_notes_other
        BOOLEAN is_allergic
        TEXT allergy_detail
        BOOLEAN ever_hospitalized
        TEXT hospitalized_detail
        BOOLEAN is_special_needs
        TEXT special_needs_diagnosis
        VARCHAR birth_history
        VARCHAR birth_history_other
        NUMERIC height_cm
        NUMERIC weight_kg
        VARCHAR emergency_contact_1_phone
        VARCHAR emergency_contact_1_relation
        VARCHAR emergency_contact_2_phone
        VARCHAR emergency_contact_2_relation
        VARCHAR emergency_contact_3_phone
        VARCHAR emergency_contact_3_relation
        TEXT[] personality_traits
        VARCHAR personality_other
        TEXT[] emotional_expressions
        VARCHAR emotional_other
        VARCHAR social_frequency
        VARCHAR tv_hours_per_day
        VARCHAR gadget_hours_per_day
        TEXT other_habits
        CHAR independence_eating "A|B"
        CHAR independence_toilet "A|B"
        CHAR independence_wakeup "A|B"
        CHAR independence_dressing "A|B"
        CHAR independence_school_prep "A|B"
        CHAR independence_belongings "A|B"
        TEXT[] family_activities
        VARCHAR family_activities_other
        VARCHAR preferred_schedule "Pagi|Siang|Sore"
        VARCHAR status "pending_verification|approved|rejected|active"
        TEXT rejection_note
        UUID verified_by FK
        TIMESTAMP verified_at
        TIMESTAMP created_at
        TIMESTAMP updated_at
        TIMESTAMP deleted_at "soft delete"
    }

    THERAPISTS {
        UUID id PK
        UUID user_id FK
        VARCHAR nip UK
        VARCHAR name
        VARCHAR jabatan
        VARCHAR education
        VARCHAR specialty
        VARCHAR phone
        VARCHAR email
        VARCHAR room
        TEXT schedule_days
        INT default_max_slots
        BOOLEAN is_active
        TEXT[] additional_roles
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    THERAPIST_SLOTS {
        UUID id PK
        UUID therapist_id FK
        DATE slot_date
        TIME start_time
        TIME end_time
        INT max_quota
        INT booked_count
        VARCHAR status "available|full|closed"
        BOOLEAN is_switchable
        TEXT switch_policy
        TIMESTAMP created_at
        TIMESTAMP updated_at
        UNIQUE(therapist_id, slot_date, start_time)
        CHECK(booked_count <= max_quota)
    }

    THERAPIST_SERVICE_SCHEDULES {
        UUID id PK
        UUID therapist_id FK
        VARCHAR service_type
        SMALLINT day_of_week "0-6"
        TIME start_time
        TIME end_time
        VARCHAR room
        SMALLINT session_duration_minutes
        TIMESTAMP created_at
        TIMESTAMP updated_at
        UNIQUE(therapist_id, service_type, day_of_week)
        CHECK(end_time > start_time)
    }

    BOOKINGS {
        UUID id PK
        VARCHAR booking_code UK
        VARCHAR student_id FK
        UUID slot_id FK
        UUID therapist_id FK
        VARCHAR service_type
        TEXT notes
        VARCHAR status "confirmed|completed|cancelled|no_show|switched"
        UUID booked_by FK
        VARCHAR switched_from_student_id FK
        TEXT switch_reason
        TIMESTAMP switched_at
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
        UNIQUE(student_id, slot_id) WHERE status IN ('confirmed','completed')
    }
```

## Relasi Utama

| Parent | Child | Keterangan |
|--------|-------|------------|
| `users` | `students` | 1 parent punya banyak anak (FK `parent_id`) |
| `users` | `students` | Admin verifikasi formulir (FK `verified_by`) |
| `users` | `bookings` | User yang membuat booking (FK `booked_by`) |
| `users` | `therapists` | Link terapis ke akun login (FK `user_id`) |
| `therapists` | `therapist_slots` | 1 terapis punya banyak slot jadwal |
| `therapists` | `bookings` | 1 terapis punya banyak booking |
| `therapists` | `therapist_service_schedules` | Jadwal layanan per terapis per hari |
| `therapist_slots` | `bookings` | Slot diisi oleh booking |
| `students` | `bookings` | Anak punya banyak booking |
| `students` | `bookings` | Switch siswa (FK `switched_from_student_id`) |

## Catatan Penting

- **Soft delete**: `students.deleted_at` — record tidak dihapus fisik
- **Unique constraint conditional**: `bookings` unique `(student_id, slot_id)` hanya untuk status `confirmed|completed`
- **Cascade rules**:
  - `therapist_slots` CASCADE delete saat `therapists` dihapus
  - `bookings` RESTRICT delete `therapist_slots` & `therapists` (hindari orphan)
  - `students` CASCADE delete `bookings`
- **Role update**: `users.role` sekarang include `employee` (migration 007)
- **Booking code**: Format `LN-YYYYMMDD-XXXXXX` (human-readable)

## Indeks Performa

- `idx_students_parent_id`, `idx_students_status`, `idx_students_full_name`
- `idx_users_email`, `idx_users_role`
- `idx_therapist_slots_therapist_id`, `idx_therapist_slots_date`, `idx_therapist_slots_status`
- `idx_bookings_student_id`, `idx_bookings_slot_id`, `idx_bookings_therapist_id`
- Composite: `idx_bookings_slot_status`, `idx_bookings_therapist_status`, `idx_bookings_student_status`
- Partial: `idx_students_parent_active` (WHERE `deleted_at IS NULL`)