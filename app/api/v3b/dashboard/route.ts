import { NextResponse } from "next/server";
import { v3bRepository } from "@/lib/v3b/repository";

export async function GET(request:Request){
  const role=new URL(request.url).searchParams.get("role");
  if(role!=="trainer"&&role!=="trainee")return NextResponse.json({error:"Invalid role"},{status:400});
  return NextResponse.json(v3bRepository.dashboard(role));
}
