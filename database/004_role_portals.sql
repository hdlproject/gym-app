CREATE TYPE user_role AS ENUM ('manager', 'trainer', 'trainee');
CREATE TYPE review_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE registrations (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  role user_role NOT NULL,
  status review_status NOT NULL DEFAULT 'pending',
  detail TEXT NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE trainers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  specialty TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 8 CHECK (capacity > 0)
);

CREATE TABLE trainer_assignments (
  id UUID PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id),
  trainer_id TEXT REFERENCES trainers(id),
  kind TEXT NOT NULL CHECK (kind IN ('new', 'change')),
  reason TEXT NOT NULL,
  status review_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

CREATE TABLE trainer_availability (
  id UUID PRIMARY KEY,
  trainer_id TEXT NOT NULL REFERENCES trainers(id),
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  starts_at TIME NOT NULL DEFAULT '00:00',
  ends_at TIME NOT NULL DEFAULT '23:59',
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (trainer_id, day_of_week)
);

CREATE TABLE training_check_ins (
  id UUID PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id),
  height_cm NUMERIC(5,2) NOT NULL,
  weight_kg NUMERIC(5,2) NOT NULL,
  checked_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  checked_out_at TIMESTAMPTZ
);
