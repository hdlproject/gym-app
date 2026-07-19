import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { UserRole } from "@/lib/v2/domain";
import { decodeSessionCookie, homePathForRole, sessionCookieName } from "./session";

export async function requirePageRole(role:UserRole){
  const cookieStore=await cookies();
  const value=cookieStore.get(sessionCookieName)?.value;
  const session=decodeSessionCookie(value?`${sessionCookieName}=${value}`:null);
  if(!session)redirect("/login");
  if(session.role!==role)redirect(homePathForRole(session.role));
  return session;
}

export async function redirectLoggedInUser(){
  const cookieStore=await cookies();
  const value=cookieStore.get(sessionCookieName)?.value;
  const session=decodeSessionCookie(value?`${sessionCookieName}=${value}`:null);
  if(session)redirect(homePathForRole(session.role));
}
