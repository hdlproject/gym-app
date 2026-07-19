import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { repository } from "@/lib/data/repository";
import { bookingSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const sessionResult=requireRequestRole(request,["trainee"]);
  if(sessionResult.error)return sessionResult.error;
  const result = bookingSchema.safeParse(await request.json());
  if (!result.success) return NextResponse.json({ error: "Invalid booking", issues: result.error.flatten() }, { status: 400 });
  return NextResponse.json(await repository.saveBooking(result.data), { status: 201 });
}
