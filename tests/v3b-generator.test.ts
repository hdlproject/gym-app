import assert from "node:assert/strict";
import test from "node:test";
import type { GeneratedMenuContent, GenerationContext } from "../lib/v3b/domain.ts";
import { CloudProviderRequestError, CloudProviderUnavailableError, ConfiguredCloudExerciseProvider, type ExerciseGenerationProvider } from "../lib/v3b/provider.ts";
import { createV3bRepository } from "../lib/v3b/repository.ts";
import { v3bSeed } from "../lib/v3b/seed.ts";
import { v3bActionSchema } from "../lib/v3b/validation.ts";
import { v2Repository } from "../lib/v2/repository.ts";

const skip = process.env.DATABASE_URL ? false : "requires DATABASE_URL";

function validOutput(context:GenerationContext):GeneratedMenuContent {
  return {schemaVersion:"1.0",title:context.session.selectedMenuTitle??"Generated session",primaryPurpose:context.trainee.purposes[0],secondaryPurposes:context.trainee.purposes.slice(1),estimatedDurationMinutes:context.session.durationMinutes,exercises:context.eligibleExercises.slice(0,2).map((exercise,index)=>({order:index+1,exerciseId:exercise.id,sets:3,reps:[10,10,10],load:{method:"rpe",valueKg:null,targetRpe:7},restSeconds:exercise.defaultRestSeconds,note:"Controlled repetitions"}))};
}

test("surfaces unavailable cloud configuration instead of falling back", { skip }, async () => {
  const provider:ExerciseGenerationProvider={name:"missing",model:"none",generate:async()=>{throw new CloudProviderUnavailableError("missing");}};
  const repository=createV3bRepository(provider,structuredClone(v3bSeed));
  await assert.rejects(()=>repository.generate("member_demo"),/missing/);
});

test("surfaces cloud billing and authorization errors instead of falling back", { skip }, async () => {
  const provider:ExerciseGenerationProvider={name:"billing-test",model:"test",generate:async()=>{throw new CloudProviderRequestError(402);}};
  const repository=createV3bRepository(provider,structuredClone(v3bSeed));
  await assert.rejects(()=>repository.generate("member_demo"),/status 402/);
});

test("retries invalid cloud output and accepts a valid constrained response", { skip }, async () => {
  let calls=0;
  const provider:ExerciseGenerationProvider={name:"test-cloud",model:"test-v1",generate:async(context)=>{calls++;if(calls===1)return {...validOutput(context),exercises:[{...validOutput(context).exercises[0],exerciseId:"invented_exercise"},{...validOutput(context).exercises[1]}]};return validOutput(context);}};
  const repository=createV3bRepository(provider,structuredClone(v3bSeed));
  const menu=await repository.generate("member_demo");
  assert.ok(calls>2);
  assert.ok((await repository.snapshot()).menus.filter((item)=>item.traineeId==="member_demo"&&item.metadata.source==="cloud").length>1);
  assert.equal(menu.metadata.source,"cloud");
  assert.equal(menu.metadata.attempts,2);
});

test("trainees can see AI exercise details immediately after generation", { skip }, async () => {
  const provider:ExerciseGenerationProvider={name:"test",model:"test",generate:async(context)=>validOutput(context)};
  const repository=createV3bRepository(provider,structuredClone(v3bSeed));
  const generated=await repository.generate("member_demo");
  const after=await repository.dashboard("trainee");
  assert.ok(after.menus.some((menu)=>menu.id===generated.id));
  assert.ok((after.menus.find((menu)=>menu.id===generated.id)?.exercises.length??0)>0);
});

test("AI generation cannot bypass the load progression limit", { skip }, async () => {
  const provider:ExerciseGenerationProvider={name:"test",model:"test",generate:async(context)=>({...validOutput(context),exercises:validOutput(context).exercises.map((exercise,index)=>index===0?{...exercise,load:{method:"kilograms" as const,valueKg:100,targetRpe:8}}:exercise)})};
  const repository=createV3bRepository(provider,structuredClone(v3bSeed));
  await assert.rejects(()=>repository.generate("member_demo"),/exceeds 10%/);
});

test("normalizes missing kilogram loads to RPE before validation", { skip }, async () => {
  const provider:ExerciseGenerationProvider={name:"load-normalizer",model:"test",generate:async(context)=>({...validOutput(context),exercises:validOutput(context).exercises.map((exercise)=>({...exercise,load:{method:"kilograms",valueKg:null,targetRpe:7}}))})};
  const repository=createV3bRepository(provider,structuredClone(v3bSeed));
  const generated=await repository.generate("member_demo");
  assert.equal(generated.exercises.every((exercise)=>exercise.load.method==="rpe"),true);
});

test("repairs malformed provider load output before schema parsing", () => {
  const originalFetch=globalThis.fetch;
  const context:GenerationContext={trainee:{id:"member_demo",name:"Alex",age:29,heightCm:175,weightKg:74.8,experienceLevel:"Beginner",purposes:["Build strength"],targetSessionsPerWeek:3},session:{durationMinutes:50,selectedMenuTitle:"Foundation",weeklyPlan:[],scheduledSessions:[]},trainer:null,previousPerformance:[],eligibleExercises:[{id:"goblet_squat",name:"Goblet squat",imagePath:"/exercises/goblet-squat.png",equipmentId:"dumbbell",purposes:["Build strength"],minExperience:"Beginner",defaultRestSeconds:90},{id:"lat_pulldown",name:"Lat pulldown",imagePath:"/exercises/lat-pulldown.png",equipmentId:"machine",purposes:["Build strength"],minExperience:"Beginner",defaultRestSeconds:75}]};
  globalThis.fetch=async()=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({...validOutput(context),exercises:validOutput(context).exercises.map((exercise)=>({...exercise,load:{method:"kilograms",valueKg:null,targetRpe:7}}))})}}]}),{status:200,headers:{"content-type":"application/json"}});
  return (async()=>{
    try{
      const provider=new ConfiguredCloudExerciseProvider("https://api.openai.com/v1/chat/completions","test-key","gpt-4o-mini");
      const menu=await provider.generate(context);
      assert.equal(menu.exercises.every((exercise)=>exercise.load.method==="rpe"),true);
    }finally{globalThis.fetch=originalFetch;}
  })();
});

test("validates trainer experience and performance actions", () => {
  assert.equal(v3bActionSchema.safeParse({action:"assignExperience",traineeId:"member_demo",experienceLevel:"Expert"}).success,false);
  assert.equal(v3bActionSchema.safeParse({action:"recordPerformance",sessionId:"session_1",traineeId:"member_demo",exercises:[]}).success,false);
});

test("trainer can assign initial experience before first AI generation", { skip }, async () => {
  const state=structuredClone(v3bSeed);state.experienceAssignments=[];state.performanceRecords=[];
  const provider:ExerciseGenerationProvider={name:"initial-experience",model:"test",generate:async(context)=>{assert.equal(context.trainee.experienceLevel,"Beginner");assert.equal(context.previousPerformance.length,0);return validOutput(context);}};
  const repository=createV3bRepository(provider,state);
  await assert.rejects(()=>repository.generate("member_demo"),/initial experience/);
  await repository.act({action:"assignExperience",traineeId:"member_demo",experienceLevel:"Beginner"});
  const menu=await repository.generate("member_demo");
  assert.equal(menu.traineeId,"member_demo");
  assert.equal((await repository.dashboard("trainee")).experienceLevel,"Beginner");
});

test("derives AI input from stored profile, schedule, trainer, and performance", { skip }, async () => {
  let received:GenerationContext|undefined;
  const provider:ExerciseGenerationProvider={name:"context-test",model:"test",generate:async(context)=>{received=context;return validOutput(context);}};
  const repository=createV3bRepository(provider,structuredClone(v3bSeed));
  await repository.generate("member_demo");
  assert.ok(received);
  assert.equal(received.trainee.targetSessionsPerWeek>0,true);
  assert.equal(received.session.weeklyPlan.length>0,true);
  assert.equal(Array.isArray(received.session.scheduledSessions),true);
  assert.ok(received.trainer);
  assert.equal(received.previousPerformance.length>0,true);
});

test("trainer generates a menu for the selected assigned trainee", { skip }, async () => {
  const provider:ExerciseGenerationProvider={name:"trainer-selected",model:"test",generate:async(context)=>validOutput(context)};
  const repository=createV3bRepository(provider,structuredClone(v3bSeed));
  const menu=await repository.generate("trainee_2");
  assert.equal(menu.traineeId,"trainee_2");
  assert.equal(menu.traineeName,"Farhan Malik");
  await assert.rejects(()=>repository.generate("trainee_4"),/not assigned/);
});

test("regenerating an AI plan resets the previous saved AI plan", { skip }, async () => {
  let version=0;
  const provider:ExerciseGenerationProvider={name:"replace-ai",model:"test",generate:async(context)=>({...validOutput(context),title:`Generated AI ${++version}`})};
  const repository=createV3bRepository(provider,structuredClone(v3bSeed));
  const first=await repository.generate("member_demo");
  assert.equal((await repository.snapshot()).menus.some((menu)=>menu.id===first.id),true);
  const second=await repository.generate("member_demo");
  const aiMenus=(await repository.snapshot()).menus.filter((menu)=>menu.traineeId==="member_demo"&&menu.metadata.source!=="manual");
  assert.equal(aiMenus.some((menu)=>menu.id===first.id),false);
  assert.ok(aiMenus.length>1);
  assert.equal(aiMenus[0].id,second.id);
});

test("trainer owns each trainee plan source assignment", { skip }, async () => {
  const repository=createV3bRepository({name:"unused",model:"unused",generate:async(context)=>validOutput(context)},structuredClone(v3bSeed));
  assert.equal((await repository.dashboard("trainee")).planSource,"manual");
  await repository.act({action:"assignPlanSource",traineeId:"member_demo",source:"ai"});
  assert.equal((await repository.dashboard("trainee")).planSource,"ai");
  await repository.act({action:"assignPlanSource",traineeId:"trainee_2",source:"ai"});
  await repository.act({action:"assignPlanSource",traineeId:"member_demo",source:"manual"});
  assert.equal((await repository.dashboard("trainee")).planSource,"manual");
});

test("trainer records the next experience level with the session assessment", { skip }, async () => {
  const state=structuredClone(v3bSeed);state.performanceRecords=[];const freshRepository=createV3bRepository({name:"unused",model:"unused",generate:async(context)=>validOutput(context)},state);
  await freshRepository.act({action:"recordPerformance",sessionId:"session_1",traineeId:"member_demo",experienceLevel:"Advanced",exercises:[{exerciseId:"goblet_squat",score:8,trainerNote:"Good control"}]});
  assert.equal((await freshRepository.dashboard("trainee")).experienceLevel,"Advanced");
  await assert.rejects(()=>freshRepository.act({action:"assignExperience",traineeId:"member_demo",experienceLevel:"Beginner"}),/read-only/);
});

test("saving trainer performance completes the trainee check-in", { skip: process.env.DATABASE_URL ? false : "requires DATABASE_URL" }, async () => {
  await v2Repository.act({action:"bookTrainerSlot",trainerId:"trainer_maya",date:"2026-07-18",hour:11,menuTitle:"Full Body Foundation"});
  const checkedIn=(await v2Repository.act({action:"checkIn",heightCm:175,weightKg:74.8})).activeCheckIn!;
  await v2Repository.act({action:"finishWorkout"});
  const state=structuredClone(v3bSeed);state.performanceRecords=[];const repository=createV3bRepository({name:"unused",model:"unused",generate:async(context)=>validOutput(context)},state);
  const assessment={action:"recordPerformance" as const,sessionId:checkedIn.sessionId!,traineeId:"member_demo",experienceLevel:"Intermediate" as const,exercises:[{exerciseId:"goblet_squat",score:8,trainerNote:"Good control"}]};
  await repository.act(assessment);
  const traineeDashboard=await v2Repository.dashboard("trainee");
  assert.equal(traineeDashboard.role,"trainee");
  if(traineeDashboard.role!=="trainee")throw new Error("Trainee dashboard unavailable");
  assert.equal(traineeDashboard.activeCheckIn,null);
  assert.equal(traineeDashboard.sessions.find((session)=>session.id===checkedIn.sessionId)?.status,"completed");
  const traineeResults=await repository.dashboard("trainee");
  assert.equal(traineeResults.performanceRecords.find((record)=>record.sessionId===checkedIn.sessionId)?.exercises[0]?.score,8);
  assert.equal(traineeResults.performanceRecords.find((record)=>record.sessionId===checkedIn.sessionId)?.experienceLevel,"Intermediate");
  const trainerResults=await repository.dashboard("trainer");
  assert.ok(trainerResults.performanceRecords.some((record)=>record.sessionId===checkedIn.sessionId&&record.traineeId==="member_demo"));
  await assert.rejects(()=>repository.act(assessment),/already been submitted/);
});

test("manual plan save appends and edits all plan items together", { skip }, async () => {
  const repository=createV3bRepository({name:"unused",model:"unused",generate:async(context)=>validOutput(context)},structuredClone(v3bSeed));
  await repository.act({action:"createManualPlan",traineeId:"member_demo"});
  await repository.act({action:"createManualPlan",traineeId:"member_demo"});
  const drafts=(await repository.snapshot()).menus.filter((menu)=>menu.traineeId==="member_demo"&&menu.metadata.source==="manual"&&menu.title.includes("plan"));
  assert.equal(drafts.length,2);
  assert.notEqual(drafts[0].title,drafts[1].title);
  assert.equal(drafts.every((draft)=>draft.exercises.length>=2),true);
  const plans=drafts.map((draft,index)=>({menuId:draft.id,title:`Edited manual plan ${index+1}`,exercises:draft.exercises}));
  await repository.act({action:"saveManualPlan",traineeId:"member_demo",plans});
  assert.equal((await repository.snapshot()).menus.filter((menu)=>plans.some((plan)=>plan.menuId===menu.id)).length,2);
  await repository.act({action:"saveManualPlan",traineeId:"member_demo",plans:[{...plans[0],title:"Retitled manual plan"}]});
  assert.equal((await repository.snapshot()).menus.find((menu)=>menu.id===plans[0].menuId)?.title,"Retitled manual plan");
});

test("manual plan save can create a new filled manual plan", { skip }, async () => {
  const repository=createV3bRepository({name:"unused",model:"unused",generate:async(context)=>validOutput(context)},structuredClone(v3bSeed));
  const before=(await repository.snapshot()).menus.filter((menu)=>menu.traineeId==="member_demo"&&menu.metadata.source==="manual").length;
  await repository.act({action:"saveManualPlan",traineeId:"member_demo",plans:[{title:"Fresh manual plan",exercises:[{order:1,exerciseId:"goblet_squat",sets:3,reps:[10,10,10],load:{method:"rpe" as const,valueKg:null,targetRpe:7},restSeconds:90,note:""},{order:2,exerciseId:"barbell_squat",sets:3,reps:[8,8,8],load:{method:"rpe" as const,valueKg:null,targetRpe:7},restSeconds:120,note:""}]}]});
  const manual=(await repository.snapshot()).menus.filter((menu)=>menu.traineeId==="member_demo"&&menu.metadata.source==="manual");
  assert.equal(manual.length,before+1);
  assert.equal(manual[0].title,"Fresh manual plan");
});

test("manual plan save allows trainer-selected catalog exercises, duplicates, and exact loads", { skip }, async () => {
  const repository=createV3bRepository({name:"unused",model:"unused",generate:async(context)=>validOutput(context)},structuredClone(v3bSeed));
  await repository.act({action:"saveManualPlan",traineeId:"member_demo",plans:[{title:"Trainer custom conditioning",exercises:[
    {order:1,exerciseId:"incline_walk",sets:2,reps:[10,10],load:{method:"kilograms" as const,valueKg:10,targetRpe:7},restSeconds:60,note:"Warm up"},
    {order:2,exerciseId:"lat_pulldown",sets:3,reps:[10,10,10],load:{method:"kilograms" as const,valueKg:20,targetRpe:7},restSeconds:75,note:"Pull smooth"},
    {order:3,exerciseId:"incline_walk",sets:1,reps:[12],load:{method:"kilograms" as const,valueKg:12,targetRpe:7},restSeconds:60,note:"Cooldown"},
  ]}]});
  const manual=(await repository.snapshot()).menus.find((menu)=>menu.title==="Trainer custom conditioning");
  assert.equal(manual?.exercises.filter((exercise)=>exercise.exerciseId==="incline_walk").length,2);
});
