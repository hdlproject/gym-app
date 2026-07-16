ALTER TABLE members DROP CONSTRAINT IF EXISTS members_goal_check;

ALTER TABLE members ADD CONSTRAINT members_goal_check CHECK (goal IN (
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
));
