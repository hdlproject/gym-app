#!/bin/sh
set -eu

psql -v ON_ERROR_STOP=1 <<'SQL'
CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO schema_migrations (version)
SELECT '001_initial'
WHERE to_regclass('public.members') IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO schema_migrations (version)
SELECT version
FROM (VALUES ('002_expand_training_goals'), ('003_multiple_training_goals')) AS versions(version)
WHERE EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'members' AND column_name = 'goals'
)
ON CONFLICT DO NOTHING;

INSERT INTO schema_migrations (version)
SELECT '004_role_portals'
WHERE to_regclass('public.registrations') IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO schema_migrations (version)
SELECT '005_hourly_trainer_availability'
WHERE EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'trainer_availability' AND column_name = 'availability_date'
)
ON CONFLICT DO NOTHING;

INSERT INTO schema_migrations (version)
SELECT '006_cloud_exercise_generator'
WHERE EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'members' AND column_name = 'target_sessions_per_week'
)
ON CONFLICT DO NOTHING;

INSERT INTO schema_migrations (version)
SELECT '007_session_experience_assessment'
WHERE EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'training_performance_records' AND column_name = 'experience_level'
)
ON CONFLICT DO NOTHING;

INSERT INTO schema_migrations (version)
SELECT '008_trainer_controlled_session_completion'
WHERE EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'training_check_ins' AND column_name = 'workout_finished_at'
)
ON CONFLICT DO NOTHING;

INSERT INTO schema_migrations (version)
SELECT '009_trainer_plan_assignments'
WHERE to_regclass('public.trainee_plan_assignments') IS NOT NULL
ON CONFLICT DO NOTHING;
SQL

for migration in /migrations/[0-9][0-9][0-9]_*.sql; do
  version="$(basename "$migration" .sql)"
  applied="$(psql -Atqc "SELECT 1 FROM schema_migrations WHERE version = '$version'")"

  if [ "$applied" != "1" ]; then
    echo "Applying $version"
    psql -v ON_ERROR_STOP=1 --single-transaction -f "$migration"
    psql -v ON_ERROR_STOP=1 -c "INSERT INTO schema_migrations (version) VALUES ('$version')"
  fi
done
