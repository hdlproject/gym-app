import { NextResponse } from "next/server";
import { authRepository } from "@/lib/auth/repository";
import { decodeSessionCookie, encodeSession, homePathForRole, sessionCookieName } from "@/lib/auth/session";

export async function POST(request:Request){
  const existingSession=decodeSessionCookie(request.headers.get("cookie"));
  if(existingSession)return NextResponse.json({session:existingSession,redirectTo:homePathForRole(existingSession.role)});
  const body=await request.json().catch(()=>null) as {username?:string;password?:string}|null;
  const user=await authRepository.authenticate(String(body?.username??""),String(body?.password??""));
  if(!user)return NextResponse.json({error:"Invalid username or password"},{status:401});
  const session={role:user.role,userId:user.linkedId,name:user.displayName,username:user.username};
  const response=NextResponse.json({session,redirectTo:homePathForRole(session.role)});
  response.cookies.set(sessionCookieName,encodeSession(session),{httpOnly:true,sameSite:"lax",path:"/",maxAge:60*60*24*7});
  return response;
}
