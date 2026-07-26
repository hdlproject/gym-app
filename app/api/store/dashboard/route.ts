import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { storeRepository } from "@/lib/store/repository";

export async function GET(request: Request) {
  const sessionResult = requireRequestRole(request, ["manager", "trainer", "trainee"]);
  if (sessionResult.error) return sessionResult.error;
  return NextResponse.json(await storeRepository.dashboard(sessionResult.session));
}
