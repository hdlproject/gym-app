import { NextResponse } from "next/server";
import { repository } from "@/lib/data/repository";

export async function GET() {
  return NextResponse.json(await repository.getDashboard());
}
