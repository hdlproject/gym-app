CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  age INTEGER NOT NULL CHECK (age BETWEEN 13 AND 100),
  weight_kg NUMERIC(5,2) NOT NULL,
  height_cm NUMERIC(5,2) NOT NULL,
  experience TEXT NOT NULL CHECK (experience IN ('Beginner', 'Intermediate', 'Advanced')),
  goal TEXT NOT NULL CHECK (goal IN ('Build strength', 'Build muscle', 'Lose weight', 'Improve fitness', 'Running & endurance', 'Football performance', 'Swimming performance', 'Boxing', 'Muay Thai', 'Badminton', 'Tennis', 'Padel', 'Mobility & recovery')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trainer_bookings (
  id UUID PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id),
  trainer_id TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  focus TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS trainer_bookings_member_starts_idx ON trainer_bookings(member_id, starts_at);
