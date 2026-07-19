import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { v3bRepository } from "@/lib/v3b/repository";

export async function GET(request:Request){
  const result=requireRequestRole(request,["trainer","trainee"]);
  if(result.error)return result.error;
  const role=result.session.role;
  if(role!=="trainer"&&role!=="trainee")return NextResponse.json({error:"Forbidden for this role"},{status:403});
  return NextResponse.json(await v3bRepository.dashboard(role));
}
