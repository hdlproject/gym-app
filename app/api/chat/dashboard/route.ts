import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { chatRepository } from "@/lib/chat/repository";

export async function GET(request: Request) {
  const sessionResult = requireRequestRole(request, ["manager", "trainer", "trainee"]);
  if (sessionResult.error) return sessionResult.error;
  return NextResponse.json(await chatRepository.dashboard(sessionResult.session));
}
