import { NextResponse } from "next/server";
import { v3bRepository } from "@/lib/v3b/repository";
import { trainerGenerateRequestSchema } from "@/lib/v3b/validation";

export async function POST(request:Request){
  const parsed=trainerGenerateRequestSchema.safeParse(await request.json());
  if(!parsed.success)return NextResponse.json({error:"Invalid trainer generation request",issues:parsed.error.flatten()},{status:400});
  try{return NextResponse.json(await v3bRepository.generate(parsed.data.traineeId),{status:201});}
  catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Generation failed"},{status:422});}
}
