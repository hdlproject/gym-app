import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { membershipSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const sessionResult=requireRequestRole(request,["trainee"]);
  if(sessionResult.error)return sessionResult.error;
  const result = membershipSchema.safeParse(await request.json());
  if (!result.success) return NextResponse.json({ error: "Invalid membership", issues: result.error.flatten() }, { status: 400 });
  return NextResponse.json({ id: crypto.randomUUID(), status: "pending_payment", ...result.data }, { status: 201 });
}
