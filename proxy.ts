import { NextRequest, NextResponse } from "next/server";
import type { UserRole } from "@/lib/v2/domain";

type ProxySession = { role: UserRole };

const protectedPaths:Record<string,UserRole>={"/":"trainee","/trainer":"trainer","/manager":"manager"};
const sessionCookieName = "gym_session";

export async function proxy(request:NextRequest){
  const path=request.nextUrl.pathname;
  const session=await decodeProxySession(request.cookies.get(sessionCookieName)?.value);
  if(path==="/login"){
    if(session)return NextResponse.redirect(new URL(homePathForRole(session.role),request.url));
    return NextResponse.next();
  }
  const requiredRole=protectedPaths[path];
  if(requiredRole){
    if(!session)return NextResponse.redirect(new URL("/login",request.url));
    if(session.role!==requiredRole)return NextResponse.redirect(new URL(homePathForRole(session.role),request.url));
  }
  return NextResponse.next();
}

export const config={matcher:["/","/login","/trainer","/manager"]};

function homePathForRole(role:UserRole){return role==="manager"?"/manager":role==="trainer"?"/trainer":"/";}

async function decodeProxySession(value:string|undefined):Promise<ProxySession|null>{
  if(!value)return null;
  try{
    const [payload, signature]=value.split(".");
    if(!payload||!signature||signature!==await signProxyPayload(payload))return null;
    const normalized=payload.replaceAll("-","+").replaceAll("_","/");
    const json=atob(normalized.padEnd(Math.ceil(normalized.length/4)*4,"="));
    const parsed=JSON.parse(json) as Partial<ProxySession>;
    return parsed.role==="trainee"||parsed.role==="trainer"||parsed.role==="manager"?{role:parsed.role}:null;
  }catch{return null;}
}

async function signProxyPayload(payload:string){
  const secret=process.env.AUTH_SESSION_SECRET||"local-dev-session-secret-change-me";
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const signature=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(payload));
  return base64Url(signature);
}

function base64Url(buffer:ArrayBuffer){
  let binary="";
  for(const byte of new Uint8Array(buffer))binary+=String.fromCharCode(byte);
  return btoa(binary).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
}
