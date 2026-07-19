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

export const authRepository = {
  async authenticate(username: string, password: string): Promise<AuthUser | null> {
    const normalizedUsername = username.trim().toLowerCase();
    if (!normalizedUsername || !password) return null;

    const sql = database();
    if (!sql) throw new Error("DATABASE_URL is required because auth users must be persisted");

    const row = (await sql`SELECT id, username, password_hash, role, linked_id, display_name FROM auth_users WHERE username = ${normalizedUsername} LIMIT 1`)[0];
    const user = row ? rowToAuthUser(row) : null;

    if (!user?.id || !verifyPassword(password, user.passwordHash)) return null;
    return user;
  },
};
