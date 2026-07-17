import { NextResponse } from "next/server";
import { v3bRepository } from "@/lib/v3b/repository";
import { v3bActionSchema } from "@/lib/v3b/validation";

export async function POST(request:Request){
  const parsed=v3bActionSchema.safeParse(await request.json());
  if(!parsed.success)return NextResponse.json({error:"Invalid v3b action",issues:parsed.error.flatten()},{status:400});
  try{return NextResponse.json(v3bRepository.act(parsed.data));}
  catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Action failed"},{status:409});}
}
