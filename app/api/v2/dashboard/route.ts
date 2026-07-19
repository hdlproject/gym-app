import { NextResponse } from "next/server";
import { v2Repository } from "@/lib/v2/repository";
import { requireRequestRole } from "@/lib/auth/api";

export async function GET(request: Request) {
  const result=requireRequestRole(request,["manager","trainer","trainee"]);
  if(result.error)return result.error;
  return NextResponse.json(await v2Repository.dashboard(result.session.role));
}
