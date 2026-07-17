ALTER TABLE training_performance_records
  ADD COLUMN IF NOT EXISTS experience_level trainer_experience_level;

UPDATE training_performance_records AS performance
SET experience_level = COALESCE(assignment.experience_level, 'Beginner'::trainer_experience_level)
FROM trainee_experience_assignments AS assignment
WHERE assignment.trainee_id = performance.trainee_id
  AND performance.experience_level IS NULL;

UPDATE training_performance_records
SET experience_level = 'Beginner'::trainer_experience_level
WHERE experience_level IS NULL;

ALTER TABLE training_performance_records
  ALTER COLUMN experience_level SET NOT NULL;
