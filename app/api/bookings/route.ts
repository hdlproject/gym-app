import { NextResponse } from "next/server";
import { repository } from "@/lib/data/repository";
import { bookingSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const result = bookingSchema.safeParse(await request.json());
  if (!result.success) return NextResponse.json({ error: "Invalid booking", issues: result.error.flatten() }, { status: 400 });
  return NextResponse.json(await repository.saveBooking(result.data), { status: 201 });
}
