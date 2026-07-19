import type { UserRole } from "@/lib/v2/domain";
import { createHmac, timingSafeEqual } from "crypto";

export type AppSession = { role:UserRole; userId:string; name:string; username:string };

export const sessionCookieName="gym_session";
export const legacySessionCookieName="gym_demo_session";

const sessionSecret = process.env.AUTH_SESSION_SECRET || "local-dev-session-secret-change-me";

function sign(payload: string) {
  return createHmac("sha256", sessionSecret).update(payload).digest("base64url");
}

function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function parseSession(payload: string): AppSession | null {
  const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<AppSession>;
  const role = parsed.role;
  const validRole = role === "trainee" || role === "trainer" || role === "manager";
  if (!validRole || !parsed.userId || !parsed.name || !parsed.username) return null;
  return { role, userId: parsed.userId, name: parsed.name, username: parsed.username };
}

export function encodeSession(session:AppSession){
  const payload = Buffer.from(JSON.stringify(session), "utf8").toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function decodeSessionCookie(cookieHeader:string|null):AppSession|null{
  const raw=cookieHeader?.split(";").map((part)=>part.trim()).find((part)=>part.startsWith(`${sessionCookieName}=`))?.split("=")[1];
  if(!raw)return null;
  try{
    const [payload, signature] = raw.split(".");
    if (!payload || !signature || !safeEqual(sign(payload), signature)) return null;
    return parseSession(payload);
  }catch{return null;}
}

export function homePathForRole(role:UserRole){return role==="manager"?"/manager":role==="trainer"?"/trainer":"/";}
