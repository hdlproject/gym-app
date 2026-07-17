import assert from "node:assert/strict";
import test from "node:test";
import type { GeneratedMenuContent, GenerationContext } from "../lib/v3b/domain.ts";
import { CloudProviderUnavailableError, type ExerciseGenerationProvider } from "../lib/v3b/provider.ts";
import { createV3bRepository } from "../lib/v3b/repository.ts";
import { v3bSeed } from "../lib/v3b/seed.ts";
import { v3bActionSchema } from "../lib/v3b/validation.ts";
import { v2Repository } from "../lib/v2/repository.ts";

function validOutput(context:GenerationContext):GeneratedMenuContent {
  return {schemaVersion:"1.0",title:context.session.selectedMenuTitle??"Generated session",primaryPurpose:context.trainee.purposes[0],secondaryPurposes:context.trainee.purposes.slice(1),estimatedDurationMinutes:context.session.durationMinutes,exercises:context.eligibleExercises.slice(0,2).map((exercise,index)=>({order:index+1,exerciseId:exercise.id,sets:3,reps:[10,10,10],load:{method:"rpe",valueKg:null,targetRpe:7},restSeconds:exercise.defaultRestSeconds,note:"Controlled repetitions"}))};
}

test("uses a deterministic pending-review fallback when cloud configuration is unavailable", async () => {
  const provider:ExerciseGenerationProvider={name:"missing",model:"none",generate:async()=>{throw new CloudProviderUnavailableError("missing");}};
  const repository=createV3bRepository(provider,structuredClone(v3bSeed));
  const menu=await repository.generate("member_demo");
  assert.equal(menu.status,"pending_review");
  assert.equal(menu.metadata.source,"fallback");
  assert.ok(menu.exercises.length>=2);
});

test("retries invalid cloud output and accepts a valid constrained response", async () => {
  let calls=0;
  const provider:ExerciseGenerationProvider={name:"test-cloud",model:"test-v1",generate:async(context)=>{calls++;if(calls===1)return {...validOutput(context),exercises:[{...validOutput(context).exercises[0],exerciseId:"invented_exercise"},{...validOutput(context).exercises[1]}]};return validOutput(context);}};
  const repository=createV3bRepository(provider,structuredClone(v3bSeed));
  const menu=await repository.generate("member_demo");
  assert.equal(calls,2);
  assert.equal(menu.metadata.source,"cloud");
  assert.equal(menu.metadata.attempts,2);
});

test("trainees cannot see exercise details before trainer approval", async () => {
  const provider:ExerciseGenerationProvider={name:"test",model:"test",generate:async(context)=>validOutput(context)};
  const repository=createV3bRepository(provider,structuredClone(v3bSeed));
  const generated=await repository.generate("member_demo");
  const before=repository.dashboard("trainee");
  assert.equal(before.menus.find((menu)=>menu.id===generated.id)?.exercises.length,0);
  repository.act({action:"reviewMenu",menuId:generated.id,decision:"approved",exercises:generated.exercises});
  const after=repository.dashboard("trainee");
  assert.ok((after.menus.find((menu)=>menu.id===generated.id)?.exercises.length??0)>0);
});

test("trainer approval cannot bypass the load progression limit", async () => {
  const provider:ExerciseGenerationProvider={name:"test",model:"test",generate:async(context)=>validOutput(context)};
  const repository=createV3bRepository(provider,structuredClone(v3bSeed));
  const generated=await repository.generate("member_demo");
  const unsafe=generated.exercises.map((exercise,index)=>index===0?{...exercise,load:{method:"kilograms" as const,valueKg:100,targetRpe:8}}:exercise);
  assert.throws(()=>repository.act({action:"reviewMenu",menuId:generated.id,decision:"approved",exercises:unsafe}),/exceeds 10%/);
});

test("validates trainer experience and performance actions", () => {
  assert.equal(v3bActionSchema.safeParse({action:"assignExperience",traineeId:"member_demo",level:"Expert"}).success,false);
  assert.equal(v3bActionSchema.safeParse({action:"recordPerformance",sessionId:"session_1",traineeId:"member_demo",exercises:[]}).success,false);
});

test("derives AI input from stored profile, schedule, trainer, and performance", async () => {
  let received:GenerationContext|undefined;
  const provider:ExerciseGenerationProvider={name:"context-test",model:"test",generate:async(context)=>{received=context;return validOutput(context);}};
  const repository=createV3bRepository(provider,structuredClone(v3bSeed));
  await repository.generate("member_demo");
  assert.ok(received);
  assert.equal(received.trainee.targetSessionsPerWeek>0,true);
  assert.equal(received.session.weeklyPlan.length>0,true);
  assert.equal(received.session.scheduledSessions.length>0,true);
  assert.ok(received.trainer);
  assert.equal(received.previousPerformance.length>0,true);
});

test("trainer generates a menu for the selected assigned trainee", async () => {
  const provider:ExerciseGenerationProvider={name:"trainer-selected",model:"test",generate:async(context)=>validOutput(context)};
  const repository=createV3bRepository(provider,structuredClone(v3bSeed));
  const menu=await repository.generate("trainee_2");
  assert.equal(menu.traineeId,"trainee_2");
  assert.equal(menu.traineeName,"Farhan Malik");
  await assert.rejects(()=>repository.generate("trainee_4"),/not assigned/);
});

test("regenerating an AI plan resets the previous saved AI plan", async () => {
  let version=0;
  const provider:ExerciseGenerationProvider={name:"replace-ai",model:"test",generate:async(context)=>({...validOutput(context),title:`Generated AI ${++version}`})};
  const repository=createV3bRepository(provider,structuredClone(v3bSeed));
  const first=await repository.generate("member_demo");
  repository.act({action:"reviewMenu",menuId:first.id,decision:"approved"});
  assert.equal(repository.snapshot().menus.some((menu)=>menu.id===first.id&&menu.status==="approved"),true);
  const second=await repository.generate("member_demo");
  const aiMenus=repository.snapshot().menus.filter((menu)=>menu.traineeId==="member_demo"&&menu.metadata.source!=="manual");
  assert.equal(aiMenus.length,1);
  assert.equal(aiMenus[0].id,second.id);
  assert.equal(aiMenus[0].status,"pending_review");
});

test("trainer owns each trainee plan source assignment", () => {
  const repository=createV3bRepository({name:"unused",model:"unused",generate:async(context)=>validOutput(context)},structuredClone(v3bSeed));
  assert.equal(repository.dashboard("trainee").planSource,"static");
  repository.act({action:"assignPlanSource",traineeId:"member_demo",source:"ai"});
  assert.equal(repository.dashboard("trainee").planSource,"ai");
  assert.throws(()=>repository.act({action:"assignPlanSource",traineeId:"trainee_2",source:"ai"}),/Save an AI menu/);
  repository.act({action:"assignPlanSource",traineeId:"member_demo",source:"static"});
  assert.equal(repository.dashboard("trainee").planSource,"static");
});

test("trainer records the next experience level with the session assessment", () => {
  const state=structuredClone(v3bSeed);state.performanceRecords=[];const freshRepository=createV3bRepository({name:"unused",model:"unused",generate:async(context)=>validOutput(context)},state);
  freshRepository.act({action:"recordPerformance",sessionId:"session_1",traineeId:"member_demo",experienceLevel:"Advanced",exercises:[{exerciseId:"goblet_squat",score:8,trainerNote:"Good control"}]});
  assert.equal(freshRepository.dashboard("trainee").experienceLevel,"Advanced");
});

test("saving trainer performance completes the trainee check-in", () => {
  const checkedIn=v2Repository.act({action:"checkIn",heightCm:175,weightKg:74.8}).activeCheckIn!;
  v2Repository.act({action:"finishWorkout"});
  const state=structuredClone(v3bSeed);state.performanceRecords=[];const repository=createV3bRepository({name:"unused",model:"unused",generate:async(context)=>validOutput(context)},state);
  const assessment={action:"recordPerformance" as const,sessionId:checkedIn.sessionId!,traineeId:"member_demo",experienceLevel:"Intermediate" as const,exercises:[{exerciseId:"goblet_squat",score:8,trainerNote:"Good control"}]};
  repository.act(assessment);
  const traineeDashboard=v2Repository.dashboard("trainee");
  assert.equal(traineeDashboard.role,"trainee");
  if(traineeDashboard.role!=="trainee")throw new Error("Trainee dashboard unavailable");
  assert.equal(traineeDashboard.activeCheckIn,null);
  assert.equal(traineeDashboard.sessions.find((session)=>session.id===checkedIn.sessionId)?.status,"completed");
  const traineeResults=repository.dashboard("trainee");
  assert.equal(traineeResults.performanceRecords.find((record)=>record.sessionId===checkedIn.sessionId)?.exercises[0]?.score,8);
  assert.equal(traineeResults.performanceRecords.find((record)=>record.sessionId===checkedIn.sessionId)?.experienceLevel,"Intermediate");
  const trainerResults=repository.dashboard("trainer");
  assert.ok(trainerResults.performanceRecords.some((record)=>record.sessionId===checkedIn.sessionId&&record.traineeId==="member_demo"));
  assert.throws(()=>repository.act(assessment),/already been submitted/);
});

test("static plan save appends and edits all plan items together", () => {
  const repository=createV3bRepository({name:"unused",model:"unused",generate:async(context)=>validOutput(context)},structuredClone(v3bSeed));
  repository.act({action:"createStaticPlan",traineeId:"member_demo"});
  repository.act({action:"createStaticPlan",traineeId:"member_demo"});
  const drafts=repository.snapshot().menus.filter((menu)=>menu.traineeId==="member_demo"&&menu.status==="pending_review"&&menu.metadata.source==="manual");
  assert.equal(drafts.length,2);
  assert.notEqual(drafts[0].title,drafts[1].title);
  assert.equal(drafts.every((draft)=>draft.exercises.length>=2),true);
  const plans=drafts.map((draft,index)=>({menuId:draft.id,title:`Edited static plan ${index+1}`,exercises:draft.exercises}));
  repository.act({action:"saveStaticPlan",traineeId:"member_demo",plans});
  assert.equal(repository.snapshot().menus.filter((menu)=>plans.some((plan)=>plan.menuId===menu.id)&&menu.status==="approved").length,2);
  repository.act({action:"saveStaticPlan",traineeId:"member_demo",plans:[{...plans[0],title:"Retitled static plan"}]});
  assert.equal(repository.snapshot().menus.find((menu)=>menu.id===plans[0].menuId)?.title,"Retitled static plan");
});

test("static plan save can create a new filled manual plan", () => {
  const repository=createV3bRepository({name:"unused",model:"unused",generate:async(context)=>validOutput(context)},structuredClone(v3bSeed));
  const before=repository.snapshot().menus.filter((menu)=>menu.traineeId==="member_demo"&&menu.metadata.source==="manual").length;
  repository.act({action:"saveStaticPlan",traineeId:"member_demo",plans:[{title:"Fresh manual plan",exercises:[{order:1,exerciseId:"goblet_squat",sets:3,reps:[10,10,10],load:{method:"rpe" as const,valueKg:null,targetRpe:7},restSeconds:90,note:""},{order:2,exerciseId:"barbell_squat",sets:3,reps:[8,8,8],load:{method:"rpe" as const,valueKg:null,targetRpe:7},restSeconds:120,note:""}]}]});
  const manual=repository.snapshot().menus.filter((menu)=>menu.traineeId==="member_demo"&&menu.metadata.source==="manual");
  assert.equal(manual.length,before+1);
  assert.equal(manual[0].title,"Fresh manual plan");
  assert.equal(manual[0].status,"approved");
});
