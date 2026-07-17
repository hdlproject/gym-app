DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'training_plan_source') THEN
    CREATE TYPE training_plan_source AS ENUM ('static', 'ai');
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS trainee_plan_assignments (
  trainee_id TEXT PRIMARY KEY REFERENCES members(id),
  source training_plan_source NOT NULL DEFAULT 'static',
  assigned_by TEXT NOT NULL REFERENCES trainers(id),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
