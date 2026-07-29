import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { notificationRepository } from "@/lib/notifications/repository";

export async function GET(request: Request) {
  const sessionResult = requireRequestRole(request, ["manager", "trainer", "trainee"]);
  if (sessionResult.error) return sessionResult.error;
  return NextResponse.json(await notificationRepository.dashboard(sessionResult.session));
}
