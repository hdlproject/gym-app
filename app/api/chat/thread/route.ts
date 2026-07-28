import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { chatRepository } from "@/lib/chat/repository";

export async function GET(request: Request) {
  const sessionResult = requireRequestRole(request, ["manager", "trainer", "trainee"]);
  if (sessionResult.error) return sessionResult.error;
  const partnerId = new URL(request.url).searchParams.get("partnerId");
  if (!partnerId) return NextResponse.json({ error: "partnerId is required" }, { status: 400 });
  try {
    return NextResponse.json(await chatRepository.thread(sessionResult.session, partnerId));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load thread" }, { status: 409 });
  }
}
