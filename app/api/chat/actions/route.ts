import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { chatRepository } from "@/lib/chat/repository";
import { chatActionSchema } from "@/lib/chat/validation";

export async function POST(request: Request) {
  const sessionResult = requireRequestRole(request, ["manager", "trainer", "trainee"]);
  if (sessionResult.error) return sessionResult.error;
  const parsed = chatActionSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid action", issues: parsed.error.flatten() }, { status: 400 });
  try {
    return NextResponse.json(await chatRepository.act(parsed.data, sessionResult.session));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Action failed" }, { status: 409 });
  }
}
