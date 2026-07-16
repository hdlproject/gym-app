import { NextResponse } from "next/server";
import { repository } from "@/lib/data/repository";
import { profileSchema } from "@/lib/validation";

export async function PUT(request: Request) {
  const result = profileSchema.safeParse(await request.json());
  if (!result.success) return NextResponse.json({ error: "Invalid profile", issues: result.error.flatten() }, { status: 400 });
  return NextResponse.json(await repository.saveProfile(result.data));
}
