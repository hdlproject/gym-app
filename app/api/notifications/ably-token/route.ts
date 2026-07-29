import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { mintTokenRequest } from "@/lib/notifications/ably";

export async function GET(request: Request) {
  const sessionResult = requireRequestRole(request, ["manager", "trainer", "trainee"]);
  if (sessionResult.error) return sessionResult.error;
  try {
    return NextResponse.json(await mintTokenRequest(sessionResult.session.userId));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not mint notification token" }, { status: 503 });
  }
}
