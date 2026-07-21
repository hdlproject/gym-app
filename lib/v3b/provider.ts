import { GOAL_VALUES } from "../domain.ts";
import type { GeneratedMenuContent, GenerationContext } from "./domain.ts";
import { generatedMenuSchema } from "./validation.ts";

export interface ExerciseGenerationProvider {
  readonly name: string;
  readonly model: string;
  generate(context:GenerationContext, validationErrors?:string[]):Promise<GeneratedMenuContent>;
}

export class CloudProviderUnavailableError extends Error {}
export class CloudProviderRequestError extends Error {
  readonly status:number;
  constructor(status:number,detail?:string){super(`Cloud generator rejected the request with status ${status}${detail?`: ${detail}`:""}`);this.status=status;}
}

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

function repairGeneratedMenuPayload(payload:unknown):unknown {
  if(!payload||typeof payload!=="object")return payload;
  const menu=structuredClone(payload) as {exercises?:unknown};
  if(!Array.isArray(menu.exercises))return menu;
  menu.exercises=menu.exercises.map((item)=>{
    if(!item||typeof item!=="object")return item;
    const exercise=item as {load?:unknown;note?:unknown};
    if(!exercise.load||typeof exercise.load!=="object")return exercise;
    const load=exercise.load as {method?:unknown;valueKg?:unknown;value?:unknown;targetRpe?:unknown};
    const valueKg=typeof load.valueKg==="number"?load.valueKg:typeof load.value==="number"?load.value:null;
    const targetRpe=typeof load.targetRpe==="number"?load.targetRpe:7;
    if(load.method==="kilograms"&&valueKg!==null)return {...exercise,load:{method:"kilograms",valueKg,targetRpe}};
    if(load.method==="bodyweight")return {...exercise,load:{method:"bodyweight",valueKg:null,targetRpe:null}};
    return {...exercise,load:{method:"rpe",valueKg:null,targetRpe},note:typeof exercise.note==="string"&&exercise.note.trim()?exercise.note:"Use RPE because exact load history is not available"};
  });
  return menu;
}

function responseErrorDetailFromText(text:string):string|undefined{
  try{
    const payload=JSON.parse(text) as {error?:{message?:unknown}|string};
    if(typeof payload.error==="string")return payload.error;
    if(typeof payload.error?.message==="string")return payload.error.message;
  }catch{return undefined;}
}

const generatedMenuJsonSchema={
  type:"object",
  additionalProperties:false,
  required:["schemaVersion","title","primaryPurpose","secondaryPurposes","estimatedDurationMinutes","exercises"],
  properties:{
    schemaVersion:{type:"string",enum:["1.0"]},
    title:{type:"string"},
    primaryPurpose:{type:"string",enum:GOAL_VALUES},
    secondaryPurposes:{type:"array",items:{type:"string",enum:GOAL_VALUES}},
    estimatedDurationMinutes:{type:"integer"},
    exercises:{
      type:"array",
      items:{
        type:"object",
        additionalProperties:false,
        required:["order","exerciseId","sets","reps","load","restSeconds","note"],
        properties:{
          order:{type:"integer"},
          exerciseId:{type:"string"},
          sets:{type:"integer"},
          reps:{type:"array",items:{type:"integer"}},
          load:{
            type:"object",
            additionalProperties:false,
            required:["method","valueKg","targetRpe"],
            properties:{
              method:{type:"string",enum:["kilograms","rpe","bodyweight"]},
              valueKg:{type:["number","null"]},
              targetRpe:{type:["number","null"]},
            },
          },
          restSeconds:{type:"integer"},
          note:{type:"string"},
        },
      },
    },
  },
} as const;

export class ConfiguredCloudExerciseProvider implements ExerciseGenerationProvider {
  readonly name="configured-cloud";
  readonly model:string;
  private readonly url:string|undefined;
  private readonly apiKey:string|undefined;
  constructor(url=process.env.V3B_AI_URL??"https://api.openai.com/v1/chat/completions",apiKey=process.env.V3B_AI_API_KEY,model=process.env.V3B_AI_MODEL){this.url=url;this.apiKey=apiKey;this.model=model??"gpt-4o-mini";}

  async generate(context:GenerationContext,validationErrors:string[]=[]):Promise<GeneratedMenuContent>{
    if(!this.url||!this.apiKey)throw new CloudProviderUnavailableError("Cloud exercise generator is not configured");
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),Number(process.env.V3B_AI_TIMEOUT_MS??10000));
    try{
      const isAnthropic=new URL(this.url).hostname==="api.anthropic.com";
      const system="Generate one safe gym session. Return only the requested JSON object. Use only supplied eligible exercise IDs, keep primaryPurpose equal to the trainee's first purpose, keep secondaryPurposes equal to the remaining trainee purposes, make reps length equal sets, and never invent performance.";
      const userContent=JSON.stringify({context,outputSchema:generatedMenuJsonSchema,hardLimits:{sets:[1,5],reps:[1,30],restSeconds:[30,240],maximumLoadIncreasePercent:10},validationErrors});
      const headers:Record<string,string>=isAnthropic
        ? {"x-api-key":this.apiKey,"anthropic-version":"2023-06-01","content-type":"application/json"}
        : {authorization:`Bearer ${this.apiKey}`,"content-type":"application/json"};
      const body=isAnthropic
        ? {model:this.model,max_tokens:4096,system,messages:[{role:"user",content:userContent}]}
        : {model:this.model,messages:[{role:"system",content:system},{role:"user",content:userContent}],response_format:{type:"json_schema",json_schema:{name:"generated_exercise_menu",strict:true,schema:generatedMenuJsonSchema}}};
      console.info("[v3b-ai] request",JSON.stringify({url:this.url,provider:isAnthropic?"anthropic":"openai",model:this.model,body}));
      const response=await fetch(this.url,{method:"POST",signal:controller.signal,headers,body:JSON.stringify(body)});
      const responseText=await response.text();
      console.info("[v3b-ai] response",JSON.stringify({url:this.url,model:this.model,status:response.status,ok:response.ok,body:responseText}));
      if(!response.ok)throw new CloudProviderRequestError(response.status,responseErrorDetailFromText(responseText));
      return generatedMenuSchema.parse(repairGeneratedMenuPayload(extractPayload(JSON.parse(responseText))));
    }finally{clearTimeout(timeout);}
  }
}
