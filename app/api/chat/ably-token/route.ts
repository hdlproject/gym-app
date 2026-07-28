import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { chatRepository } from "@/lib/chat/repository";
import { mintTokenRequest } from "@/lib/chat/ably";

export async function GET(request: Request) {
  const sessionResult = requireRequestRole(request, ["manager", "trainer", "trainee"]);
  if (sessionResult.error) return sessionResult.error;
  const partners = await chatRepository.partners(sessionResult.session);
  try {
    return NextResponse.json(await mintTokenRequest(sessionResult.session.userId, partners.map((partner) => partner.id)));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not mint chat token" }, { status: 503 });
  }
}
