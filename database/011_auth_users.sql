CREATE TABLE IF NOT EXISTS auth_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role user_role NOT NULL,
  linked_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO auth_users (id, username, password_hash, role, linked_id, display_name)
VALUES
  ('auth_manager_demo', 'manager.test', 'scrypt$manager.test:form-gym-demo$HC8ki1L8RsdHmDSDpSCfVr4XqtSSgxh4VUszGIfHXPMCNAlVmH4UIiyTI5MhuR5IGsWBmcyr-mWuKVbUg1n0gQ', 'manager', 'manager_demo', 'Manager'),
  ('auth_trainer_maya', 'trainer.test', 'scrypt$trainer.test:form-gym-demo$EO_KyVJnfEDS_HAZgT3944FKwD0OzDwGIPa9h7gBKSH7reWLnLQLiMu4H8BZiyGk29VqCI7CFYKYb2RbUAJWaw', 'trainer', 'trainer_maya', 'Maya Kusuma'),
  ('auth_trainee_demo', 'trainee.test', 'scrypt$trainee.test:form-gym-demo$E8bhn3nJmlWfg7FVISW3sgneYMU_WLWGX8Pm4gMWXnttLNOmQWvLtsUD0f2oGEja64zbPbVw1ThUxRQDlGjdPg', 'trainee', 'member_demo', 'Alex Rivera')
ON CONFLICT (username) DO UPDATE
SET password_hash = EXCLUDED.password_hash,
    role = EXCLUDED.role,
    linked_id = EXCLUDED.linked_id,
    display_name = EXCLUDED.display_name,
    updated_at = NOW();
