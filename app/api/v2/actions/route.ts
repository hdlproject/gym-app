import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { v2Repository } from "@/lib/v2/repository";
import { v2ActionSchema } from "@/lib/v2/validation";

export async function POST(request: Request) {
  const sessionResult=requireRequestRole(request,["manager","trainer","trainee"]);
  if(sessionResult.error)return sessionResult.error;
  const parsed = v2ActionSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid action", issues: parsed.error.flatten() }, { status: 400 });
  if(!actionAllowedForRole(parsed.data.action,sessionResult.session.role))return NextResponse.json({error:"Forbidden for this role"},{status:403});
  try { return NextResponse.json(await v2Repository.act(parsed.data)); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Action failed" }, { status: 409 }); }
}

function actionAllowedForRole(action:string,role:string){
  if(role==="manager")return action==="reviewRegistration"||action==="reviewAllocation";
  if(role==="trainer")return action==="saveAvailability";
  return action==="bookTrainerSlot"||action==="requestTrainer"||action==="checkIn"||action==="finishWorkout"||action==="saveWorkoutProgress";
}
