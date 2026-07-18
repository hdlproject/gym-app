"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ActiveCheckIn, AllocationRequest, AvailabilityDay, PortalSession, PortalTrainee, RegistrationReview, TrainerOption } from "@/lib/v2/domain";
import { MonthlySlotCalendar } from "@/components/monthly-slot-calendar";
import { TrainerTraineeExperienceControl, TrainerTraineePerformance, TrainerTraineePlanManagement, TrainerTraineePlanSourceControl } from "@/components/exercise-generator";

type ManagerData = { role:"manager"; registrations:RegistrationReview[]; allocationRequests:AllocationRequest[]; trainers:TrainerOption[]; summary:{pendingTrainers:number;pendingTrainees:number;unallocatedTrainees:number;newAllocations:number;changeRequests:number} };
type TrainerData = { role:"trainer"; trainer:TrainerOption; sessions:PortalSession[]; trainees:PortalTrainee[]; availability:AvailabilityDay[]; activeCheckIn:ActiveCheckIn|null };
type StaffData = ManagerData | TrainerData;
type StaffRole = "manager" | "trainer";

const managerNav = [["home","⌂","Overview"],["registrations","◎","Registrations"],["allocations","⇄","Trainer allocation"]] as const;
const trainerNav = [["home","⌂","Today"],["schedule","◷","Schedule & availability"],["trainees","◉","Trainees"]] as const;

export function StaffPortal({role}:{role:StaffRole}) {
  const [data,setData] = useState<StaffData|null>(null);
  const [view,setView] = useState("home");
  const [busy,setBusy] = useState<string|null>(null);
  const [toast,setToast] = useState<string|null>(null);
  const [selectedSession,setSelectedSession] = useState<PortalSession|null>(null);
  const [selectedTrainee,setSelectedTrainee] = useState<PortalTrainee|null>(null);
  const [trainerChoices,setTrainerChoices] = useState<Record<string,string>>({});
  const [availability,setAvailability] = useState<AvailabilityDay[]>([]);

  const refresh = async () => {
    const response = await fetch(`/api/v2/dashboard?role=${role}`);
    const next = await response.json(); setData(next);
    if (next.role === "trainer") setAvailability(next.availability);
  };
  useEffect(() => {
    let cancelled=false;
    fetch(`/api/v2/dashboard?role=${role}`).then(response=>response.json()).then(next=>{if(cancelled)return;setData(next);if(next.role==="trainer")setAvailability(next.availability);});
    return()=>{cancelled=true;};
  }, [role]);
  useEffect(() => { if (!toast) return; const timer=setTimeout(()=>setToast(null),2800); return()=>clearTimeout(timer); }, [toast]);

  const act = async (body:Record<string,unknown>, success:string) => {
    setBusy(String(body.id ?? body.action));
    const response = await fetch("/api/v2/actions",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
    setBusy(null);
    if (!response.ok) { const payload=await response.json(); setToast(payload.error ?? "Action failed"); return; }
    await refresh(); setToast(success);
  };

  const nav = role === "manager" ? managerNav : trainerNav;
  const identity = role === "manager" ? {name:"Hendra Admin", initials:"HA", label:"Gym manager"} : {name:"Maya Kusuma", initials:"MK", label:"Personal trainer"};

  return <div className="staff-shell">
    <aside className="staff-sidebar"><Link className="brand" href="/"><span>F</span><strong>FORM</strong></Link><div className="portal-label">{role.toUpperCase()} PORTAL</div><nav>{nav.map(([id,icon,label])=><button key={id} className={view===id?"active":""} onClick={()=>{setView(id);setSelectedTrainee(null);}}><i>{icon}</i><span>{label}</span></button>)}</nav><div className="staff-profile"><span className="avatar">{identity.initials}</span><div><strong>{identity.name}</strong><small>{identity.label}</small></div></div></aside>
    <main className="staff-main"><header className="staff-topbar"><div><span className="mobile-portal">FORM · {role.toUpperCase()}</span></div><div className="role-switch"><Link href="/">Trainee</Link><Link className={role==="trainer"?"active":""} href="/trainer">Trainer</Link><Link className={role==="manager"?"active":""} href="/manager">Manager</Link></div></header>
      {!data ? <div className="portal-loading">Loading portal…</div> : role === "manager" && data.role === "manager" ? <ManagerViews data={data} view={view} busy={busy} choices={trainerChoices} setChoices={setTrainerChoices} act={act}/> : data.role === "trainer" ? <TrainerViews data={data} view={view} availability={availability} setAvailability={setAvailability} setSelectedSession={setSelectedSession} selectedTrainee={selectedTrainee} setSelectedTrainee={setSelectedTrainee} act={act}/> : null}
    </main>
    {selectedSession&&<SessionModal session={selectedSession} onClose={()=>setSelectedSession(null)}/>} 
    {toast&&<div className="toast show"><span>✓</span><p><strong>{toast}</strong><small>The portal has been updated.</small></p></div>}
  </div>;
}

function ManagerViews({data,view,busy,choices,setChoices,act}:{data:ManagerData;view:string;busy:string|null;choices:Record<string,string>;setChoices:(value:Record<string,string>)=>void;act:(body:Record<string,unknown>,success:string)=>void}) {
  const pendingRegistrations=data.registrations.filter(item=>item.status==="pending");
  const pendingAllocations=data.allocationRequests.filter(item=>item.status==="pending");
  if(view==="home") return <PortalPage eyebrow="OPERATIONS" title="Good morning, Hendra." description="Here’s what needs your attention today."><div className="manager-metrics"><MetricCard value={data.summary.pendingTrainees+data.summary.pendingTrainers} label="Pending registrations" tone="coral"/><MetricCard value={data.summary.unallocatedTrainees} label="Unallocated trainees" tone="amber"/><MetricCard value={data.summary.newAllocations} label="New trainer requests" tone="blue"/><MetricCard value={data.summary.changeRequests} label="Change requests" tone="sage"/></div><div className="portal-columns"><section className="portal-panel"><PanelHead title="Registration queue" count={pendingRegistrations.length}/>{pendingRegistrations.slice(0,3).map(item=><QueueRow key={item.id} title={item.name} subtitle={`${capitalize(item.role)} · ${item.detail}`} meta={relative(item.submittedAt)}/>)}</section><section className="portal-panel"><PanelHead title="Allocation queue" count={pendingAllocations.length}/>{pendingAllocations.slice(0,3).map(item=><QueueRow key={item.id} title={item.traineeName} subtitle={item.kind==="change"?`Change from ${item.currentTrainerName}`:"New trainer request"} meta={relative(item.requestedAt)}/>)}</section></div></PortalPage>;
  if(view==="registrations") return <PortalPage eyebrow="MANAGER" title="Registration management" description="Review new trainer and trainee applications."><div className="portal-panel review-list"><PanelHead title="Pending review" count={pendingRegistrations.length}/>{data.registrations.map(item=><div className={`review-row status-${item.status}`} key={item.id}><div className={`role-avatar ${item.role}`}>{item.name.split(" ").map(x=>x[0]).join("").slice(0,2)}</div><div><span className="role-pill">{item.role}</span><h3>{item.name}</h3><p>{item.phone} · {item.detail}</p></div><time>{relative(item.submittedAt)}</time>{item.status==="pending"?<div className="review-actions"><button disabled={busy===item.id} onClick={()=>act({action:"reviewRegistration",id:item.id,decision:"rejected"},`${item.name} rejected`)}>Reject</button><button className="approve" disabled={busy===item.id} onClick={()=>act({action:"reviewRegistration",id:item.id,decision:"approved"},`${item.name} approved`)}>Accept</button></div>:<span className={`decision ${item.status}`}>{item.status}</span>}</div>)}</div></PortalPage>;
  return <PortalPage eyebrow="MANAGER" title="Trainer allocation" description="Assign a trainer to new and change requests."><div className="allocation-grid">{data.allocationRequests.map(request=><article className={`allocation-card status-${request.status}`} key={request.id}><div className="allocation-top"><span className={`request-kind ${request.kind}`}>{request.kind==="new"?"NEW REQUEST":"CHANGE REQUEST"}</span><time>{relative(request.requestedAt)}</time></div><h3>{request.traineeName}</h3><p>{request.reason}</p>{request.currentTrainerName&&<div className="current-trainer">Current trainer <strong>{request.currentTrainerName}</strong></div>}{request.status==="pending"?<><label>Allocate trainer<select value={choices[request.id]??""} onChange={event=>setChoices({...choices,[request.id]:event.target.value})}><option value="">Select available trainer</option>{data.trainers.filter(t=>t.activeTrainees<t.capacity).map(trainer=><option key={trainer.id} value={trainer.id}>{trainer.name} · {trainer.specialty} ({trainer.activeTrainees}/{trainer.capacity})</option>)}</select></label><div className="review-actions"><button onClick={()=>act({action:"reviewAllocation",id:request.id,decision:"rejected",trainerId:null},"Request rejected")}>Reject</button><button className="approve" disabled={!choices[request.id]} onClick={()=>act({action:"reviewAllocation",id:request.id,decision:"approved",trainerId:choices[request.id]},"Trainer allocated")}>Approve & allocate</button></div></>:<span className={`decision ${request.status}`}>{request.status}</span>}</article>)}</div></PortalPage>;
}

function TrainerViews({data,view,availability,setAvailability,setSelectedSession,selectedTrainee,setSelectedTrainee,act}:{data:TrainerData;view:string;availability:AvailabilityDay[];setAvailability:(days:AvailabilityDay[])=>void;setSelectedSession:(value:PortalSession|null)=>void;selectedTrainee:PortalTrainee|null;setSelectedTrainee:(value:PortalTrainee|null)=>void;act:(body:Record<string,unknown>,success:string)=>void}) {
  const today=data.sessions.filter(item=>item.startsAt.startsWith("2026-07-16"));
  const toggleHour=(date:string,hour:number)=>{if(data.sessions.some(item=>item.startsAt.slice(0,10)===date&&Number(item.startsAt.slice(11,13))===hour))return;const current=availability.find(item=>item.date===date)?.availableHours??[];const next=current.includes(hour)?current.filter(item=>item!==hour):[...current,hour].sort((a,b)=>a-b);setAvailability(availability.some(item=>item.date===date)?availability.map(item=>item.date===date?{...item,availableHours:next}:item):[...availability,{date,availableHours:next}]);};
  const freeHours=availability.reduce((total,day)=>total+day.availableHours.filter(hour=>!data.sessions.some(session=>session.startsAt.slice(0,10)===day.date&&Number(session.startsAt.slice(11,13))===hour)).length,0);
  if(view==="home") return <PortalPage eyebrow="THURSDAY, JUL 16" title="Your day, Maya." description={`${today.length} trainee sessions scheduled today.`}><div className="trainer-hero"><div><span>TODAY’S PROGRESS</span><strong>{today.filter(x=>x.status==="completed").length}<small> / {today.length}</small></strong><p>sessions completed</p></div><div className="mini-bars">{today.map(item=><i key={item.id} className={item.status}/>)}</div></div><section className="portal-panel"><PanelHead title="Today’s trainees" count={today.length}/><div className="today-sessions">{today.map(session=><button key={session.id} onClick={()=>setSelectedSession(session)}><time>{formatTime(session.startsAt)}</time><span className="trainee-dot">{session.traineeName.split(" ").map(x=>x[0]).join("").slice(0,2)}</span><div><strong>{session.traineeName}</strong><small>{session.menuTitle} · {session.durationMinutes} min</small></div><span className={`session-status ${session.status}`}>{session.status}</span><b>→</b></button>)}</div></section></PortalPage>;
  if(view==="trainees") return selectedTrainee?<TraineeProgress trainee={selectedTrainee} active={data.activeCheckIn?.traineeId===selectedTrainee.id} onBack={()=>setSelectedTrainee(null)}/>:<PortalPage eyebrow="YOUR ROSTER" title="Trainee management" description={`${data.trainees.length} active trainees assigned to you.`}><div className="trainee-grid">{data.trainees.map(trainee=>{const inProgress=data.activeCheckIn?.traineeId===trainee.id;return <button className="trainee-card" key={trainee.id} onClick={()=>setSelectedTrainee(trainee)}><div className="trainee-card-head"><span>{trainee.initials}</span><b>{inProgress?"● IN PROGRESS":"View progress →"}</b></div><h3>{trainee.name}</h3><p>{trainee.goals.join(" · ")}</p><div className="compact-progress"><i style={{width:`${trainee.completedSessions/trainee.monthlyTarget*100}%`}}/></div><small>{trainee.completedSessions} of {trainee.monthlyTarget} monthly sessions</small></button>;})}</div></PortalPage>;
  if(view==="schedule") return <PortalPage eyebrow="TRAINER SCHEDULE" title="Schedule & availability" description="Each hour manages availability and booked training in one monthly calendar."><MonthlySlotCalendar sessions={data.sessions} availability={availability} helperText={`${freeHours} open, unbooked hours · click any hour to update it`} action={<button className="primary-button" onClick={()=>act({action:"saveAvailability",days:availability},"Schedule availability saved")}>Save calendar</button>} onSlotClick={(date,hour,session)=>session?setSelectedSession(session):toggleHour(date,hour)}/></PortalPage>;
  return null;
}

function PortalPage({eyebrow,title,description,children}:{eyebrow:string;title:string;description:string;children:React.ReactNode}) { return <div className="portal-page"><header className="portal-heading"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><span>{description}</span></header>{children}</div>; }
function MetricCard({value,label,tone}:{value:number;label:string;tone:string}) { return <article className={`manager-metric ${tone}`}><i/><strong>{value}</strong><span>{label}</span><b>Review queue →</b></article>; }
function PanelHead({title,count}:{title:string;count:number}) { return <div className="panel-head"><h2>{title}</h2><span>{count}</span></div>; }
function QueueRow({title,subtitle,meta}:{title:string;subtitle:string;meta:string}) { return <div className="queue-row"><span>{title.split(" ").map(x=>x[0]).join("").slice(0,2)}</span><div><strong>{title}</strong><small>{subtitle}</small></div><time>{meta}</time></div>; }
function TraineeProgress({trainee,active,onBack}:{trainee:PortalTrainee;active:boolean;onBack:()=>void}) {
  const [section,setSection]=useState<"overview"|"plan"|"performance">("overview");
  return <PortalPage eyebrow="TRAINEE MANAGEMENT" title={trainee.name} description={trainee.goals.join(" · ")}><button className="back-button" onClick={onBack}>← Back to trainees</button><nav className="trainee-detail-tabs" aria-label="Trainee detail sections"><button className={section==="overview"?"active":""} onClick={()=>setSection("overview")}>Overview</button><button className={section==="plan"?"active":""} onClick={()=>setSection("plan")}>Plan</button><button className={section==="performance"?"active":""} onClick={()=>setSection("performance")}>Performance</button></nav>{section==="overview"&&<section className="trainee-detail-section">{active&&<div className="active-workout-banner"><i/><div><strong>Training in progress</strong><span>This trainee is currently checked in.</span></div><b>ACTIVE</b></div>}<div className="stats-grid trainer-progress"><article><span>MONTHLY SESSIONS</span><strong>{trainee.completedSessions}<small>/{trainee.monthlyTarget}</small></strong><small>On track this month</small></article><article><span>CURRENT WEIGHT</span><strong>{trainee.weightKg}<small>kg</small></strong><small>{trainee.trend<0?"↓":"↑"} {Math.abs(trainee.trend)} kg</small></article><article><span>CONSISTENCY</span><strong>{Math.round(trainee.completedSessions/trainee.monthlyTarget*100)}<small>%</small></strong><small>Monthly completion</small></article></div><div className="portal-panel progress-history"><PanelHead title="Recent progress" count={3}/>{[["Jul 15","Full Body Foundation","Completed · 48 min"],["Jul 12","Upper Body Strength","Completed · 42 min"],["Jul 9","Mobility & Stability","Completed · 35 min"]].map(item=><QueueRow key={item[0]} title={item[1]} subtitle={item[2]} meta={item[0]}/>)}</div></section>}{section==="plan"&&<section className="trainee-detail-section"><TrainerTraineePlanSourceControl traineeId={trainee.id}/><TrainerTraineeExperienceControl traineeId={trainee.id}/><div className="portal-panel"><TrainerTraineePlanManagement traineeId={trainee.id}/></div></section>}{section==="performance"&&<section className="trainee-detail-section"><TrainerTraineePerformance traineeId={trainee.id}/></section>}</PortalPage>;
}
function SessionModal({session,onClose}:{session:PortalSession;onClose:()=>void}) { return <><div className="modal-backdrop open" onClick={onClose}/><section className="modal open session-detail"><button className="modal-close" onClick={onClose}>×</button><p className="eyebrow">TRAINING MENU</p><h2>{session.menuTitle}</h2><p>{session.traineeName} · {new Date(session.startsAt).toLocaleString("en-US",{weekday:"long",hour:"numeric",minute:"2-digit"})}</p><div className="session-focus"><span>SESSION FOCUS</span><strong>{session.focus}</strong></div><div className="detail-exercises"><div><b>01</b><span><strong>Barbell Squat</strong><small>3 sets × 8 reps · 90s rest</small></span></div><div><b>02</b><span><strong>Lat Pulldown</strong><small>3 sets × 10 reps · 75s rest</small></span></div><div><b>03</b><span><strong>Incline Walk</strong><small>12 minutes · 6% incline</small></span></div></div><button className="primary-button" onClick={onClose}>Close menu</button></section></>; }
function formatTime(value:string){return new Date(value).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"});}
function relative(value:string){const day=new Date(value).getDate();return day===16?"Today":day===15?"Yesterday":`Jul ${day}`;}
function capitalize(value:string){return value[0].toUpperCase()+value.slice(1);}
