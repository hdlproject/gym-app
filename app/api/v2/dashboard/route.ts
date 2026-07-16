import { NextResponse } from "next/server";
import { v2Repository } from "@/lib/v2/repository";

export async function GET(request: Request) {
  const role = new URL(request.url).searchParams.get("role");
  if (role !== "manager" && role !== "trainer" && role !== "trainee") return NextResponse.json({ error: "Invalid role" }, { status: 400 });
  return NextResponse.json(v2Repository.dashboard(role));
}
