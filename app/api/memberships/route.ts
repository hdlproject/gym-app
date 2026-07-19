import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { membershipRepository } from "@/lib/data/membership";
import { membershipSchema } from "@/lib/validation";

export async function GET(request: Request) {
  const sessionResult=requireRequestRole(request,["trainee"]);
  if(sessionResult.error)return sessionResult.error;
  return NextResponse.json(await membershipRepository.get());
}

export async function POST(request: Request) {
  const sessionResult=requireRequestRole(request,["trainee"]);
  if(sessionResult.error)return sessionResult.error;
  const result = membershipSchema.safeParse(await request.json());
  if (!result.success) return NextResponse.json({ error: "Invalid membership", issues: result.error.flatten() }, { status: 400 });
  return NextResponse.json({ id: crypto.randomUUID(), status: "active", ...await membershipRepository.save(result.data) }, { status: 201 });
}
