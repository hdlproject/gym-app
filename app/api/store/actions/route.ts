import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { storeRepository } from "@/lib/store/repository";
import { storeActionSchema } from "@/lib/store/validation";

export async function POST(request: Request) {
  const sessionResult = requireRequestRole(request, ["manager", "trainer", "trainee"]);
  if (sessionResult.error) return sessionResult.error;
  const parsed = storeActionSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid action", issues: parsed.error.flatten() }, { status: 400 });
  if (!actionAllowedForRole(parsed.data.action, sessionResult.session.role)) return NextResponse.json({ error: "Forbidden for this role" }, { status: 403 });
  try { return NextResponse.json(await storeRepository.act(parsed.data, sessionResult.session)); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Action failed" }, { status: 409 }); }
}

function actionAllowedForRole(action: string, role: string) {
  if (role === "manager") return action === "reviewPurchaseRequest" || action === "adjustStock";
  return action === "createPurchaseRequest" || action === "cancelPurchaseRequest";
}
