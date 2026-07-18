"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { ExerciseCatalogItem, ExerciseMenu, ExperienceLevel, GeneratedExercise, PerformanceExercise, PerformanceRecord, PlanSource } from "@/lib/v3b/domain";
import type { PortalSession, PortalTrainee } from "@/lib/v2/domain";
import { exerciseCatalog } from "@/lib/v3b/catalog";

type TraineeGeneratorData={role:"trainee";planSource:PlanSource;experienceLevel:ExperienceLevel|null;menus:ExerciseMenu[];performanceRecords:PerformanceRecord[];previousPerformance:PerformanceExercise[]};
type TrainerTrainee=PortalTrainee&{experienceLevel:ExperienceLevel|null;planSource:PlanSource};
type TrainerGeneratorData={role:"trainer";trainees:TrainerTrainee[];menus:ExerciseMenu[];performanceRecords:PerformanceRecord[];completedSessions:PortalSession[];catalog:ExerciseCatalogItem[]};
const successAlerts=new Set(["Plan source applied","Experience level saved","AI plan generated and saved","Plan saved","Assessment saved","Blank plan discarded."]);
const alertClass=(message:string|null|undefined)=>`generator-alert${message&&successAlerts.has(message)?"":" error"}`;

export function TraineeAssignedPlan({manualFallbackPlan,bookedMenuTitles=[],onUseMenu}:{manualFallbackPlan:React.ReactNode;bookedMenuTitles?:string[];onUseMenu:(menu:ExerciseMenu,isBooked:boolean)=>void}){
  const [data,setData]=useState<TraineeGeneratorData|null>(null);
  useEffect(()=>{let cancelled=false;const refresh=()=>fetch("/api/v3b/dashboard?role=trainee").then((response)=>response.json()).then((next:TraineeGeneratorData)=>{if(!cancelled)setData(next);});void refresh();const timer=window.setInterval(()=>{void refresh();},5000);return()=>{cancelled=true;window.clearInterval(timer);};},[]);
  if(!data)return <div className="card generator-empty">Loading your trainer-assigned plan…</div>;
  if(data.planSource==="manual"){const manualMenus=data.menus.filter((menu)=>menu.metadata.source==="manual");return <section className="assigned-plan-source"><div className="assigned-plan-banner"><span>TRAINER-ASSIGNED PLAN</span><strong>Manual program</strong></div>{manualMenus.length?<div className="generated-menu-list">{manualMenus.map((menu)=><GeneratedMenuCard key={menu.id} menu={menu} isBooked={bookedMenuTitles.includes(menu.title)} onUseMenu={onUseMenu}/>)}</div>:manualFallbackPlan}</section>;}
  const aiMenus=data.menus.filter((menu)=>menu.metadata.source!=="manual");
  return <section className="generator-section assigned-plan-source"><div className="section-title"><div><p className="eyebrow">TRAINER-ASSIGNED PLAN · AI</p><h2>Your AI exercise menu</h2><p>Your trainer generated and assigned this plan.</p></div></div><article className="card ai-generation-status"><div className="generator-experience"><span>SESSION-END EXPERIENCE</span><strong>{data.experienceLevel??"Awaiting assessment"}</strong></div><p>This is your current AI-generated plan.</p></article><div className="generated-menu-list">{aiMenus.map((menu)=><GeneratedMenuCard key={menu.id} menu={menu} isBooked={bookedMenuTitles.includes(menu.title)} onUseMenu={onUseMenu}/>)} {!aiMenus.length&&<div className="card generator-empty">No AI-generated plan is available yet.</div>}</div></section>;
}

export function TraineePerformanceResults(){
  const [data,setData]=useState<TraineeGeneratorData|null>(null);
  useEffect(()=>{let cancelled=false;const refresh=()=>fetch("/api/v3b/dashboard?role=trainee").then((response)=>response.json()).then((next:TraineeGeneratorData)=>{if(!cancelled)setData(next);});void refresh();const timer=window.setInterval(()=>{void refresh();},5000);return()=>{cancelled=true;window.clearInterval(timer);};},[]);
  if(!data)return <div className="card generator-empty">Loading trainer assessments…</div>;
  return <><ExerciseScoreSummary records={data.performanceRecords}/><PerformanceHistory records={data.performanceRecords}/></>;
}

export function TrainerTraineePlanSourceControl({traineeId}:{traineeId:string}){
  const [data,setData]=useState<TrainerGeneratorData|null>(null);const [selectedSource,setSelectedSource]=useState<PlanSource>("manual");const [busy,setBusy]=useState(false);const [message,setMessage]=useState<string|null>(null);
  const refresh=async()=>{const next=await fetch("/api/v3b/dashboard?role=trainer").then((response)=>response.json()) as TrainerGeneratorData;setData(next);return next;};
  useEffect(()=>{let cancelled=false;fetch("/api/v3b/dashboard?role=trainer").then((response)=>response.json()).then((next:TrainerGeneratorData)=>{if(cancelled)return;setData(next);const trainee=next.trainees.find((item)=>item.id===traineeId);setSelectedSource(trainee?.planSource??"manual");});return()=>{cancelled=true;};},[traineeId]);
  const preview=(source:PlanSource)=>{setSelectedSource(source);setMessage(null);window.dispatchEvent(new CustomEvent("v3b-plan-source-previewed",{detail:{traineeId,source}}));};
  const apply=async()=>{const current=data?.trainees.find((item)=>item.id===traineeId)?.planSource??"manual";if(selectedSource===current)return;setBusy(true);const response=await fetch("/api/v3b/actions",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"assignPlanSource",traineeId,source:selectedSource})});const payload=await response.json();if(!response.ok){setBusy(false);setMessage(payload.error??"Unable to apply plan source");return;}const next=await refresh();const applied=next.trainees.find((item)=>item.id===traineeId)?.planSource??selectedSource;setSelectedSource(applied);setMessage("Plan source applied");setBusy(false);window.dispatchEvent(new CustomEvent("v3b-plan-source-changed",{detail:{traineeId,source:applied}}));};
  if(!data)return <section className="portal-panel trainer-plan-source-card"><div className="portal-loading">Loading plan source…</div></section>;
  const trainee=data.trainees.find((item)=>item.id===traineeId);const aiAvailable=data.menus.some((menu)=>menu.traineeId===traineeId&&menu.metadata.source!=="manual");
  const isDirty=selectedSource!==(trainee?.planSource??"manual");
  return <section className="portal-panel trainer-plan-source-card"><div className="trainer-plan-source-control"><div><strong>Plan construction</strong><span>{aiAvailable?"Toggle previews the plan area. Apply changes what the trainee sees.":"AI can be previewed for generation; generated plans are saved immediately."}</span></div><div className="plan-mode-toggle" role="group" aria-label="Plan construction method"><button className={selectedSource==="manual"?"active":""} disabled={busy} onClick={()=>preview("manual")}>Manual</button><button className={selectedSource==="ai"?"active":""} disabled={busy} onClick={()=>preview("ai")}>AI</button></div></div>{isDirty||busy?<button className="primary-button save-plan-button" disabled={busy} onClick={()=>void apply()}>{busy?"Applying…":"Apply plan source"}</button>:<span className="readonly-pill save-plan-button">Applied</span>}{message&&<div className={alertClass(message)}>{message}</div>}</section>;
}

export function TrainerTraineeExperienceControl({traineeId}:{traineeId:string}){
  const [data,setData]=useState<TrainerGeneratorData|null>(null);const [level,setLevel]=useState<ExperienceLevel>("Beginner");const [busy,setBusy]=useState(false);const [message,setMessage]=useState<string|null>(null);
  const refresh=async()=>{const next=await fetch("/api/v3b/dashboard?role=trainer").then((response)=>response.json()) as TrainerGeneratorData;setData(next);const trainee=next.trainees.find((item)=>item.id===traineeId);setLevel(trainee?.experienceLevel??"Beginner");};
  useEffect(()=>{let cancelled=false;fetch("/api/v3b/dashboard?role=trainer").then((response)=>response.json()).then((next:TrainerGeneratorData)=>{if(cancelled)return;setData(next);const trainee=next.trainees.find((item)=>item.id===traineeId);setLevel(trainee?.experienceLevel??"Beginner");});return()=>{cancelled=true;};},[traineeId]);
  const save=async()=>{setBusy(true);setMessage(null);const response=await fetch("/api/v3b/actions",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"assignExperience",traineeId,experienceLevel:level})});const payload=await response.json();setBusy(false);if(!response.ok){setMessage(payload.error??"Unable to save experience level");return;}setMessage("Experience level saved");await refresh();window.dispatchEvent(new CustomEvent("v3b-experience-changed",{detail:{traineeId}}));};
  if(!data)return <section className="portal-panel trainer-plan-source-card"><div className="portal-loading">Loading experience assessment…</div></section>;
  const current=data.trainees.find((item)=>item.id===traineeId)?.experienceLevel;const hasSessionAssessment=data.performanceRecords.some((record)=>record.traineeId===traineeId);
  return <section className="portal-panel trainer-plan-source-card"><div className="trainer-plan-source-control"><div><strong>Initial experience assessment</strong><span>{hasSessionAssessment?"Read-only after the first submitted session assessment.":current?`Current level: ${current}`:"Set before the first AI-generated plan or manual plan save."}</span></div>{hasSessionAssessment?<div className="generator-experience"><span>EXPERIENCE LEVEL</span><strong>{current??"Not assigned"}</strong></div>:<><label className="session-experience">EXPERIENCE LEVEL<select value={level} onChange={(event)=>setLevel(event.target.value as ExperienceLevel)}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label><button className="primary-button" disabled={busy} onClick={()=>void save()}>{busy?"Saving…":"Save"}</button></>}</div>{message&&<div className={alertClass(message)}>{message}</div>}</section>;
}

export function TrainerTraineePlanManagement({traineeId}:{traineeId:string}){
  const [data,setData]=useState<TrainerGeneratorData|null>(null);const [previewSource,setPreviewSource]=useState<PlanSource|null>(null);const [busy,setBusy]=useState<string|null>(null);const [message,setMessage]=useState<string|null>(null);
  const setNextData=(next:TrainerGeneratorData)=>{setData(next);};
  const refresh=async()=>{const next=await fetch("/api/v3b/dashboard?role=trainer").then((response)=>response.json()) as TrainerGeneratorData;setNextData(next);};
  useEffect(()=>{let cancelled=false;const load=()=>fetch("/api/v3b/dashboard?role=trainer").then((response)=>response.json()).then((next:TrainerGeneratorData)=>{if(cancelled)return;setNextData(next);});void load();const sync=(event:Event)=>{const detail=(event as CustomEvent<{traineeId:string}>).detail;if(detail?.traineeId===traineeId)void load();};const preview=(event:Event)=>{const detail=(event as CustomEvent<{traineeId:string;source:PlanSource}>).detail;if(detail?.traineeId===traineeId)setPreviewSource(detail.source);};window.addEventListener("v3b-plan-source-changed",sync);window.addEventListener("v3b-experience-changed",sync);window.addEventListener("v3b-plan-source-previewed",preview);return()=>{cancelled=true;window.removeEventListener("v3b-plan-source-changed",sync);window.removeEventListener("v3b-experience-changed",sync);window.removeEventListener("v3b-plan-source-previewed",preview);};},[traineeId]);
  const act=async(body:Record<string,unknown>,success:string)=>{setBusy(String(body.action==="saveManualPlan"?body.action:body.menuId??body.traineeId??body.sessionId??body.action));const response=await fetch("/api/v3b/actions",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});const payload=await response.json();setBusy(null);if(!response.ok){setMessage(payload.error??"Action failed");return false;}setMessage(success);await refresh();return true;};
  const generate=async()=>{setBusy(traineeId);setMessage(null);const response=await fetch("/api/v3b/generate",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({traineeId})});const payload=await response.json();setBusy(null);if(!response.ok){setMessage(payload.error??"Generation failed");return;}setMessage("AI plan generated and saved");await refresh();};
  if(!data)return <div className="portal-loading">Loading generator…</div>;
  const trainee=data.trainees.find((item)=>item.id===traineeId);const source=previewSource??trainee?.planSource??"manual";
  const isManual=source==="manual";
  if(isManual)return <ManualPlanManagement data={data} traineeId={traineeId} busy={busy} message={message} act={act}/>;
  const savedPlans=data.menus.filter((menu)=>menu.traineeId===traineeId&&menu.metadata.source!=="manual");
  return <section className="embedded-ai-management">
    <div className="embedded-ai-head"><div><p className="eyebrow">TRAINING PLAN</p><h2>Plan management</h2><span>Generate an AI plan from stored trainee data. Regeneration replaces the saved AI plan.</span></div><button className="primary-button" disabled={busy!==null||!trainee?.experienceLevel} onClick={()=>generate()}>{busy===traineeId?"Generating…":savedPlans.length?"Regenerate AI plan":"Generate AI plan"}</button></div>
    {message&&<div className={alertClass(message)}>{message}</div>}
    <section className="generator-review-section"><div className="panel-head"><h2>Saved AI plan</h2><span>{savedPlans.length}</span></div>{savedPlans.length?<div className="generated-menu-list">{savedPlans.map((menu)=><GeneratedMenuCard key={menu.id} menu={menu}/>)}</div>:<div className="portal-panel generator-empty">Generate an AI plan to create saved plan items.</div>}</section>
  </section>;
}

type EditableExercise=Partial<Omit<GeneratedExercise,"reps">>&{reps?:(number|undefined)[]};
type EditableManualPlan={id:string;menuId?:string;title:string;exercises:EditableExercise[]};

const newEmptyExercise=():EditableExercise=>({});
const editablePlanFromMenu=(menu:ExerciseMenu):EditableManualPlan=>({id:menu.id,menuId:menu.id,title:menu.title,exercises:structuredClone(menu.exercises)});
const exerciseHasInput=(exercise:EditableExercise)=>Boolean(exercise.exerciseId||exercise.sets!==undefined||(exercise.reps?.length??0)>0||exercise.load?.valueKg!==undefined||exercise.restSeconds!==undefined||exercise.note?.trim());
const exerciseIsComplete=(exercise:EditableExercise)=>Boolean(exercise.exerciseId&&exercise.sets&&exercise.sets>=1&&exercise.sets<=5&&exercise.reps?.length===exercise.sets&&exercise.reps.every((rep)=>rep!==undefined&&Number.isInteger(rep)&&rep>=1&&rep<=30)&&exercise.restSeconds);
const toGeneratedExercise=(exercise:EditableExercise,index:number):GeneratedExercise=>({order:index+1,exerciseId:exercise.exerciseId!,sets:exercise.sets!,reps:exercise.reps!.map((rep)=>rep!),load:exercise.load??{method:"rpe",valueKg:null,targetRpe:7},restSeconds:exercise.restSeconds!,note:exercise.note??""});
const numberValue=(value:string)=>{if(value==="")return undefined;const next=Number(value);return Number.isFinite(next)?next:undefined;};
const resizeReps=(reps:(number|undefined)[]|undefined,sets:number|undefined)=>sets?Array.from({length:sets},(_,index)=>reps?.[index]??reps?.findLast((rep)=>rep!==undefined)??8):undefined;

function ManualPlanManagement({data,traineeId,busy,message,act}:{data:TrainerGeneratorData;traineeId:string;busy:string|null;message:string|null;act:(body:Record<string,unknown>,success:string)=>Promise<boolean>}){
  const saved=data.menus.filter((menu)=>menu.traineeId===traineeId&&menu.metadata.source==="manual");
  const allItems=saved;
  const [editing,setEditing]=useState(saved.length===0);
  const [editablePlans,setEditablePlans]=useState<EditableManualPlan[]>(()=>allItems.map(editablePlanFromMenu));
  const [localError,setLocalError]=useState<string|null>(null);
  const beginEdit=()=>{setEditablePlans(allItems.map(editablePlanFromMenu));setLocalError(null);setEditing(true);};
  const addPlan=()=>{setEditablePlans((current)=>[...current,{id:`new_${crypto.randomUUID()}`,title:"",exercises:[newEmptyExercise()]}]);setLocalError(null);};
  const addManualExercise=(planId:string)=>setEditablePlans((current)=>current.map((plan)=>plan.id===planId?{...plan,exercises:[...plan.exercises,newEmptyExercise()]}:plan));
  const patchManualExercise=(planId:string,index:number,patch:EditableExercise)=>setEditablePlans((current)=>current.map((plan)=>plan.id===planId?{...plan,exercises:plan.exercises.map((exercise,itemIndex)=>itemIndex===index?{...exercise,...patch}:exercise)}:plan));
  const save=async()=>{setLocalError(null);const plans=[];for(const plan of editablePlans){const filledExercises=plan.exercises.filter(exerciseHasInput);const completeExercises=filledExercises.filter(exerciseIsComplete);const hasAnyInput=plan.title.trim().length>0||filledExercises.length>0;if(!hasAnyInput)continue;if(plan.title.trim().length<3){setLocalError("Fill the plan title or leave the whole new plan empty.");return;}if(filledExercises.length!==completeExercises.length){setLocalError("Finish every partially filled exercise row or leave it completely empty.");return;}if(completeExercises.length<2){setLocalError("Each filled plan item needs at least two complete exercises.");return;}plans.push({menuId:plan.menuId,title:plan.title,exercises:completeExercises.map(toGeneratedExercise)});}if(!plans.length){setEditablePlans([]);setLocalError("Blank plan discarded.");setEditing(false);return;}const ok=await act({action:"saveManualPlan",traineeId,plans},"Plan saved");if(ok){setEditablePlans([]);setEditing(false);}};
  return <section className="embedded-ai-management">
    <div className="embedded-ai-head"><div><p className="eyebrow">TRAINING PLAN</p><h2>Plan management</h2><span>{editing?"Edit all manual plan items together. Blank new rows are ignored on save.":"Manual plan items are read-only until you edit the plan."}</span></div></div>
    <section className="generator-review-section"><div className="panel-head"><h2>{editing?"Plan editor":"Saved plan items"}</h2><span>{editing?editablePlans.length:allItems.length}</span></div>{!editing&&allItems.length>0&&<div className="generated-menu-list">{allItems.map((menu)=><GeneratedMenuCard key={menu.id} menu={menu}/>)}</div>}{editing&&editablePlans.map((plan)=><article className="portal-panel review-menu-card" key={plan.id}><div className="review-menu-head"><div><span>{plan.menuId?"Saved manual item":"New manual item"}</span><label className="plan-title-field">Plan title<input value={plan.title} onChange={(event)=>setEditablePlans((current)=>current.map((item)=>item.id===plan.id?{...item,title:event.target.value}:item))}/></label><small>manual plan item</small></div></div><div className="editable-exercises">{plan.exercises.map((exercise,index)=><ManualExerciseRow key={`${plan.id}-${index}`} catalog={data.catalog} exercise={exercise} index={index} onPatch={(patch)=>patchManualExercise(plan.id,index,patch)}/>)}</div><button className="outline-button add-exercise-bottom" type="button" onClick={()=>addManualExercise(plan.id)}>+ Add exercise</button></article>)}{editing&&!editablePlans.length&&<div className="portal-panel generator-empty">Select New plan to append a blank plan item.</div>}{!editing&&!allItems.length&&<div className="portal-panel generator-empty">Select Edit plan, then New plan to append a plan item.</div>}<div className="plan-editor-actions">{editing&&<button className="outline-button" disabled={busy!==null} onClick={addPlan}>+ New plan</button>}<button className="primary-button save-plan-button" disabled={busy!==null} onClick={()=>editing?void save():beginEdit()}>{editing?busy==="saveManualPlan"?"Saving…":"Save plan":"Edit plan"}</button></div>{(message||localError)&&<div className={alertClass(localError??message)}>{localError??message}</div>}</section>
  </section>;
}

function ManualExerciseRow({catalog,exercise,index,onPatch}:{catalog:ExerciseCatalogItem[];exercise:EditableExercise;index:number;onPatch:(patch:EditableExercise)=>void}){
  const reps=exercise.reps??[];
  const setCount=exercise.sets??0;
  return <div className="editable-exercise"><ExercisePicker catalog={catalog} value={exercise.exerciseId} label={`Exercise ${index+1}`} onChange={(exerciseId)=>onPatch({exerciseId})}/><label>Sets<StepperInput value={exercise.sets} min={1} max={5} step={1} inputMode="numeric" onChange={(sets)=>onPatch({sets,reps:resizeReps(exercise.reps,sets)})}/></label><fieldset className="reps-per-set"><legend>Reps</legend>{setCount>0?Array.from({length:setCount},(_,repIndex)=><label key={repIndex}>Set {repIndex+1}<StepperInput value={reps[repIndex]} min={1} max={30} step={1} inputMode="numeric" onChange={(value)=>{const next:(number|undefined)[]=[...resizeReps(exercise.reps,setCount)!];next[repIndex]=value;onPatch({reps:next});}}/></label>):<span>Set count first</span>}</fieldset><label>Load<div className="unit-stepper"><StepperInput value={exercise.load?.valueKg??undefined} min={0} step={0.5} inputMode="decimal" onChange={(load)=>onPatch({load:load===undefined?undefined:{method:"kilograms",valueKg:load,targetRpe:exercise.load?.targetRpe??7}})}/><span>kg</span></div></label><label>Rest<div className="unit-stepper"><StepperInput value={exercise.restSeconds} min={30} max={240} step={5} inputMode="numeric" onChange={(restSeconds)=>onPatch({restSeconds})}/><span>seconds</span></div></label></div>;
}

function StepperInput({value,min,max,step,inputMode,onChange}:{value:number|undefined;min:number;max?:number;step:number;inputMode:"numeric"|"decimal";onChange:(value:number|undefined)=>void}){
  const clamp=(next:number)=>Math.min(max??next,Math.max(min,next));
  const adjust=(direction:-1|1)=>onChange(clamp((value??min)+direction*step));
  return <div className="design-stepper">
    <button type="button" aria-label="Decrease" disabled={value!==undefined&&value<=min} onClick={()=>adjust(-1)}>−</button>
    <input type="number" inputMode={inputMode} min={min} max={max} step={step} value={value??""} onChange={(event)=>{const next=numberValue(event.target.value);onChange(next===undefined?undefined:clamp(next));}}/>
    <button type="button" aria-label="Increase" disabled={max!==undefined&&value!==undefined&&value>=max} onClick={()=>adjust(1)}>+</button>
  </div>;
}

function ExercisePicker({catalog,value,label,onChange}:{catalog:ExerciseCatalogItem[];value?:string;label:string;onChange:(value:string|undefined)=>void}){
  const [open,setOpen]=useState(false);
  const selected=catalog.find((item)=>item.id===value);
  const choose=(exerciseId:string|undefined)=>{onChange(exerciseId);setOpen(false);};
  return <div className="exercise-picker" onBlur={(event)=>{if(!event.currentTarget.contains(event.relatedTarget))setOpen(false);}}>
    <button type="button" className={`exercise-picker-trigger ${selected?"selected":""}`} aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={()=>setOpen((current)=>!current)}>
      {selected?<><Image src={selected.imagePath} alt="" width={72} height={72}/><span><strong>{selected.name}</strong><small>{selected.equipmentId.replaceAll("_"," ")}</small></span></>:<span><strong>Select exercise</strong><small>Open exercise grid</small></span>}
      <i aria-hidden>⌄</i>
    </button>
    {open&&<div className="exercise-picker-popover" role="listbox" aria-label={label}>
      {value&&<button type="button" role="option" aria-selected={false} className="clear-option" onClick={()=>choose(undefined)}><span className="exercise-picker-empty">—</span><strong>Clear</strong></button>}
      {catalog.map((item)=><button type="button" role="option" aria-selected={item.id===value} className={item.id===value?"selected":""} key={item.id} onMouseDown={(event)=>event.preventDefault()} onClick={()=>choose(item.id)}>
        <Image src={item.imagePath} alt="" width={128} height={128}/>
        <span><strong>{item.name}</strong></span>
      </button>)}
    </div>}
  </div>;
}

export function TrainerTraineePerformance({traineeId}:{traineeId:string}){
  const [data,setData]=useState<TrainerGeneratorData|null>(null);const [busy,setBusy]=useState<string|null>(null);const [message,setMessage]=useState<string|null>(null);
  const refresh=async()=>setData(await fetch("/api/v3b/dashboard?role=trainer").then((response)=>response.json()));
  useEffect(()=>{let cancelled=false;fetch("/api/v3b/dashboard?role=trainer").then((response)=>response.json()).then((next:TrainerGeneratorData)=>{if(!cancelled)setData(next);});return()=>{cancelled=true;};},[]);
  if(!data)return <div className="portal-loading">Loading assessments…</div>;const records=data.performanceRecords.filter((record)=>record.traineeId===traineeId);const sessions=data.completedSessions.filter((session)=>session.traineeId===traineeId&&!records.some((record)=>record.sessionId===session.id));
  const submit=async(session:PortalSession,experienceLevel:ExperienceLevel,exercises:ExerciseScoreInput[])=>{setBusy(session.id);const response=await fetch("/api/v3b/actions",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"recordPerformance",sessionId:session.id,traineeId,experienceLevel,exercises})});const payload=await response.json();setBusy(null);setMessage(response.ok?"Assessment saved":payload.error??"Unable to save assessment");if(response.ok)await refresh();};
  return <section className="trainee-performance-inline"><div className="panel-head"><h2>Session assessment</h2><span>{sessions.length}</span></div>{message&&<div className={alertClass(message)}>{message}</div>}<PerformanceHistory records={records}/>{sessions.map((session)=><PerformanceForm key={session.id} session={session} menu={data.menus.find((menu)=>menu.traineeId===traineeId&&menu.title===session.menuTitle)??data.menus.find((menu)=>menu.traineeId===traineeId)} busy={busy===session.id} currentExperience={data.trainees.find((trainee)=>trainee.id===traineeId)?.experienceLevel??null} onSubmit={(level,exercises)=>submit(session,level,exercises)}/>)}{!sessions.length&&!records.length&&<div className="portal-panel generator-empty">No training session is ready for assessment.</div>}</section>;
}

type ExerciseScoreInput={exerciseId:string;score:number;trainerNote:string};

function PerformanceForm({session,menu,busy,currentExperience,onSubmit}:{session:PortalSession;menu:ExerciseMenu|undefined;busy:boolean;currentExperience:ExperienceLevel|null;onSubmit:(experienceLevel:ExperienceLevel,exercises:ExerciseScoreInput[])=>void}){
  const initial=(menu?.exercises??[]).map((exercise)=>({exerciseId:exercise.exerciseId,score:7,trainerNote:""}));const [rows,setRows]=useState<ExerciseScoreInput[]>(initial);const [experienceLevel,setExperienceLevel]=useState<ExperienceLevel>(currentExperience??"Beginner");

  const update=(index:number,patch:Partial<ExerciseScoreInput>)=>setRows(rows.map((row,itemIndex)=>itemIndex===index?{...row,...patch}:row));
  return <article className="portal-panel performance-card"><div className="review-menu-head"><div><span>{session.traineeName}</span><h3>{session.menuTitle}</h3><small>{new Date(session.startsAt).toLocaleDateString("en-US",{month:"short",day:"numeric"})}</small></div></div><label className="session-experience">EXPERIENCE AFTER THIS SESSION<select value={experienceLevel} onChange={(event)=>setExperienceLevel(event.target.value as ExperienceLevel)}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>{!menu&&<p className="performance-context-note">A saved plan is required before this session can be assessed.</p>}{menu?.exercises.map((exercise,index)=>{const row=rows[index];return <div className="performance-row" key={exercise.exerciseId}><div className="performance-exercise-info"><Image src={exerciseImagePath(exercise.exerciseId)} alt="" width={72} height={72}/><div><strong>{exerciseName(exercise.exerciseId)}</strong><span>{exercise.sets} sets · {exercise.reps.join("/")} reps</span></div></div><label>Score<input aria-label={`${exercise.exerciseId} score`} type="number" min="1" max="10" value={row.score} onChange={(event)=>update(index,{score:Number(event.target.value)})}/></label><label>Note<input aria-label={`${exercise.exerciseId} trainer note`} placeholder="Trainer note" value={row.trainerNote} onChange={(event)=>update(index,{trainerNote:event.target.value})}/></label></div>})}<button className="primary-button" disabled={busy||!menu||rows.some((row)=>row.score<1||row.score>10)} onClick={()=>onSubmit(experienceLevel,rows)}>{busy?"Saving…":"Save assessment"}</button></article>;
}

function PerformanceHistory({records}:{records:PerformanceRecord[]}){
  return <details className="performance-results collapsible-progress"><summary className="panel-head"><h2>Submitted assessments</h2><span>{records.length}</span></summary>{records.map((record)=><article className="card assessment-result" key={record.id}><div className="assessment-result-head"><div><span>{new Date(record.recordedAt).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}</span><strong>Session assessment</strong></div><span className="readonly-pill">READ ONLY</span></div><div className="assessment-summary"><span>Experience after session<strong>{record.experienceLevel}</strong></span><span>Exercises scored<strong>{record.exercises.length}</strong></span><span>Recorded by<strong>Trainer</strong></span></div>{record.exercises.length>0&&<div className="assessment-exercises">{record.exercises.map((exercise,index)=><div key={`${exercise.exerciseId}-${index}`}><Image src={exerciseImagePath(exercise.exerciseId)} alt="" width={72} height={72}/><div><strong>{exerciseName(exercise.exerciseId)}</strong><small>{exercise.prescribedSets} sets · {exercise.prescribedReps.join("/")} reps</small></div><span><b>{exercise.score}</b> / 10</span>{exercise.trainerNote&&<p>{exercise.trainerNote}</p>}</div>)}</div>}</article>)}</details>;
}

function ExerciseScoreSummary({records}:{records:PerformanceRecord[]}){
  const summaries=exerciseScoreSummaries(records);
  if(!summaries.length)return <section className="exercise-score-summary"><div className="panel-head"><h2>Exercise score trend</h2><span>0</span></div><div className="card generator-empty">Trainer scores will appear here after your first assessed session.</div></section>;
  return <section className="exercise-score-summary"><div className="panel-head"><h2>Exercise score trend</h2><span>{summaries.length}</span></div><div className="exercise-score-grid">{summaries.map((summary)=><details className="card exercise-score-card" key={summary.exerciseId}><summary className="exercise-score-head"><Image src={exerciseImagePath(summary.exerciseId)} alt="" width={72} height={72}/><div><span>{summary.count} session{summary.count===1?"":"s"}</span><strong>{exerciseName(summary.exerciseId)}</strong></div><b>{summary.latest}<small>/10</small></b></summary><MiniScoreChart points={summary.scores}/><div className="exercise-score-meta"><span>Average <strong>{summary.average.toFixed(1)}</strong></span><span>{summary.delta>=0?"↑":"↓"} {Math.abs(summary.delta).toFixed(1)}</span></div></details>)}</div></section>;
}

function MiniScoreChart({points}:{points:number[]}){
  const values=points.length>1?points:[points[0]??0,points[0]??0];
  const coords=values.map((score,index)=>({score,x:values.length===1?350:20+index*(660/(values.length-1)),y:25+((10-Math.max(1,Math.min(10,score)))/9)*125}));
  const line=coords.map((point,index)=>`${index===0?"M":"L"} ${point.x} ${point.y}`).join(" ");
  const area=`${line} L ${coords.at(-1)?.x??20} 175 L ${coords[0]?.x??20} 175Z`;
  return <div className="mini-score-plot"><div className="mini-score-lines"><i/><i/><i/><i/></div><svg viewBox="0 0 700 180" role="img" aria-label={`Exercise score trend ${points.join(", ")}`} preserveAspectRatio="none"><path className="mini-score-area" d={area}/><path className="mini-score-line" d={line}/>{coords.map((point,index)=><circle key={`${point.score}-${index}`} cx={point.x} cy={point.y} r="5"/>)}</svg><div className="mini-score-scale"><span>10</span><span>1</span></div></div>;
}

function exerciseScoreSummaries(records:PerformanceRecord[]){
  const grouped=new Map<string,{date:string;score:number}[]>();
  for(const record of records)for(const exercise of record.exercises){const current=grouped.get(exercise.exerciseId)??[];current.push({date:record.recordedAt,score:exercise.score});grouped.set(exercise.exerciseId,current);}
  return [...grouped.entries()].map(([exerciseId,items])=>{const ordered=items.sort((a,b)=>a.date.localeCompare(b.date));const scores=ordered.map((item)=>item.score);const latest=scores.at(-1)??0;const first=scores[0]??latest;return {exerciseId,scores,latest,count:scores.length,average:scores.reduce((sum,score)=>sum+score,0)/scores.length,delta:latest-first};}).sort((a,b)=>b.latest-a.latest||exerciseName(a.exerciseId).localeCompare(exerciseName(b.exerciseId)));
}

function GeneratedMenuCard({menu,isBooked=false,onUseMenu}:{menu:ExerciseMenu;isBooked?:boolean;onUseMenu?:(menu:ExerciseMenu,isBooked:boolean)=>void}){
  return <article className="card generated-menu-card"><div className="generated-menu-head"><div><span>{menu.metadata.source==="manual"?"trainer plan":"ai generated"}</span><h3>{menu.title}</h3><small>{menu.requestedDurationMinutes} min · {menu.metadata.source}</small></div><b>{menu.primaryPurpose}</b></div><div className="generated-exercises">{menu.exercises.map((exercise,index)=>{const catalog=exerciseCatalog.find((item)=>item.id===exercise.exerciseId);return <div key={`${exercise.exerciseId}-${index}`}><Image src={catalog?.imagePath??"/exercises/goblet-squat.png"} alt="" width={72} height={72}/><div><strong>{catalog?.name??exerciseName(exercise.exerciseId)}</strong><small>{exercise.sets} sets · {exercise.reps.join("/")} reps · {formatLoad(exercise)}</small></div></div>;})}</div>{onUseMenu&&<button className={`primary-button use-generated-menu ${isBooked?"booked":""}`} onClick={()=>onUseMenu(menu,isBooked)}>{isBooked?"Go to progress →":"Choose schedule →"}</button>}</article>;
}

function exerciseName(exerciseId:string){return exerciseCatalog.find((exercise)=>exercise.id===exerciseId)?.name??exerciseId.replaceAll("_"," ");}
function exerciseImagePath(exerciseId:string){return exerciseCatalog.find((exercise)=>exercise.id===exerciseId)?.imagePath??"/exercises/goblet-squat.png";}
function formatLoad(exercise:GeneratedExercise){if(exercise.load.method==="kilograms")return `${exercise.load.valueKg} kg`;if(exercise.load.method==="bodyweight")return "Body weight";return `RPE ${exercise.load.targetRpe}`;}
