CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS member_memberships (
  member_id TEXT PRIMARY KEY REFERENCES members(id),
  plan TEXT NOT NULL CHECK (plan IN ('Unlimited', 'Pay per visit', 'Unlimited + Coach')),
  billing TEXT CHECK (billing IN ('monthly', 'yearly')),
  status TEXT NOT NULL DEFAULT 'active',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (plan = 'Pay per visit' AND billing IS NULL)
    OR (plan <> 'Pay per visit' AND billing IS NOT NULL)
  )
);

INSERT INTO members (
  id,
  name,
  phone,
  age,
  weight_kg,
  height_cm,
  experience,
  goals,
  target_sessions_per_week,
  session_duration_minutes
)
VALUES (
  'member_demo',
  'Alex Rivera',
  '+62 812 4455 0199',
  29,
  74.80,
  175.00,
  'Intermediate',
  ARRAY['Build strength']::TEXT[],
  3,
  50
)
ON CONFLICT (id) DO NOTHING;
