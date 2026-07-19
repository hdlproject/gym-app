import { NextResponse } from "next/server";
import { decodeSessionCookie } from "@/lib/auth/session";

export async function GET(request:Request){
  const session=decodeSessionCookie(request.headers.get("cookie"));
  if(!session)return NextResponse.json({session:null},{status:401});
  return NextResponse.json({session});
}
