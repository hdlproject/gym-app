ALTER TABLE members ADD COLUMN IF NOT EXISTS goals TEXT[];

UPDATE members
SET goals = ARRAY[goal]
WHERE goals IS NULL;

ALTER TABLE members ALTER COLUMN goals SET NOT NULL;

ALTER TABLE members DROP CONSTRAINT IF EXISTS members_goals_count_check;
ALTER TABLE members ADD CONSTRAINT members_goals_count_check
  CHECK (cardinality(goals) BETWEEN 1 AND 3);

ALTER TABLE members DROP CONSTRAINT IF EXISTS members_goals_values_check;
ALTER TABLE members ADD CONSTRAINT members_goals_values_check CHECK (
  goals <@ ARRAY[
    'Build strength',
    'Build muscle',
    'Lose weight',
    'Improve fitness',
    'Running & endurance',
    'Football performance',
    'Swimming performance',
    'Boxing',
    'Muay Thai',
    'Badminton',
    'Tennis',
    'Padel',
    'Mobility & recovery'
  ]::TEXT[]
);

ALTER TABLE members DROP CONSTRAINT IF EXISTS members_goal_check;
ALTER TABLE members DROP COLUMN IF EXISTS goal;
