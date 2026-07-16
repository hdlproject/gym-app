DROP TABLE IF EXISTS trainer_availability;

CREATE TABLE trainer_availability (
  id UUID PRIMARY KEY,
  trainer_id TEXT NOT NULL REFERENCES trainers(id),
  availability_date DATE NOT NULL,
  hour_of_day SMALLINT NOT NULL CHECK (hour_of_day BETWEEN 0 AND 23),
  available BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (trainer_id, availability_date, hour_of_day)
);

CREATE INDEX trainer_availability_lookup_idx
  ON trainer_availability(trainer_id, availability_date, hour_of_day);
