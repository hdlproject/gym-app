CREATE TYPE trainer_experience_level AS ENUM ('Beginner', 'Intermediate', 'Advanced');
CREATE TYPE generated_menu_status AS ENUM ('pending_review', 'approved', 'rejected');

ALTER TABLE members
  ADD COLUMN target_sessions_per_week INTEGER NOT NULL DEFAULT 3
    CHECK (target_sessions_per_week BETWEEN 1 AND 7),
  ADD COLUMN session_duration_minutes INTEGER NOT NULL DEFAULT 50
    CHECK (session_duration_minutes BETWEEN 20 AND 120);

CREATE TABLE trainee_experience_assignments (
  trainee_id TEXT PRIMARY KEY REFERENCES members(id),
  experience_level trainer_experience_level NOT NULL,
  assigned_by TEXT NOT NULL REFERENCES trainers(id),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE exercise_catalog (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  equipment_id TEXT NOT NULL,
  purposes JSONB NOT NULL,
  minimum_experience trainer_experience_level NOT NULL DEFAULT 'Beginner',
  default_rest_seconds INTEGER NOT NULL CHECK (default_rest_seconds BETWEEN 30 AND 240),
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE generated_exercise_menus (
  id UUID PRIMARY KEY,
  trainee_id TEXT NOT NULL REFERENCES members(id),
  requested_duration_minutes INTEGER NOT NULL CHECK (requested_duration_minutes BETWEEN 20 AND 120),
  selected_menu_title TEXT,
  status generated_menu_status NOT NULL DEFAULT 'pending_review',
  input_snapshot JSONB NOT NULL,
  generated_output JSONB NOT NULL,
  approved_output JSONB,
  generation_source TEXT NOT NULL CHECK (generation_source IN ('cloud', 'fallback')),
  provider TEXT NOT NULL,
  model_version TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  schema_version TEXT NOT NULL,
  validator_version TEXT NOT NULL,
  validation_results JSONB NOT NULL DEFAULT '[]'::JSONB,
  latency_ms INTEGER NOT NULL CHECK (latency_ms >= 0),
  estimated_cost_usd NUMERIC(10,6),
  reviewed_by TEXT REFERENCES trainers(id),
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

CREATE INDEX generated_exercise_menus_trainee_status_idx
  ON generated_exercise_menus(trainee_id, status, created_at DESC);

CREATE TABLE training_performance_records (
  id UUID PRIMARY KEY,
  session_id TEXT NOT NULL,
  trainee_id TEXT NOT NULL REFERENCES members(id),
  recorded_by TEXT NOT NULL REFERENCES trainers(id),
  performance_score SMALLINT NOT NULL CHECK (performance_score BETWEEN 1 AND 10),
  exercises JSONB NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, trainee_id)
);

CREATE INDEX training_performance_records_trainee_idx
  ON training_performance_records(trainee_id, recorded_at DESC);
