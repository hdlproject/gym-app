import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { repository } from "@/lib/data/repository";

export async function GET(request:Request) {
  const sessionResult=requireRequestRole(request,["trainee"]);
  if(sessionResult.error)return sessionResult.error;
  return NextResponse.json(await repository.getDashboard());
}
