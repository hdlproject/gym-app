import { NextResponse } from "next/server";
import { v2Repository } from "@/lib/v2/repository";
import { v2ActionSchema } from "@/lib/v2/validation";

export async function POST(request: Request) {
  const parsed = v2ActionSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid action", issues: parsed.error.flatten() }, { status: 400 });
  try { return NextResponse.json(v2Repository.act(parsed.data)); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Action failed" }, { status: 409 }); }
}
