ALTER TABLE training_check_ins
  ADD COLUMN IF NOT EXISTS session_id TEXT,
  ADD COLUMN IF NOT EXISTS workout_finished_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS training_check_ins_active_session_idx
  ON training_check_ins(member_id, session_id)
  WHERE checked_out_at IS NULL;
