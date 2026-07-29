"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import type { ActiveCheckIn, AllocationRequest, AvailabilityDay, PortalSession, PortalTrainee, RegistrationReview, TrainerOption } from "@/lib/v2/domain";
import { MonthlySlotCalendar } from "@/components/monthly-slot-calendar";
import { TrainerTraineeExperienceControl, TrainerTraineePerformance, TrainerTraineePlanManagement, TrainerTraineePlanSourceControl } from "@/components/exercise-generator";
import { exerciseCatalog } from "@/lib/v3b/catalog";
import type { ExerciseMenu } from "@/lib/v3b/domain";
import type { ManagerStoreData, PortalStoreData } from "@/lib/store/domain";
import { StoreCatalog, StoreInventoryPanel, PurchaseSuggestions } from "@/components/store";
import { regularSuggestions } from "@/lib/store/suggestions";
import { useChatRoster, ChatFloatingBox, ChatListPage } from "@/components/chat";
import { useNotificationBadge, NotificationBadge, NotificationComposePage } from "@/components/notifications";
import type { ManagerNotificationData } from "@/lib/notifications/domain";

type ManagerData = { role:"manager"; registrations:RegistrationReview[]; allocationRequests:AllocationRequest[]; trainers:TrainerOption[]; summary:{pendingTrainers:number;pendingTrainees:number;unallocatedTrainees:number;newAllocations:number;changeRequests:number} };
type TrainerData = { role:"trainer"; trainer:TrainerOption; sessions:PortalSession[]; trainees:PortalTrainee[]; availability:AvailabilityDay[]; activeCheckIn:ActiveCheckIn|null };
type TrainerPlanData = { role:"trainer"; menus:ExerciseMenu[] };
type StaffData = ManagerData | TrainerData;
type StaffRole = "manager" | "trainer";
type AllocationFilter = "all" | "new" | "change";

const managerNav = [["home","⌂","Overview"],["registrations","◎","Registrations"],["allocations","⇄","Trainer allocation"],["inventory","▣","Inventory"],["chat","✉","Chat"],["notifications","◈","Notifications"]] as const;
const trainerNav = [["home","⌂","Today"],["schedule","◷","Schedule & availability"],["trainees","◉","Trainees"],["store","▣","Store"],["chat","✉","Chat"]] as const;

export function StaffPortal({role}:{role:StaffRole}) {
  const [data,setData] = useState<StaffData|null>(null);
  const [view,setView] = useState("home");
  const [busy,setBusy] = useState<string|null>(null);
  const [toast,setToast] = useState<string|null>(null);
  const [selectedSession,setSelectedSession] = useState<PortalSession|null>(null);
  const [selectedTrainee,setSelectedTrainee] = useState<PortalTrainee|null>(null);
  const [trainerChoices,setTrainerChoices] = useState<Record<string,string>>({});
  const [allocationFilter,setAllocationFilter] = useState<AllocationFilter>("all");
  const [availability,setAvailability] = useState<AvailabilityDay[]>([]);
  const [trainerPlans,setTrainerPlans] = useState<TrainerPlanData|null>(null);
  const [loggingOut,setLoggingOut] = useState(false);
  const [storeData,setStoreData] = useState<ManagerStoreData|PortalStoreData|null>(null);
  const { dashboard: chatDashboard, refresh: refreshChat } = useChatRoster();
  const { dashboard: notificationDashboard, refresh: refreshNotifications } = useNotificationBadge();

  const refresh = useCallback(async () => {
    const response = await fetch("/api/v2/dashboard");
    if(response.status===401||response.status===403){void redirectToActiveSession();return;}
    const next = await response.json();
    if(next.role!==role){void redirectToActiveSession();return;}
    setData(next);
    if (next.role === "trainer") setAvailability(next.availability);
    if (role === "trainer") fetch("/api/v3b/dashboard").then(response=>response.json()).then(setTrainerPlans).catch(()=>undefined);
    fetch("/api/store/dashboard").then(response=>response.ok?response.json():null).then(setStoreData).catch(()=>undefined);
  },[role]);
  useEffect(() => {
    let cancelled=false;
    fetch("/api/v2/dashboard").then(async response=>{if(response.status===401||response.status===403){void redirectToActiveSession();return null;}return response.json();}).then(next=>{if(cancelled||!next)return;if(next.role!==role){void redirectToActiveSession();return;}setData(next);if(next.role==="trainer")setAvailability(next.availability);});
    if(role==="trainer")fetch("/api/v3b/dashboard").then(response=>response.json()).then(next=>{if(!cancelled)setTrainerPlans(next);}).catch(()=>undefined);
    fetch("/api/store/dashboard").then(response=>response.ok?response.json():null).then(next=>{if(!cancelled)setStoreData(next);}).catch(()=>undefined);
    return()=>{cancelled=true;};
  }, [role]);
  useEffect(() => {
    const timer=window.setInterval(()=>void refresh(),5000);
    const onFocus=()=>void refresh();
    const onPageShow=()=>void refresh();
    window.addEventListener("focus",onFocus);
    window.addEventListener("pageshow",onPageShow);
    document.addEventListener("visibilitychange",onFocus);
    return()=>{window.clearInterval(timer);window.removeEventListener("focus",onFocus);window.removeEventListener("pageshow",onPageShow);document.removeEventListener("visibilitychange",onFocus);};
  },[refresh]);
  useEffect(() => { if (!toast) return; const timer=setTimeout(()=>setToast(null),2800); return()=>clearTimeout(timer); }, [toast]);

  const act = async (body:Record<string,unknown>, success:string, endpoint="/api/v2/actions") => {
    setBusy(String(body.id ?? body.action));
    const response = await fetch(endpoint,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
    setBusy(null);
    if (!response.ok) { const payload=await response.json(); setToast(payload.error ?? "Action failed"); return; }
    await refresh(); setToast(success);
  };

  const nav = role === "manager" ? managerNav : trainerNav;
  const trainerIdentity = data?.role==="trainer" ? data.trainer : null;
  const identity = role === "manager" ? {name:"Manager", initials:"MG", label:"Gym manager"} : {name:trainerIdentity?.name??"Trainer", initials:initials(trainerIdentity?.name??"Trainer"), label:"Personal trainer"};
  const logout = async () => {
    setLoggingOut(true);
    window.setTimeout(async()=>{await fetch("/api/auth/logout",{method:"POST"}); window.location.assign("/login");},900);
  };

  return <div className={`staff-shell ${loggingOut?"logging-out":""}`}>
    <aside className="staff-sidebar"><Link className="brand" href="/"><span>F</span><strong>FORM</strong></Link><div className="portal-label">{role.toUpperCase()} PORTAL</div><nav>{nav.map(([id,icon,label])=><button key={id} className={view===id?"active":""} onClick={()=>{setView(id);if(id==="allocations")setAllocationFilter("all");setSelectedTrainee(null);}}><i>{icon}</i><span>{label}</span></button>)}</nav><div className="staff-profile"><span className="avatar">{identity.initials}</span><div><strong>{identity.name}</strong><small>{identity.label}</small></div></div></aside>
    <main className="staff-main"><header className="staff-topbar"><div><span className="mobile-portal">FORM · {role.toUpperCase()}</span></div><div className="top-actions"><span className="session-pill">{role}</span><NotificationBadge dashboard={notificationDashboard} refresh={refreshNotifications}/><button className="outline-button" disabled={loggingOut} onClick={()=>void logout()}>{loggingOut?"Logging out…":"Logout"}</button></div></header>
      {!data ? <div className="portal-loading">Loading portal…</div> : view === "chat" ? <PortalPage eyebrow="MESSAGES" title="Chat" description="Chat with your trainer and the gym manager."><ChatListPage dashboard={chatDashboard} refresh={refreshChat}/></PortalPage> : role === "manager" && data.role === "manager" ? <ManagerViews data={data} view={view} onViewChange={setView} allocationFilter={allocationFilter} setAllocationFilter={setAllocationFilter} busy={busy} choices={trainerChoices} setChoices={setTrainerChoices} act={act} storeData={storeData as ManagerStoreData|null} notificationData={notificationDashboard as ManagerNotificationData|null}/> : data.role === "trainer" ? <TrainerViews data={data} view={view} onViewChange={setView} availability={availability} setAvailability={setAvailability} setSelectedSession={setSelectedSession} selectedTrainee={selectedTrainee} setSelectedTrainee={setSelectedTrainee} act={act} storeData={storeData as PortalStoreData|null} busy={busy}/> : null}
    </main>
    <nav className="staff-mobile-nav" aria-label={`${role} mobile navigation`}>{nav.map(([id,icon,label])=><button key={id} className={view===id?"active":""} onClick={()=>{setView(id);if(id==="allocations")setAllocationFilter("all");setSelectedTrainee(null);}}><span>{icon}</span>{label}</button>)}</nav>
    {selectedSession&&<SessionModal session={selectedSession} menu={trainerPlans?.menus.find((menu)=>menu.traineeId===selectedSession.traineeId&&menu.title===selectedSession.menuTitle)??trainerPlans?.menus.find((menu)=>menu.traineeId===selectedSession.traineeId&&menu.selectedMenuTitle===selectedSession.menuTitle)??null} onClose={()=>setSelectedSession(null)}/>} 
    {toast&&<div className="toast show"><span>✓</span><p><strong>{toast}</strong><small>The portal has been updated.</small></p></div>}
    <ChatFloatingBox dashboard={chatDashboard} refresh={refreshChat}/>
  </div>;
}

function ManagerViews({data,view,onViewChange,allocationFilter,setAllocationFilter,busy,choices,setChoices,act,storeData,notificationData}:{data:ManagerData;view:string;onViewChange:(view:string)=>void;allocationFilter:AllocationFilter;setAllocationFilter:(filter:AllocationFilter)=>void;busy:string|null;choices:Record<string,string>;setChoices:(value:Record<string,string>)=>void;act:(body:Record<string,unknown>,success:string,endpoint?:string)=>void;storeData:ManagerStoreData|null;notificationData:ManagerNotificationData|null}) {
  const pendingRegistrations=data.registrations.filter(item=>item.status==="pending");
  const pendingAllocations=data.allocationRequests.filter(item=>item.status==="pending");
  const openAllocations=(filter:AllocationFilter)=>{setAllocationFilter(filter);onViewChange("allocations");};
  const visibleAllocations=data.allocationRequests.filter(request=>allocationFilter==="all"||request.kind===allocationFilter);
  if(view==="home") return <PortalPage eyebrow="OPERATIONS" title="Manager overview" description="Here’s what needs your attention today."><div className="manager-metrics"><MetricCard value={data.summary.pendingTrainees+data.summary.pendingTrainers} label="Pending registrations" tone="coral" onReview={()=>onViewChange("registrations")}/><MetricCard value={data.summary.unallocatedTrainees} label="Unallocated trainees" tone="amber" onReview={()=>openAllocations("new")}/><MetricCard value={data.summary.newAllocations} label="New trainer requests" tone="blue" onReview={()=>openAllocations("new")}/><MetricCard value={data.summary.changeRequests} label="Change requests" tone="sage" onReview={()=>openAllocations("change")}/></div><div className="portal-columns"><section className="portal-panel"><PanelHead title="Registration queue" count={pendingRegistrations.length}/>{pendingRegistrations.slice(0,3).map(item=><QueueRow key={item.id} title={item.name} subtitle={`${capitalize(item.role)} · ${item.detail}`} meta={relative(item.submittedAt)}/>)}</section><section className="portal-panel"><PanelHead title="Allocation queue" count={pendingAllocations.length}/>{pendingAllocations.slice(0,3).map(item=><QueueRow key={item.id} title={item.traineeName} subtitle={item.kind==="change"?`Change from ${item.currentTrainerName}`:"New trainer request"} meta={relative(item.requestedAt)}/>)}</section></div></PortalPage>;
  if(view==="registrations") return <PortalPage eyebrow="MANAGER" title="Registration management" description="Review new trainer and trainee applications."><div className="portal-panel review-list"><PanelHead title="Pending review" count={pendingRegistrations.length}/>{data.registrations.map(item=><div className={`review-row status-${item.status}`} key={item.id}><div className={`role-avatar ${item.role}`}>{item.name.split(" ").map(x=>x[0]).join("").slice(0,2)}</div><div><span className="role-pill">{item.role}</span><h3>{item.name}</h3><p>{item.phone} · {item.detail}</p></div><time>{relative(item.submittedAt)}</time>{item.status==="pending"?<div className="review-actions"><button className="reject" disabled={busy===item.id} onClick={()=>act({action:"reviewRegistration",id:item.id,decision:"rejected"},`${item.name} rejected`)}>Reject</button><button className="approve" disabled={busy===item.id} onClick={()=>act({action:"reviewRegistration",id:item.id,decision:"approved"},`${item.name} approved`)}>Accept</button></div>:<span className={`decision ${item.status}`}>{item.status}</span>}</div>)}</div></PortalPage>;
  if(view==="allocations") return <PortalPage eyebrow="MANAGER" title="Trainer allocation" description="Assign a trainer to new and change requests."><div className="allocation-filter-bar" aria-label="Allocation request filters">{(["all","new","change"] as const).map(filter=><button type="button" key={filter} className={allocationFilter===filter?"active":""} onClick={()=>setAllocationFilter(filter)}><strong>{filter==="all"?"All":filter==="new"?"New requests":"Change requests"}</strong><span>{filter==="all"?pendingAllocations.length:data.allocationRequests.filter(item=>item.kind===filter&&item.status==="pending").length}</span></button>)}</div><div className="allocation-grid">{visibleAllocations.map(request=><article className={`allocation-card status-${request.status}`} key={request.id}><div className="allocation-top"><span className={`request-kind ${request.kind}`}>{request.kind==="new"?"NEW REQUEST":"CHANGE REQUEST"}</span><time>{relative(request.requestedAt)}</time></div><h3>{request.traineeName}</h3><p>{request.reason}</p>{request.currentTrainerName&&<div className="current-trainer">Current trainer <strong>{request.currentTrainerName}</strong></div>}{request.status==="pending"?<><label>Allocate trainer<select value={choices[request.id]??""} onChange={event=>setChoices({...choices,[request.id]:event.target.value})}><option value="">Select available trainer</option>{data.trainers.filter(t=>t.activeTrainees<t.capacity).map(trainer=><option key={trainer.id} value={trainer.id}>{trainer.name} · {trainer.specialty} ({trainer.activeTrainees}/{trainer.capacity})</option>)}</select></label><div className="review-actions"><button className="reject" onClick={()=>act({action:"reviewAllocation",id:request.id,decision:"rejected",trainerId:null},"Request rejected")}>Reject</button><button className="approve" disabled={!choices[request.id]} onClick={()=>act({action:"reviewAllocation",id:request.id,decision:"approved",trainerId:choices[request.id]},"Trainer allocated")}>Approve & allocate</button></div></>:<span className={`decision ${request.status}`}>{request.status}</span>}</article>)}{!visibleAllocations.length&&<div className="portal-panel empty-allocation-filter"><strong>No requests in this filter.</strong><span>Try All to review every trainer allocation request.</span></div>}</div></PortalPage>;
  if(view==="notifications") return <PortalPage eyebrow="MANAGER" title="Notifications" description="Broadcast a message to trainers, trainees, or everyone."><NotificationComposePage data={notificationData} busy={busy==="send"} onSend={(body,audience)=>act({action:"send",body,audience},"Notification sent","/api/notifications/actions")}/></PortalPage>;
  return <PortalPage eyebrow="MANAGER" title="Inventory & purchase requests" description="Manage product stock and review purchase requests."><StoreInventoryPanel data={storeData} busy={busy} onAdjustStock={(productId,delta)=>act({action:"adjustStock",id:productId,productId,delta},"Stock updated","/api/store/actions")} onReview={(id,decision)=>act({action:"reviewPurchaseRequest",id,decision},decision==="accepted"?"Purchase accepted":"Purchase rejected","/api/store/actions")}/></PortalPage>;
}

function TrainerViews({data,view,onViewChange,availability,setAvailability,setSelectedSession,selectedTrainee,setSelectedTrainee,act,storeData,busy}:{data:TrainerData;view:string;onViewChange:(view:string)=>void;availability:AvailabilityDay[];setAvailability:(days:AvailabilityDay[])=>void;setSelectedSession:(value:PortalSession|null)=>void;selectedTrainee:PortalTrainee|null;setSelectedTrainee:(value:PortalTrainee|null)=>void;act:(body:Record<string,unknown>,success:string,endpoint?:string)=>void;storeData:PortalStoreData|null;busy:string|null}) {
  const todayDate=todayKey();
  const today=data.sessions.filter(item=>item.startsAt.slice(0,10)===todayDate).toSorted((a,b)=>a.startsAt.localeCompare(b.startsAt));
  const toggleHour=(date:string,hour:number)=>{if(data.sessions.some(item=>item.startsAt.slice(0,10)===date&&Number(item.startsAt.slice(11,13))===hour))return;const current=availability.find(item=>item.date===date)?.availableHours??[];const next=current.includes(hour)?current.filter(item=>item!==hour):[...current,hour].sort((a,b)=>a-b);setAvailability(availability.some(item=>item.date===date)?availability.map(item=>item.date===date?{...item,availableHours:next}:item):[...availability,{date,availableHours:next}]);};
  const freeHours=availability.reduce((total,day)=>total+day.availableHours.filter(hour=>!data.sessions.some(session=>session.startsAt.slice(0,10)===day.date&&Number(session.startsAt.slice(11,13))===hour)).length,0);
  if(view==="home") return <PortalPage eyebrow={dateEyebrow(todayDate)} title={`Your day, ${data.trainer.name.split(" ")[0]}.`} description={`${today.length} trainee session${today.length===1?"":"s"} scheduled today.`}><div className="trainer-hero"><div><span>TODAY’S PROGRESS</span><strong>{today.filter(x=>x.status==="completed").length}<small> / {today.length}</small></strong><p>sessions completed</p></div><div className="mini-bars">{today.length?today.map(item=><i key={item.id} className={item.status}/>):<i className="empty"/>}</div></div><section className="portal-panel"><PanelHead title="Today’s trainees" count={today.length}/><div className="today-sessions">{today.length?today.map(session=><button key={session.id} onClick={()=>setSelectedSession(session)}><time>{formatTime(session.startsAt)}</time><span className="trainee-dot">{session.traineeName.split(" ").map(x=>x[0]).join("").slice(0,2)}</span><div><strong>{session.traineeName}</strong><small>{session.menuTitle} · {session.durationMinutes} min</small></div><span className={`session-status ${session.status}`}>{session.status}</span><b>→</b></button>):<div className="today-empty">No trainee sessions scheduled for today.</div>}</div></section><PurchaseSuggestions title="RECOMMENDED FOR YOU" products={regularSuggestions(storeData?.products??[])} onOpenStore={()=>onViewChange("store")}/></PortalPage>;
  if(view==="trainees") return selectedTrainee?<TraineeProgress trainee={selectedTrainee} sessions={data.sessions} active={data.activeCheckIn?.traineeId===selectedTrainee.id} onBack={()=>setSelectedTrainee(null)}/>:<PortalPage eyebrow="YOUR ROSTER" title="Trainee management" description={`${data.trainees.length} active trainees assigned to you.`}><div className="trainee-grid">{data.trainees.map(trainee=>{const inProgress=data.activeCheckIn?.traineeId===trainee.id;return <button className="trainee-card" key={trainee.id} onClick={()=>setSelectedTrainee(trainee)}><div className="trainee-card-head"><span>{trainee.initials}</span><b>{inProgress?"● IN PROGRESS":"View progress →"}</b></div><h3>{trainee.name}</h3><p>{trainee.goals.join(" · ")}</p><div className="compact-progress"><i style={{width:`${trainee.completedSessions/trainee.monthlyTarget*100}%`}}/></div><small>{trainee.completedSessions} of {trainee.monthlyTarget} monthly sessions</small></button>;})}</div></PortalPage>;
  if(view==="schedule") return <PortalPage eyebrow="TRAINER SCHEDULE" title="Schedule & availability" description="Each hour manages availability and booked training in one monthly calendar."><MonthlySlotCalendar sessions={data.sessions} availability={availability} helperText={`${freeHours} open, unbooked hours · click any hour to update it`} action={<button className="primary-button" onClick={()=>act({action:"saveAvailability",days:availability},"Schedule availability saved")}>Save calendar</button>} onSlotClick={(date,hour,session)=>session?setSelectedSession(session):toggleHour(date,hour)}/></PortalPage>;
  if(view==="store") return <PortalPage eyebrow="TRAINER" title="Store" description="Request a purchase and management will approve it."><StoreCatalog data={storeData} busy={busy} onRequest={(productId,quantity)=>act({action:"createPurchaseRequest",id:productId,productId,quantity},"Purchase requested","/api/store/actions")} onCancel={(id)=>act({action:"cancelPurchaseRequest",id},"Purchase request cancelled","/api/store/actions")}/></PortalPage>;
  return null;
}

function PortalPage({eyebrow,title,description,children}:{eyebrow:string;title:string;description:string;children:React.ReactNode}) { return <div className="portal-page"><header className="portal-heading"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><span>{description}</span></header>{children}</div>; }
function MetricCard({value,label,tone,onReview}:{value:number;label:string;tone:string;onReview:()=>void}) { return <button type="button" className={`manager-metric ${tone}`} onClick={onReview}><i/><strong>{value}</strong><span>{label}</span><b>Review queue →</b></button>; }
function PanelHead({title,count}:{title:string;count:number}) { return <div className="panel-head"><h2>{title}</h2><span>{count}</span></div>; }
function QueueRow({title,subtitle,meta}:{title:string;subtitle:string;meta:string}) { return <div className="queue-row"><span>{title.split(" ").map(x=>x[0]).join("").slice(0,2)}</span><div><strong>{title}</strong><small>{subtitle}</small></div><time>{meta}</time></div>; }
function TraineeProgress({trainee,sessions,active,onBack}:{trainee:PortalTrainee;sessions:PortalSession[];active:boolean;onBack:()=>void}) {
  const [section,setSection]=useState<"overview"|"plan"|"performance">("overview");
  const recent=sessions.filter((session)=>session.traineeId===trainee.id&&session.status==="completed").toSorted((a,b)=>b.startsAt.localeCompare(a.startsAt)).slice(0,3);
  return <PortalPage eyebrow="TRAINEE MANAGEMENT" title={trainee.name} description={trainee.goals.join(" · ")}><button className="back-button" onClick={onBack}>← Back to trainees</button><nav className="trainee-detail-tabs" aria-label="Trainee detail sections"><button className={section==="overview"?"active":""} onClick={()=>setSection("overview")}>Overview</button><button className={section==="plan"?"active":""} onClick={()=>setSection("plan")}>Plan</button><button className={section==="performance"?"active":""} onClick={()=>setSection("performance")}>Performance</button></nav>{section==="overview"&&<section className="trainee-detail-section">{active&&<div className="active-workout-banner"><i/><div><strong>Training in progress</strong><span>This trainee is currently checked in.</span></div><b>ACTIVE</b></div>}<div className="stats-grid trainer-progress"><article><span>MONTHLY SESSIONS</span><strong>{trainee.completedSessions}<small>/{trainee.monthlyTarget}</small></strong><small>On track this month</small></article><article><span>CURRENT WEIGHT</span><strong>{trainee.weightKg}<small>kg</small></strong><small>{trainee.trend<0?"↓":"↑"} {Math.abs(trainee.trend)} kg</small></article><article><span>CONSISTENCY</span><strong>{Math.round(trainee.completedSessions/trainee.monthlyTarget*100)}<small>%</small></strong><small>Monthly completion</small></article></div><div className="portal-panel progress-history"><PanelHead title="Recent progress" count={recent.length}/>{recent.length?recent.map(session=><QueueRow key={session.id} title={session.menuTitle} subtitle={`Completed · ${session.durationMinutes} min`} meta={relative(session.startsAt)}/>):<div className="today-empty">No completed sessions recorded yet.</div>}</div></section>}{section==="plan"&&<section className="trainee-detail-section"><TrainerTraineePlanSourceControl traineeId={trainee.id}/><TrainerTraineeExperienceControl traineeId={trainee.id}/><div className="portal-panel"><TrainerTraineePlanManagement traineeId={trainee.id}/></div></section>}{section==="performance"&&<section className="trainee-detail-section"><TrainerTraineePerformance traineeId={trainee.id}/></section>}</PortalPage>;
}
function SessionModal({session,menu,onClose}:{session:PortalSession;menu:ExerciseMenu|null;onClose:()=>void}) { return <><div className="modal-backdrop open" onClick={onClose}/><section className="modal open session-detail"><button className="modal-close" onClick={onClose}>×</button><p className="eyebrow">TRAINING MENU</p><h2>{menu?.title??session.menuTitle}</h2><p>{session.traineeName} · {new Date(session.startsAt).toLocaleString("en-US",{weekday:"long",hour:"numeric",minute:"2-digit"})}</p><div className="session-focus"><span>SESSION FOCUS</span><strong>{session.focus}</strong></div>{menu?<div className="detail-exercises image-detail-exercises">{menu.exercises.map((exercise)=>{const catalog=exerciseCatalog.find((item)=>item.id===exercise.exerciseId);return <div key={exercise.exerciseId}><Image src={catalog?.imagePath??"/exercises/goblet-squat.png"} alt="" width={72} height={72}/><span><strong>{catalog?.name??exercise.exerciseId.replaceAll("_"," ")}</strong><small>{exercise.sets} sets × {exercise.reps.join("/")} reps · {formatLoad(exercise.load)} · {exercise.restSeconds}s rest</small></span></div>;})}</div>:<div className="card generator-empty">No saved exercise plan found for this session.</div>}<button className="primary-button" onClick={onClose}>Close menu</button></section></>; }
function formatTime(value:string){return new Date(value).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"});}
function todayKey(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());}
function dateEyebrow(value:string){return new Date(`${value}T00:00:00+07:00`).toLocaleDateString("en-US",{timeZone:"Asia/Jakarta",weekday:"long",month:"short",day:"numeric"}).toUpperCase();}
function formatLoad(load:{method:"kilograms"|"rpe"|"bodyweight";valueKg:number|null;targetRpe:number|null}){if(load.method==="kilograms")return `${load.valueKg} kg`;if(load.method==="bodyweight")return "Body weight";return `RPE ${load.targetRpe}`;}
function initials(name:string){return name.split(" ").map((part)=>part[0]).join("").slice(0,2).toUpperCase();}
async function redirectToActiveSession(){const response=await fetch("/api/auth/session").catch(()=>null);if(!response?.ok){window.location.assign("/login");return;}const payload=await response.json() as {session?:{role:"manager"|"trainer"|"trainee"}};window.location.assign(payload.session?.role==="manager"?"/manager":payload.session?.role==="trainer"?"/trainer":"/");}
function relative(value:string){const date=new Date(value);const today=new Date(`${todayKey()}T00:00:00+07:00`);const target=new Date(`${value.slice(0,10)}T00:00:00+07:00`);const days=Math.round((today.getTime()-target.getTime())/86400000);if(days===0)return "Today";if(days===1)return "Yesterday";if(days>1&&days<7)return `${days} days ago`;return date.toLocaleDateString("en-US",{month:"short",day:"numeric"});}
function capitalize(value:string){return value[0].toUpperCase()+value.slice(1);}
