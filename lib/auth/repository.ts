import { database } from "@/lib/data/database";
import type { UserRole } from "@/lib/v2/domain";
import { verifyPassword } from "./password";

export type AuthUser = {
  id: string;
  username: string;
  passwordHash: string;
  role: UserRole;
  linkedId: string;
  displayName: string;
};

const seededAuthUsers: AuthUser[] = [
  {
    id: "auth_manager_demo",
    username: "manager.test",
    passwordHash: "scrypt$manager.test:form-gym-demo$HC8ki1L8RsdHmDSDpSCfVr4XqtSSgxh4VUszGIfHXPMCNAlVmH4UIiyTI5MhuR5IGsWBmcyr-mWuKVbUg1n0gQ",
    role: "manager",
    linkedId: "manager_demo",
    displayName: "Manager",
  },
  {
    id: "auth_trainer_maya",
    username: "trainer.test",
    passwordHash: "scrypt$trainer.test:form-gym-demo$EO_KyVJnfEDS_HAZgT3944FKwD0OzDwGIPa9h7gBKSH7reWLnLQLiMu4H8BZiyGk29VqCI7CFYKYb2RbUAJWaw",
    role: "trainer",
    linkedId: "trainer_maya",
    displayName: "Maya Kusuma",
  },
  {
    id: "auth_trainee_demo",
    username: "trainee.test",
    passwordHash: "scrypt$trainee.test:form-gym-demo$E8bhn3nJmlWfg7FVISW3sgneYMU_WLWGX8Pm4gMWXnttLNOmQWvLtsUD0f2oGEja64zbPbVw1ThUxRQDlGjdPg",
    role: "trainee",
    linkedId: "member_demo",
    displayName: "Alex Rivera",
  },
];

function rowToAuthUser(row: Record<string, unknown>): AuthUser {
  return {
    id: String(row.id),
    username: String(row.username),
    passwordHash: String(row.password_hash),
    role: row.role as UserRole,
    linkedId: String(row.linked_id),
    displayName: String(row.display_name),
  };
}

function seededUser(username: string) {
  return seededAuthUsers.find((item) => item.username === username) ?? null;
}

export const authRepository = {
  async authenticate(username: string, password: string): Promise<AuthUser | null> {
    const normalizedUsername = username.trim().toLowerCase();
    if (!normalizedUsername || !password) return null;

    const sql = database();
    let user = !sql || process.env.NODE_ENV !== "production" ? seededUser(normalizedUsername) : null;

    if (sql) {
      try {
        const row = (await sql`SELECT id, username, password_hash, role, linked_id, display_name FROM auth_users WHERE username = ${normalizedUsername} LIMIT 1`)[0];
        if (row) user = rowToAuthUser(row);
      } catch (error) {
        if (process.env.NODE_ENV === "production") throw error;
        console.warn("[auth] Falling back to seeded local test users because auth_users is unavailable.", error);
      }
    }

    if (!user?.id || !verifyPassword(password, user.passwordHash)) return null;
    return user;
  },
};
