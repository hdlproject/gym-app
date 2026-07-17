ALTER TABLE training_performance_records
  DROP COLUMN IF EXISTS performance_score;

ALTER TABLE generated_exercise_menus
  DROP CONSTRAINT IF EXISTS generated_exercise_menus_generation_source_check;

ALTER TABLE generated_exercise_menus
  ADD CONSTRAINT generated_exercise_menus_generation_source_check
  CHECK (generation_source IN ('cloud', 'fallback', 'manual'));
