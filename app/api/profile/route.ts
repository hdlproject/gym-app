import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { repository } from "@/lib/data/repository";
import { profileSchema } from "@/lib/validation";

export async function PUT(request: Request) {
  const sessionResult=requireRequestRole(request,["trainee"]);
  if(sessionResult.error)return sessionResult.error;
  const result = profileSchema.safeParse(await request.json());
  if (!result.success) return NextResponse.json({ error: "Invalid profile", issues: result.error.flatten() }, { status: 400 });
  return NextResponse.json(await repository.saveProfile(result.data));
}
