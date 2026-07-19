import { NextResponse } from "next/server";
import type { UserRole } from "@/lib/v2/domain";
import { decodeSessionCookie } from "./session";

export function getRequestSession(request:Request){return decodeSessionCookie(request.headers.get("cookie"));}

export function requireRequestRole(request:Request,allowed:UserRole[]){
  const session=getRequestSession(request);
  if(!session)return {error:NextResponse.json({error:"Login required"},{status:401})};
  if(!allowed.includes(session.role))return {error:NextResponse.json({error:"Forbidden for this role"},{status:403})};
  return {session};
}
