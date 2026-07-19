import assert from "node:assert/strict";
import test from "node:test";
import { encodeSession, sessionCookieName, decodeSessionCookie } from "../lib/auth/session.ts";
import { verifyPassword } from "../lib/auth/password.ts";

test("seeded login passwords verify against stored scrypt hashes", () => {
  assert.equal(verifyPassword("ManagerTest!2026", "scrypt$manager.test:form-gym-demo$HC8ki1L8RsdHmDSDpSCfVr4XqtSSgxh4VUszGIfHXPMCNAlVmH4UIiyTI5MhuR5IGsWBmcyr-mWuKVbUg1n0gQ"), true);
  assert.equal(verifyPassword("wrong-password", "scrypt$manager.test:form-gym-demo$HC8ki1L8RsdHmDSDpSCfVr4XqtSSgxh4VUszGIfHXPMCNAlVmH4UIiyTI5MhuR5IGsWBmcyr-mWuKVbUg1n0gQ"), false);
});

test("session cookies are signed", () => {
  const cookie = encodeSession({ role: "trainee", userId: "member_demo", name: "Alex Rivera", username: "trainee.test" });
  const tampered = `${cookie.slice(0, -1)}${cookie.at(-1) === "A" ? "B" : "A"}`;
  assert.equal(decodeSessionCookie(`${sessionCookieName}=${cookie}`)?.role, "trainee");
  assert.equal(decodeSessionCookie(`${sessionCookieName}=${tampered}`), null);
});
