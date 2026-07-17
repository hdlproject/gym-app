import { dashboardSeed } from "../data/seed.ts";
import { repository as profileRepository } from "../data/repository.ts";
import { personalizeDashboard } from "../training/catalog.ts";
import { v2Repository } from "../v2/repository.ts";
import { eligibleExercises, exerciseCatalog } from "./catalog.ts";
import type { ExerciseMenu, GeneratedExercise, GeneratedMenuContent, GenerationContext, PerformanceExercise, V3bState } from "./domain.ts";
import { CloudProviderUnavailableError, ConfiguredCloudExerciseProvider, type ExerciseGenerationProvider } from "./provider.ts";
import { v3bSeed } from "./seed.ts";
import type { V3bAction } from "./validation.ts";
import { generatedMenuSchema } from "./validation.ts";

declare global { var __formV3bState:V3bState|undefined; }

function latestPerformance(state:V3bState,traineeId:string){
  const records=state.performanceRecords.filter((record)=>record.traineeId===traineeId).sort((a,b)=>b.recordedAt.localeCompare(a.recordedAt));
  const seen=new Set<string>();const result:PerformanceExercise[]=[];
  for(const record of records)for(const exercise of record.exercises)if(!seen.has(exercise.exerciseId)){seen.add(exercise.exerciseId);result.push(exercise);}
  return result;
}
function fallback(context:GenerationContext):GeneratedMenuContent{
  const desired=Math.max(2,Math.min(context.eligibleExercises.length,Math.floor(context.session.durationMinutes/12)));
  const choices=context.eligibleExercises.slice(0,desired);
  const sets=context.trainee.experienceLevel==="Beginner"?2:3;
  const reps=context.trainee.experienceLevel==="Advanced"?8:10;
  return {schemaVersion:"1.0",title:context.session.selectedMenuTitle??`${context.trainee.purposes[0]} Session`,primaryPurpose:context.trainee.purposes[0],secondaryPurposes:context.trainee.purposes.slice(1),estimatedDurationMinutes:context.session.durationMinutes,exercises:choices.map((exercise,index)=>{
    const previous=context.previousPerformance.find((item)=>item.exerciseId===exercise.id);
    const load=previous?.prescribedLoadKg?{method:"kilograms" as const,valueKg:previous.prescribedLoadKg,targetRpe:7}:{method:"rpe" as const,valueKg:null,targetRpe:7};
    return {order:index+1,exerciseId:exercise.id,sets,reps:Array.from({length:sets},()=>reps),load,restSeconds:exercise.defaultRestSeconds,note:(previous?.score??0)>=8?"Progress only when all repetitions remain controlled":"Use controlled technique and keep repetitions in reserve"};
  })};
}

function validateMenu(content:GeneratedMenuContent,context:GenerationContext):string[]{
  const parsed=generatedMenuSchema.safeParse(content);if(!parsed.success)return parsed.error.issues.map((issue)=>issue.message);
  const errors:string[]=[];const eligible=new Set(context.eligibleExercises.map((item)=>item.id));const ids=new Set<string>();
  if(content.estimatedDurationMinutes>context.session.durationMinutes)errors.push("Estimated duration exceeds the requested duration");
  if(content.primaryPurpose!==context.trainee.purposes[0])errors.push("Primary purpose does not match trainee priority");
  for(const exercise of content.exercises){
    if(!eligible.has(exercise.exerciseId))errors.push(`Exercise ${exercise.exerciseId} is not eligible`);
    if(ids.has(exercise.exerciseId))errors.push(`Exercise ${exercise.exerciseId} is duplicated`);ids.add(exercise.exerciseId);
    if(exercise.load.method==="kilograms"){
      const prior=context.previousPerformance.find((item)=>item.exerciseId===exercise.exerciseId)?.prescribedLoadKg;
      if(!prior)errors.push(`Exact load for ${exercise.exerciseId} requires performance history`);
      else if((exercise.load.valueKg??0)>prior*1.1+0.001)errors.push(`Load progression for ${exercise.exerciseId} exceeds 10%`);
    }
  }
  return errors;
}

export function createV3bRepository(provider:ExerciseGenerationProvider,state:V3bState=structuredClone(v3bSeed)){
  state.planAssignments??=structuredClone(v3bSeed.planAssignments);
  state.performanceRecords=state.performanceRecords.map((record)=>{const normalized={...record,exercises:record.exercises.map((exercise)=>{
    const legacy=exercise as unknown as {exerciseId:string;setsCompleted?:number;repsCompleted?:number[];loadKg?:number|null;completedPrescription?:boolean;trainerNote:string};
    if("score" in exercise)return exercise;
    return {exerciseId:legacy.exerciseId,prescribedSets:legacy.setsCompleted??0,prescribedReps:legacy.repsCompleted??[],prescribedLoadKg:legacy.loadKg??null,score:legacy.completedPrescription?8:6,trainerNote:legacy.trainerNote};
  })};delete (normalized as unknown as {performanceScore?:number}).performanceScore;return normalized;});
  return {
    dashboard(role:"trainer"|"trainee"){
      const v2=v2Repository.dashboard(role);
      if(role==="trainer"&&v2.role==="trainer"){const assessmentSessions=v2.sessions.filter((session)=>session.status==="completed"||session.id===v2.activeCheckIn?.sessionId);return {role,trainees:v2.trainees.map((trainee)=>({...trainee,experienceLevel:state.experienceAssignments.find((item)=>item.traineeId===trainee.id)?.level??null,planSource:state.planAssignments.find((item)=>item.traineeId===trainee.id)?.source??"static"})),menus:state.menus,performanceRecords:state.performanceRecords,completedSessions:assessmentSessions,catalog:exerciseCatalog};}
      if(v2.role!=="trainee"||!v2.trainee)throw new Error("Trainee dashboard unavailable");
      const trainee=v2.trainee;
      return {role,planSource:state.planAssignments.find((item)=>item.traineeId===trainee.id)?.source??"static",experienceLevel:state.experienceAssignments.find((item)=>item.traineeId===trainee.id)?.level??null,menus:state.menus.filter((menu)=>menu.traineeId===trainee.id).map((menu)=>menu.status==="approved"?menu:{...menu,exercises:[]}),performanceRecords:state.performanceRecords.filter((record)=>record.traineeId===trainee.id),previousPerformance:latestPerformance(state,trainee.id)};
    },
    async generate(traineeId:string){
      const v2=v2Repository.dashboard("trainer");if(v2.role!=="trainer")throw new Error("Trainer dashboard unavailable");const trainee=v2.trainees.find((item)=>item.id===traineeId);if(!trainee)throw new Error("Trainee is not assigned to this trainer");const assignment=state.experienceAssignments.find((item)=>item.traineeId===trainee.id);if(!assignment)throw new Error("Record a completed-session experience assessment first");
      const targetSessionsPerWeek=Math.max(1,Math.min(7,Math.round(trainee.monthlyTarget/4)));
      const scheduledSessions=v2.sessions.filter((session)=>session.traineeId===trainee.id&&session.status==="scheduled").sort((a,b)=>a.startsAt.localeCompare(b.startsAt));
      const nextSession=scheduledSessions[0];
      const dashboard=trainee.id==="member_demo"?await profileRepository.getDashboard():personalizeDashboard(dashboardSeed,trainee.goals,{targetSessionsPerWeek,sessionDurationMinutes:nextSession?.durationMinutes??50});
      const durationMinutes=nextSession?.durationMinutes??dashboard.member.sessionDurationMinutes;
      const selectedMenuTitle=nextSession?.menuTitle??dashboard.weeklyPlan[0]?.title??null;
      const context:GenerationContext={trainee:{id:trainee.id,name:trainee.name,age:dashboard.member.age,heightCm:dashboard.member.heightCm,weightKg:trainee.weightKg,experienceLevel:assignment.level,purposes:trainee.goals,targetSessionsPerWeek:dashboard.member.targetSessionsPerWeek},session:{durationMinutes,selectedMenuTitle,weeklyPlan:dashboard.weeklyPlan,scheduledSessions},trainer:{id:v2.trainer.id,name:v2.trainer.name},previousPerformance:latestPerformance(state,trainee.id),eligibleExercises:eligibleExercises(trainee.goals,assignment.level)};
      if(context.eligibleExercises.length<2)throw new Error("Not enough approved exercises for this trainee");
      const started=Date.now();let content:GeneratedMenuContent|null=null;let errors:string[]=[];let attempts=0;let source:"cloud"|"fallback"="cloud";
      for(attempts=1;attempts<=2;attempts++){
        try{content=await provider.generate(context,errors);errors=validateMenu(content,context);if(!errors.length)break;content=null;}
        catch(error){content=null;if(error instanceof CloudProviderUnavailableError){attempts=0;break;}errors=[error instanceof Error?error.message:"Generation failed"];}
      }
      if(!content){source="fallback";content=fallback(context);errors=validateMenu(content,context);if(errors.length)throw new Error(errors.join("; "));}
      const menu:ExerciseMenu={...content,id:crypto.randomUUID(),traineeId:trainee.id,traineeName:trainee.name,requestedDurationMinutes:durationMinutes,selectedMenuTitle,status:"pending_review",createdAt:new Date().toISOString(),reviewedAt:null,reviewedBy:null,rejectionReason:null,metadata:{source,provider:source==="cloud"?provider.name:"deterministic",model:source==="cloud"?provider.model:"fallback-v1",promptVersion:"1.0",validatorVersion:"1.0",latencyMs:Date.now()-started,attempts:source==="cloud"?attempts:0,estimatedCostUsd:source==="fallback"?0:null}};
      state.menus=state.menus.filter((item)=>item.traineeId!==trainee.id||item.status!=="pending_review"||item.metadata.source==="manual");state.menus.unshift(menu);return structuredClone(menu);
    },
    act(input:V3bAction){
      if(input.action==="assignPlanSource"){
        const v2=v2Repository.dashboard("trainer");if(v2.role!=="trainer"||!v2.trainees.some((trainee)=>trainee.id===input.traineeId))throw new Error("Trainee is not assigned to this trainer");
        if(input.source==="ai"&&!state.menus.some((menu)=>menu.traineeId===input.traineeId&&menu.status==="approved"&&menu.metadata.source!=="manual"))throw new Error("Save an AI menu before assigning the AI plan");
        const current=state.planAssignments.find((item)=>item.traineeId===input.traineeId);if(current){current.source=input.source;current.assignedAt=new Date().toISOString();}else state.planAssignments.push({traineeId:input.traineeId,source:input.source,assignedBy:"trainer_maya",assignedAt:new Date().toISOString()});
      }
      if(input.action==="createStaticPlan"){
        const v2=v2Repository.dashboard("trainer");if(v2.role!=="trainer")throw new Error("Trainer dashboard unavailable");const trainee=v2.trainees.find((item)=>item.id===input.traineeId);if(!trainee)throw new Error("Trainee is not assigned to this trainer");
        const level=state.experienceAssignments.find((item)=>item.traineeId===trainee.id)?.level??"Beginner";const defaultExercises=eligibleExercises(trainee.goals,level).slice(0,2);if(defaultExercises.length<2)throw new Error("Not enough eligible exercises are available");
        const itemNumber=state.menus.filter((item)=>item.traineeId===trainee.id&&item.metadata.source==="manual").length+1;
        const menu:ExerciseMenu={id:crypto.randomUUID(),traineeId:trainee.id,traineeName:trainee.name,requestedDurationMinutes:50,selectedMenuTitle:null,status:"pending_review",createdAt:new Date().toISOString(),reviewedAt:null,reviewedBy:null,rejectionReason:null,schemaVersion:"1.0",title:`${trainee.goals[0]} plan ${itemNumber}`,primaryPurpose:trainee.goals[0],secondaryPurposes:trainee.goals.slice(1),estimatedDurationMinutes:50,exercises:defaultExercises.map((exercise,index)=>({order:index+1,exerciseId:exercise.id,sets:3,reps:[10,10,10],load:{method:"rpe",valueKg:null,targetRpe:7},restSeconds:exercise.defaultRestSeconds,note:"Trainer-created exercise"})),metadata:{source:"manual",provider:"trainer",model:"manual-v1",promptVersion:"1.0",validatorVersion:"1.0",latencyMs:0,attempts:0,estimatedCostUsd:0}};
        state.menus.unshift(menu);
      }
      if(input.action==="saveStaticPlan"){
        const v2=v2Repository.dashboard("trainer");if(v2.role!=="trainer")throw new Error("Trainer dashboard unavailable");const trainee=v2.trainees.find((item)=>item.id===input.traineeId);if(!trainee)throw new Error("Trainee is not assigned to this trainer");
        const assignment=state.experienceAssignments.find((item)=>item.traineeId===trainee.id);if(!assignment)throw new Error("Experience level is required");
        const plans=input.plans.map((plan)=>{const existing=plan.menuId?state.menus.find((item)=>item.id===plan.menuId&&item.traineeId===trainee.id&&item.metadata.source==="manual"&&(item.status==="pending_review"||item.status==="approved")):null;if(plan.menuId&&!existing)throw new Error("Static plan item not found");const menu=existing??{id:crypto.randomUUID(),traineeId:trainee.id,traineeName:trainee.name,requestedDurationMinutes:50,selectedMenuTitle:null,status:"pending_review" as const,createdAt:new Date().toISOString(),reviewedAt:null,reviewedBy:null,rejectionReason:null,schemaVersion:"1.0" as const,title:plan.title,primaryPurpose:trainee.goals[0],secondaryPurposes:trainee.goals.slice(1),estimatedDurationMinutes:50,exercises:plan.exercises,metadata:{source:"manual" as const,provider:"trainer",model:"manual-v1",promptVersion:"1.0",validatorVersion:"1.0",latencyMs:0,attempts:0,estimatedCostUsd:0}};const candidate={...menu,title:plan.title,exercises:plan.exercises};const context:GenerationContext={trainee:{id:trainee.id,name:trainee.name,age:dashboardSeed.member.age,heightCm:dashboardSeed.member.heightCm,weightKg:trainee.weightKg,experienceLevel:assignment.level,purposes:trainee.goals,targetSessionsPerWeek:trainee.monthlyTarget/4},session:{durationMinutes:menu.requestedDurationMinutes,selectedMenuTitle:menu.selectedMenuTitle,weeklyPlan:[],scheduledSessions:v2.sessions.filter((session)=>session.traineeId===trainee.id)},trainer:trainee.trainerId&&trainee.trainerName?{id:trainee.trainerId,name:trainee.trainerName}:null,previousPerformance:latestPerformance(state,trainee.id),eligibleExercises:eligibleExercises(trainee.goals,assignment.level)};const errors=validateMenu(candidate,context);if(errors.length)throw new Error(errors.join("; "));return {menu,title:plan.title,exercises:plan.exercises,isNew:!existing};});
        const savedAt=new Date().toISOString();for(const item of plans){item.menu.title=item.title;item.menu.exercises=item.exercises;item.menu.status="approved";item.menu.reviewedAt=savedAt;item.menu.reviewedBy="trainer_maya";item.menu.rejectionReason=null;if(item.isNew)state.menus.unshift(item.menu);}
      }
      if(input.action==="reviewMenu"){
        const menu=state.menus.find((item)=>item.id===input.menuId);if(!menu)throw new Error("Generated menu not found");if(menu.status!=="pending_review")throw new Error("Menu has already been reviewed");
        if(input.exercises)menu.exercises=input.exercises as GeneratedExercise[];
        if(input.decision==="approved"){
          const assignment=state.experienceAssignments.find((item)=>item.traineeId===menu.traineeId);if(!assignment)throw new Error("Experience level is required");
          const v2=v2Repository.dashboard("trainer");const trainee=v2.role==="trainer"?v2.trainees.find((item)=>item.id===menu.traineeId):null;if(!trainee)throw new Error("Trainee not found");
          const context:GenerationContext={trainee:{id:trainee.id,name:trainee.name,age:dashboardSeed.member.age,heightCm:dashboardSeed.member.heightCm,weightKg:trainee.weightKg,experienceLevel:assignment.level,purposes:trainee.goals,targetSessionsPerWeek:trainee.monthlyTarget/4},session:{durationMinutes:menu.requestedDurationMinutes,selectedMenuTitle:menu.selectedMenuTitle,weeklyPlan:[],scheduledSessions:v2.role==="trainer"?v2.sessions.filter((session)=>session.traineeId===trainee.id):[]},trainer:trainee.trainerId&&trainee.trainerName?{id:trainee.trainerId,name:trainee.trainerName}:null,previousPerformance:latestPerformance(state,trainee.id),eligibleExercises:eligibleExercises(trainee.goals,assignment.level)};
          const errors=validateMenu(menu,context);if(errors.length)throw new Error(errors.join("; "));
        }
        menu.status=input.decision;menu.reviewedAt=new Date().toISOString();menu.reviewedBy="trainer_maya";menu.rejectionReason=input.decision==="rejected"?(input.reason||"Rejected by trainer"):null;
      }
      if(input.action==="recordPerformance"){
        if(input.exercises.some((item)=>!exerciseCatalog.some((exercise)=>exercise.id===item.exerciseId)))throw new Error("Performance contains an unknown exercise");
        if(state.performanceRecords.some((record)=>record.sessionId===input.sessionId&&record.traineeId===input.traineeId))throw new Error("Session assessment has already been submitted");
        const v2=v2Repository.dashboard("trainer");const session=v2.role==="trainer"?v2.sessions.find((item)=>item.id===input.sessionId&&item.traineeId===input.traineeId):null;if(!session)throw new Error("Training session not found");
        const menu=state.menus.find((item)=>item.status==="approved"&&item.traineeId===input.traineeId&&item.title===session.menuTitle)??state.menus.find((item)=>item.status==="approved"&&item.traineeId===input.traineeId);if(!menu)throw new Error("Saved training plan not found");
        const exercises:PerformanceExercise[]=input.exercises.map((score)=>{const prescribed=menu.exercises.find((item)=>item.exerciseId===score.exerciseId);if(!prescribed)throw new Error(`Exercise ${score.exerciseId} is not part of the saved plan`);return {exerciseId:score.exerciseId,prescribedSets:prescribed.sets,prescribedReps:prescribed.reps,prescribedLoadKg:prescribed.load.valueKg,score:score.score,trainerNote:score.trainerNote};});
        v2Repository.completeSessionFromPerformance(input.traineeId,input.sessionId);
        state.performanceRecords.unshift({id:crypto.randomUUID(),sessionId:input.sessionId,traineeId:input.traineeId,recordedBy:"trainer_maya",recordedAt:new Date().toISOString(),experienceLevel:input.experienceLevel,exercises});
        const assignment=state.experienceAssignments.find((item)=>item.traineeId===input.traineeId);
        if(assignment){assignment.level=input.experienceLevel;assignment.assignedAt=new Date().toISOString();}
        else state.experienceAssignments.push({traineeId:input.traineeId,level:input.experienceLevel,assignedBy:"trainer_maya",assignedAt:new Date().toISOString()});
      }
      return structuredClone(state);
    },
    snapshot(){return structuredClone(state);},
  };
}

const globalState=globalThis.__formV3bState??structuredClone(v3bSeed);if(process.env.NODE_ENV!=="production")globalThis.__formV3bState=globalState;
export const v3bRepository=createV3bRepository(new ConfiguredCloudExerciseProvider(),globalState);
