import type { GeneratedMenuContent, GenerationContext } from "./domain.ts";
import { generatedMenuSchema } from "./validation.ts";

export interface ExerciseGenerationProvider {
  readonly name: string;
  readonly model: string;
  generate(context:GenerationContext, validationErrors?:string[]):Promise<GeneratedMenuContent>;
}

export class CloudProviderUnavailableError extends Error {}

function parseJsonText(content:string):unknown {
  const trimmed=content.trim();
  const fenced=trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return JSON.parse(fenced?.[1]??trimmed);
}

function extractPayload(payload:unknown):unknown {
  if(!payload||typeof payload!=="object")return payload;
  const value=payload as Record<string,unknown>;
  if(value.schemaVersion)return value;
  if(typeof value.output_text==="string")return parseJsonText(value.output_text);
  const contentBlocks=value.content;
  if(Array.isArray(contentBlocks)){
    const textBlock=contentBlocks.find((block)=>block&&typeof block==="object"&&(block as {type?:unknown}).type==="text") as {text?:unknown}|undefined;
    if(typeof textBlock?.text==="string")return parseJsonText(textBlock.text);
  }
  const choices=value.choices;
  if(Array.isArray(choices)){
    const first=choices[0] as {message?:{content?:unknown}}|undefined;
    const content=first?.message?.content;
    if(typeof content==="string")return parseJsonText(content);
  }
  return payload;
}

export class ConfiguredCloudExerciseProvider implements ExerciseGenerationProvider {
  readonly name="configured-cloud";
  readonly model:string;
  private readonly url:string|undefined;
  private readonly apiKey:string|undefined;
  constructor(url=process.env.V3B_AI_URL,apiKey=process.env.V3B_AI_API_KEY,model=process.env.V3B_AI_MODEL){this.url=url;this.apiKey=apiKey;this.model=model??"claude-haiku-4-5-20251001";}

  async generate(context:GenerationContext,validationErrors:string[]=[]):Promise<GeneratedMenuContent>{
    if(!this.url||!this.apiKey)throw new CloudProviderUnavailableError("Cloud exercise generator is not configured");
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),Number(process.env.V3B_AI_TIMEOUT_MS??10000));
    try{
      const isAnthropic=new URL(this.url).hostname==="api.anthropic.com";
      const system="Generate one safe gym session. Return only JSON matching schemaVersion 1.0. Use only supplied eligible exercise IDs and never invent performance.";
      const userContent=JSON.stringify({context,hardLimits:{sets:[1,6],reps:[1,30],restSeconds:[30,240],maximumLoadIncreasePercent:10},validationErrors});
      const headers:Record<string,string>=isAnthropic
        ? {"x-api-key":this.apiKey,"anthropic-version":"2023-06-01","content-type":"application/json"}
        : {authorization:`Bearer ${this.apiKey}`,"content-type":"application/json"};
      const body=isAnthropic
        ? {model:this.model,max_tokens:4096,system,messages:[{role:"user",content:userContent}]}
        : {model:this.model,messages:[{role:"system",content:system},{role:"user",content:userContent}],response_format:{type:"json_object"}};
      const response=await fetch(this.url,{method:"POST",signal:controller.signal,headers,body:JSON.stringify(body)});
      if(!response.ok)throw new Error(`Cloud generator returned ${response.status}`);
      return generatedMenuSchema.parse(extractPayload(await response.json()));
    }finally{clearTimeout(timeout);}
  }
}
