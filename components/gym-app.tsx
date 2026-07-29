"use client";

import Image from "next/image";
import { FormEvent, useEffect, useState } from "react";
import type { BillingCycle, DashboardData, Goal, MembershipPlan } from "@/lib/domain";
import type { ActiveCheckIn, AllocationRequest, AvailabilityDay, CheckInRecord, PortalSession, PortalTrainee } from "@/lib/v2/domain";
import { dashboardSeed } from "@/lib/data/seed";
import { getTrainingGoal, TRAINING_GOALS } from "@/lib/training/catalog";
import { MonthlySlotCalendar } from "@/components/monthly-slot-calendar";
import { TraineeAssignedPlan, TraineePerformanceResults } from "@/components/exercise-generator";
import type { ExerciseMenu, GeneratedExercise, PlanSource } from "@/lib/v3b/domain";
import { exerciseCatalog } from "@/lib/v3b/catalog";
import type { PortalStoreData } from "@/lib/store/domain";
import { StoreCatalog, PurchaseSuggestions, WorkoutGearTip } from "@/components/store";
import { regularSuggestions, specificSuggestions } from "@/lib/store/suggestions";
import { useChatRoster, ChatFloatingBox, ChatListPage } from "@/components/chat";
import { useNotificationBadge, NotificationBadge } from "@/components/notifications";

type View = "home" | "plan" | "schedule" | "progress" | "store" | "chat";
type Modal = "onboarding" | "membership" | "trainer" | "checkin" | "trainerRequest" | null;
type TraineeOperations = { trainee:PortalTrainee; sessions:PortalSession[]; activeCheckIn:ActiveCheckIn|null; checkInHistory:CheckInRecord[]; pendingRequest:AllocationRequest|null; trainerAvailability:AvailabilityDay[]; trainerSessions:PortalSession[] };
type TraineePlanSnapshot = { menus:ExerciseMenu[]; planSource:PlanSource };
type TrainingDetail = { title:string; status:"completed"|"scheduled"|"planned"; dateLabel:string; durationMinutes:number; focus:string; trainerName:string };
type BookingInitial = { date?:string; hour?:number; menuTitle?:string };
type MembershipSelection = { plan:MembershipPlan; billing?:BillingCycle };

const navItems: { id: View; icon: string; label: string }[] = [
  { id: "home", icon: "⌂", label: "Home" }, { id: "plan", icon: "◫", label: "My plan" },
  { id: "schedule", icon: "◷", label: "Schedule" }, { id: "progress", icon: "↗", label: "Progress" },
  { id: "store", icon: "▣", label: "Store" }, { id: "chat", icon: "💬", label: "Chat" },
];

export function GymApp() {
  const [dashboard, setDashboard] = useState<DashboardData>(dashboardSeed);
  const [view, setView] = useState<View>("home");
  const [modal, setModal] = useState<Modal>(null);
  const [step, setStep] = useState(0);
  const [goals, setGoals] = useState<Goal[]>(dashboardSeed.member.goals);
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [workoutOpen, setWorkoutOpen] = useState(false);
  const [toast, setToast] = useState<{ title: string; message: string } | null>(null);
  const [billing, setBilling] = useState<BillingCycle>("monthly");
  const [plan, setPlan] = useState<MembershipPlan>("Unlimited");
  const [membership, setMembership] = useState<MembershipSelection|null>(null);
  const [changingMembership, setChangingMembership] = useState(false);
  const [busy, setBusy] = useState(false);
  const [traineeOperations,setTraineeOperations] = useState<TraineeOperations|null>(null);
  const [selectedTrainingDetail,setSelectedTrainingDetail] = useState<TrainingDetail|null>(null);
  const [bookingInitialSlot,setBookingInitialSlot] = useState<BookingInitial|null>(null);
  const [generatedWorkout,setGeneratedWorkout] = useState<ExerciseMenu|null>(null);
  const [traineePlanSnapshot,setTraineePlanSnapshot] = useState<TraineePlanSnapshot|null>(null);
  const [loggingOut,setLoggingOut] = useState(false);
  const [storeData,setStoreData] = useState<PortalStoreData|null>(null);
  const [storeBusy,setStoreBusy] = useState<string|null>(null);
  const { dashboard: chatDashboard, refresh: refreshChat } = useChatRoster();
  const { dashboard: notificationDashboard, refresh: refreshNotifications } = useNotificationBadge();

  useEffect(() => {
    fetch("/api/dashboard").then((r) => r.ok ? r.json() : Promise.reject()).then(setDashboard).catch(() => undefined);
    fetch("/api/v2/dashboard").then(async (r)=>r.status===401||r.status===403?redirectToActiveSession():r.json()).then((next)=>{if(next?.role&&next.role!=="trainee"){void redirectToActiveSession();return;}setTraineeOperations(next);}).catch(()=>undefined);
    fetch("/api/v3b/dashboard").then((r)=>r.json()).then(setTraineePlanSnapshot).catch(()=>undefined);
    fetch("/api/memberships").then((r)=>r.ok?r.json():null).then((next:MembershipSelection|null)=>{if(!next)return;setMembership(next);setPlan(next.plan);if(next.billing)setBilling(next.billing);}).catch(()=>undefined);
    fetch("/api/store/dashboard").then((r)=>r.ok?r.json():null).then(setStoreData).catch(()=>undefined);
  }, []);

  useEffect(()=>{
    const refresh=()=>{fetch("/api/v2/dashboard").then(async (response)=>response.status===401||response.status===403?redirectToActiveSession():response.json()).then((next)=>{if(next?.role&&next.role!=="trainee"){void redirectToActiveSession();return;}setTraineeOperations(next);}).catch(()=>undefined);fetch("/api/v3b/dashboard").then((response)=>response.json()).then(setTraineePlanSnapshot).catch(()=>undefined);fetch("/api/store/dashboard").then((response)=>response.ok?response.json():null).then(setStoreData).catch(()=>undefined);};
    const timer=window.setInterval(refresh,5000);
    window.addEventListener("pageshow",refresh);
    return()=>{window.clearInterval(timer);window.removeEventListener("pageshow",refresh);};
  },[]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const firstName = dashboard.member.name.split(" ")[0];
  const activeGoal = getTrainingGoal(dashboard.member.goals[0]);
  const currentMonthKey = todayKey().slice(0,7);
  const traineeSessions = traineeOperations?.sessions??[];
  const completedThisMonth = traineeSessions.filter((session)=>session.status==="completed"&&session.startsAt.slice(0,7)===currentMonthKey);
  const completedLast30Days = traineeSessions.filter((session)=>session.status==="completed"&&daysBetween(session.startsAt)<=30);
  const monthlyTarget = traineeOperations?.trainee.monthlyTarget??dashboard.member.targetSessionsPerWeek*4;
  const monthlyCompletedCount = completedThisMonth.length;
  const trainingMinutesThisMonth = completedThisMonth.reduce((total,session)=>total+session.durationMinutes,0);
  const trainingMinutesLast30Days = completedLast30Days.reduce((total,session)=>total+session.durationMinutes,0);
  const consistencyPercent = monthlyTarget?Math.round(monthlyCompletedCount/monthlyTarget*100):0;
  const scheduledSessions = traineeOperations?.sessions.filter((session)=>session.status==="scheduled")??[];
  const upcomingBookedSessions = scheduledSessions.toSorted((a,b)=>a.startsAt.localeCompare(b.startsAt));
  const nextBookedSession = upcomingBookedSessions[0]??null;
  const activeSession = traineeOperations?.activeCheckIn?.sessionId ? traineeOperations.sessions.find((session)=>session.id===traineeOperations.activeCheckIn?.sessionId)??null : null;
  const workoutMenuTitle = activeSession?.menuTitle??generatedWorkout?.title??nextBookedSession?.menuTitle??null;
  const assignedPlanSource = traineePlanSnapshot?.planSource==="ai" ? "cloud" : "manual";
  const assignedPlanMenus = (traineePlanSnapshot?.menus.filter((menu)=>menu.metadata.source===assignedPlanSource)??[]);
  const visiblePlanMenus = assignedPlanMenus.length ? assignedPlanMenus : traineePlanSnapshot?.menus??[];
  const bookingPlanMenus = generatedWorkout&&!visiblePlanMenus.some((menu)=>menu.id===generatedWorkout.id) ? [generatedWorkout,...visiblePlanMenus] : visiblePlanMenus;
  const matchedWorkout = workoutMenuTitle ? bookingPlanMenus.find((menu)=>menu.title===workoutMenuTitle||menu.selectedMenuTitle===workoutMenuTitle)??traineePlanSnapshot?.menus.find((menu)=>menu.title===workoutMenuTitle||menu.selectedMenuTitle===workoutMenuTitle)??null : null;
  const assignedWorkout = generatedWorkout?.title===workoutMenuTitle ? generatedWorkout : matchedWorkout??(activeSession?visiblePlanMenus[0]??null:null);
  const workoutTitle = assignedWorkout?.title??workoutMenuTitle??dashboard.workout.title;
  const workoutExercises = assignedWorkout ? assignedWorkout.exercises.map(toWorkoutExercise) : dashboard.workout.exercises.map((item)=>({...item,load:"As prescribed"}));
  const exercise = workoutExercises[exerciseIndex]??workoutExercises[0];
  const bookedMenuTitles = scheduledSessions.map((session)=>session.menuTitle);
  const otherTraineeSessions = traineeOperations?.trainerSessions.filter((session)=>session.traineeId!==traineeOperations.trainee.id)??[];
  const traineeCalendarAvailability = (traineeOperations?.trainerAvailability??[]).map((day)=>({ ...day, availableHours:day.availableHours.filter((hour)=>!otherTraineeSessions.some((session)=>session.startsAt.slice(0,10)===day.date&&Number(session.startsAt.slice(11,13))===hour)) }));
  const scheduleMonthLabel = new Date(`${(traineeCalendarAvailability[0]?.date??todayKey()).slice(0,7)}-01T00:00:00`).toLocaleDateString("en-US",{month:"long",year:"numeric"}).toUpperCase();
  const notify = (title: string, message: string) => setToast({ title, message });
  const navigate = (next: View) => { setView(next); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const logout = async () => {
    setLoggingOut(true);
    window.setTimeout(async()=>{await fetch("/api/auth/logout",{method:"POST"}); window.location.assign("/login");},900);
  };
  const startWorkout = (reset=false) => { const savedIndex=reset?0:traineeOperations?.activeCheckIn?.exerciseIndex??0;setExerciseIndex(Math.min(Math.max(savedIndex,0),Math.max(workoutExercises.length-1,0)));setWorkoutOpen(true); };
  const saveWorkoutProgress = (nextIndex:number) => { void fetch("/api/v2/actions",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"saveWorkoutProgress",exerciseIndex:nextIndex})}).then(()=>refreshTraineeOperations()).catch(()=>undefined); };
  const clearWorkoutProgress = () => undefined;
  const refreshTraineeOperations = () => fetch("/api/v2/dashboard").then(r=>r.json()).then(setTraineeOperations);
  const traineeAction = async (body:Record<string,unknown>,success:string,afterSuccess?:()=>void) => { setBusy(true); const response=await fetch("/api/v2/actions",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}); setBusy(false); if(response.ok){await refreshTraineeOperations();setModal(null);setBookingInitialSlot(null);notify(success,"Your trainee record has been updated.");afterSuccess?.();}else notify("Couldn’t complete action","Please review the details and try again."); };
  const requestPurchase = async (productId:string,quantity:number) => { setStoreBusy(productId); const response=await fetch("/api/store/actions",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"createPurchaseRequest",productId,quantity})}); setStoreBusy(null); if(response.ok){await fetch("/api/store/dashboard").then((r)=>r.json()).then(setStoreData);notify("Purchase requested","Your request was sent for approval.");}else notify("Couldn’t request purchase","Please try again."); };
  const cancelPurchase = async (id:string) => { setStoreBusy(id); const response=await fetch("/api/store/actions",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"cancelPurchaseRequest",id})}); setStoreBusy(null); if(response.ok){await fetch("/api/store/dashboard").then((r)=>r.json()).then(setStoreData);notify("Request cancelled","Your purchase request was cancelled.");}else notify("Couldn’t cancel request","Please try again."); };
  const regularStorePicks = regularSuggestions(storeData?.products??[]);
  const specificStorePicks = specificSuggestions(storeData?.products??[],workoutExercises.map((item)=>item.id));

  async function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    const values = new FormData(event.currentTarget);
    const body = { name: String(values.get("name")), phone: String(values.get("phone")), age: Number(values.get("age")), weightKg: Number(values.get("weightKg")), heightCm: Number(values.get("heightCm")), experience: String(values.get("experience")), goals, targetSessionsPerWeek:Number(values.get("targetSessionsPerWeek")), sessionDurationMinutes:Number(values.get("sessionDurationMinutes")) };
    const response = await fetch("/api/profile", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    setBusy(false);
    if (!response.ok) { notify("Couldn’t save profile", "Please check the information and try again."); return; }
    await response.json();
    const personalized = await fetch("/api/dashboard").then((result) => result.json());
    setDashboard(personalized);
    setModal(null);
    notify("Your plan is ready", `Your ${goals.join(" + ").toLowerCase()} schedule is now personalized.`);
  }

  async function submitMembership() {
    setBusy(true);
    const membership = plan === "Pay per visit" ? { plan } : { plan, billing };
    const response = await fetch("/api/memberships", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(membership) });
    setBusy(false);
    if(response.ok){
      setMembership(membership);
      setChangingMembership(false);
      setModal(null);
    }
    notify(response.ok ? "Membership updated" : "Something went wrong", response.ok ? `${plan}${plan === "Pay per visit" ? "" : ` (${billing})`} is now active.` : "Please try again.");
  }

  const submitTrainerSlot = (date:string,hour:number,menuTitle:string) => traineeAction({action:"bookTrainerSlot",trainerId:traineeOperations?.trainee.trainerId??"trainer_maya",date,hour,menuTitle},"Trainer session booked",()=>{if(generatedWorkout?.title===menuTitle)navigate("progress");});

  return <div className={`app-shell ${loggingOut?"logging-out":""}`}>
    <aside className="sidebar" aria-label="Primary navigation">
      <button className="brand" onClick={() => navigate("home")} aria-label="Form home"><span>F</span><strong>FORM</strong></button>
      <nav className="side-nav">{navItems.map((item) => <button key={item.id} className={`nav-item ${view === item.id ? "active" : ""}`} onClick={() => navigate(item.id)}><span className="icon">{item.icon}</span><span>{item.label}</span></button>)}</nav>
      <div className="side-bottom"><button className="nav-item" onClick={() => notify("Form support", "Email hello@form.fit — we usually reply in a few hours.")}><span className="icon">?</span><span>Help</span></button><button className="profile-chip" onClick={() => { setStep(0); setModal("onboarding"); }}><span className="avatar">{initials(dashboard.member.name)}</span><span><strong>{dashboard.member.name}</strong><small>Member</small></span><span>•••</span></button></div>
    </aside>

    <main>
      <header className="topbar"><button className="mobile-brand brand" onClick={() => navigate("home")}><span>F</span><strong>FORM</strong></button><div className="top-actions"><span className="session-pill">Trainee</span><NotificationBadge dashboard={notificationDashboard} refresh={refreshNotifications} /><button className="outline-button" onClick={() => {setChangingMembership(false);setModal("membership");}}>Membership <span>{membership?"Active":"None"}</span></button><button className="outline-button" disabled={loggingOut} onClick={()=>void logout()}>{loggingOut?"Logging out…":"Logout"}</button><button className="avatar mobile-avatar" onClick={() => setModal("onboarding")}>{initials(dashboard.member.name)}</button></div></header>

      {view === "home" && <section className="view active">
        <div className="page-heading home-heading"><div><p className="eyebrow">TRAINEE HOME</p><h1>Your progress at a glance, {firstName}.</h1><p>A concise summary of your current training progress.</p></div></div>
        <div className="stats-grid"><Stat label="MONTHLY SESSIONS" value={`${monthlyCompletedCount} / ${monthlyTarget}`} note="Completed this month"/><Stat label="TRAINING TIME" value={formatTrainingTime(trainingMinutesThisMonth)} note="Completed session time"/><Stat label="CONSISTENCY" value={`${consistencyPercent}%`} note="Monthly target completion"/></div>
        <article className="card home-next-plan"><div className="card-label"><span>BOOKED TRAINING PLANS</span><b>{upcomingBookedSessions.length?`${upcomingBookedSessions.length} BOOKED`:"NOT BOOKED"}</b></div>{upcomingBookedSessions.length?<div className="home-booked-list">{upcomingBookedSessions.map((session,index)=><div className="home-next-plan-body home-booked-session" key={session.id}><div className="date-tile"><strong>{new Date(session.startsAt).getDate()}</strong><span>{new Date(session.startsAt).toLocaleDateString("en-US",{month:"short"}).toUpperCase()}</span></div><div><div className={`tag ${index===0?"coaching":"strength"}`}>{index===0?"NEXT":"BOOKED"}</div><h2>{session.menuTitle}</h2><p>{session.focus} · {session.durationMinutes} min · {new Date(session.startsAt).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"})}</p>{index===0&&!traineeOperations?.activeCheckIn&&<button className="primary-button home-checkin-button" onClick={()=>setModal("checkin")}>Check in →</button>}{index===0&&<WorkoutGearTip products={specificStorePicks} onOpenStore={()=>navigate("store")}/>}</div></div>)}</div>:<div className="home-next-plan-body empty-next-plan"><div className="date-tile"><strong>--</strong><span>BOOK</span></div><div><div className="tag strength">NO BOOKING</div><h2>No booked training plan</h2><p>Book a trainer slot before your next check-in.</p><button className="outline-button visible-outline" onClick={()=>navigate("schedule")}>Go to schedule</button></div></div>}</article>
        <PurchaseSuggestions title="RECOMMENDED FOR YOU" products={regularStorePicks} onOpenStore={()=>navigate("store")}/>
      </section>}

      {view === "store" && <section className="view active"><div className="page-heading"><div><p className="eyebrow">STORE</p><h1>Shop training gear & supplements</h1><p>Request a purchase and your trainer or manager will approve it.</p></div></div><StoreCatalog data={storeData} busy={storeBusy} onRequest={requestPurchase} onCancel={cancelPurchase}/></section>}

      {view === "chat" && <section className="view active"><div className="page-heading"><div><p className="eyebrow">CHAT</p><h1>Messages</h1><p>Chat with your trainer and the gym manager.</p></div></div><ChatListPage dashboard={chatDashboard} refresh={refreshChat}/></section>}

      {view === "plan" && <section className="view active"><div className="page-heading"><div><p className="eyebrow">PERSONALIZED FOR YOU</p><h1>Your training plan</h1><p>{activeGoal.description}, blended with your other purposes and recovery needs.</p></div><div className="page-heading-actions">{traineeOperations?.trainee.trainerId?<><div className="plan-trainer"><span>YOUR TRAINER</span><strong>{traineeOperations.trainee.trainerName}</strong></div><button className="outline-button visible-outline" onClick={()=>setModal("trainerRequest")}>Change trainer</button></>:<button className="primary-button" disabled={Boolean(traineeOperations?.pendingRequest)} onClick={()=>setModal("trainerRequest")}>{traineeOperations?.pendingRequest?"Trainer request pending":"Book a trainer"}</button>}<button className="outline-button visible-outline" onClick={() => { setGoals(dashboard.member.goals); setStep(2); setModal("onboarding"); }}>Adjust plan</button></div></div><div className="plan-summary"><Summary label="Primary purpose" value={dashboard.member.goals[0]}/><Summary label="Purpose mix" value={`${dashboard.member.goals.length} selected`}/><Summary label="Weekly rhythm" value={`${dashboard.weeklyTarget} sessions`}/><Summary label="Session duration" value={`${dashboard.member.sessionDurationMinutes} min`}/></div><TraineeAssignedPlan bookedMenuTitles={bookedMenuTitles} manualFallbackPlan={<div className="plan-week">{dashboard.weeklyPlan.map((item,index)=><PlanDay key={item.title} date={["13","15","17","18","19"][index]} day={["MON","WED","FRI","SAT","SUN"][index]} title={item.title} detail={`${item.focus} · ${item.durationMinutes} min`} complete={index<2} current={index===2} planned={index>2} onOpen={()=>setSelectedTrainingDetail({title:item.title,status:index<2?"completed":index===2?"scheduled":"planned",dateLabel:`July ${["13","15","17","18","19"][index]}, 2026`,durationMinutes:item.durationMinutes,focus:item.focus,trainerName:traineeOperations?.trainee.trainerName??"Not assigned"})} onBook={index<2?undefined:()=>{if(traineeOperations?.trainee.trainerId){setBookingInitialSlot({menuTitle:item.title});navigate("schedule");}else setModal("trainerRequest");}}/>)}</div>} onUseMenu={(menu,isBooked)=>{setGeneratedWorkout(menu);if(isBooked){navigate("progress");notify("Workout already booked","Go to Progress when you are ready to check in.");}else{setBookingInitialSlot({menuTitle:menu.title});navigate("schedule");notify("Choose a trainer slot","Pick an available date and hour for this plan.");}}}/></section>}

      {view === "schedule" && <section className="view active"><div className="page-heading"><div><p className="eyebrow">{scheduleMonthLabel}</p><h1>Your schedule</h1><p>Your trainer&apos;s monthly calendar, availability, and your booked sessions.</p></div></div>{bookingInitialSlot?.menuTitle&&<div className="pending-plan-booking"><div><span>SELECTING A SLOT FOR</span><strong>{bookingInitialSlot.menuTitle}</strong></div><button type="button" onClick={()=>setBookingInitialSlot(null)}>Cancel</button></div>}<div className="schedule-context compact-context"><div><span>MONTHLY TARGET</span><strong>{monthlyCompletedCount} / {monthlyTarget} sessions</strong></div></div>{traineeOperations?.trainee.trainerId?<MonthlySlotCalendar sessions={traineeOperations.sessions} availability={traineeCalendarAvailability} helperText={bookingInitialSlot?.menuTitle?"Choose an available hour for the selected plan menu":"Click an available hour to choose a plan menu · click your booked hour for details"} onSlotClick={(date,hour,session)=>{if(session){setSelectedTrainingDetail({title:session.menuTitle,status:session.status==="completed"?"completed":"scheduled",dateLabel:new Date(session.startsAt).toLocaleString("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"}),durationMinutes:session.durationMinutes,focus:session.focus,trainerName:traineeOperations.trainee.trainerName??"Not assigned"});return;}const available=traineeCalendarAvailability.find(item=>item.date===date)?.availableHours.includes(hour);if(available){setBookingInitialSlot({date,hour,menuTitle:bookingInitialSlot?.menuTitle});setModal("trainer");}}}/>:<div className="no-trainer-calendar card"><span>◷</span><h3>Trainer allocation required</h3><p>Once management allocates a trainer, their monthly availability will appear here.</p></div>}</section>}

      {view === "progress" && <section className="view active"><div className="page-heading"><div><p className="eyebrow">YOUR MOMENTUM</p><h1>Progress</h1><p>Small wins, measured over time.</p></div>{!traineeOperations?.activeCheckIn&&(scheduledSessions.length?<button className="primary-button" onClick={()=>setModal("checkin")}>Check in</button>:<button className="primary-button" onClick={()=>{if(generatedWorkout)setBookingInitialSlot({menuTitle:generatedWorkout.title});navigate("schedule");}}>Book workout first</button>)}</div><div className="stats-grid"><Stat label="WORKOUTS" value={String(completedLast30Days.length)} note="Completed in last 30 days"/><Stat label="TRAINING TIME" value={formatTrainingTime(trainingMinutesLast30Days)} note="Completed in last 30 days"/><Stat label="CONSISTENCY" value={`${consistencyPercent}%`} note="Monthly target completion"/></div><BodyWeightChart records={traineeOperations?.checkInHistory??[]} fallbackWeightKg={dashboard.member.weightKg}/><TraineePerformanceResults/></section>}
    </main>

    <nav className="mobile-nav" aria-label="Mobile navigation">{navItems.map(item=><button key={item.id} className={view===item.id?"active":""} onClick={()=>navigate(item.id)}><span>{item.icon}</span>{item.label.replace("My ","")}</button>)}</nav>

    {modal && <div className="modal-backdrop open" onClick={()=>setModal(null)} />}
    {modal === "onboarding" && <OnboardingModal step={step} setStep={setStep} goals={goals} setGoals={setGoals} member={dashboard.member} busy={busy} onClose={()=>setModal(null)} onSubmit={submitProfile}/>}
    {modal === "membership" && <MembershipModal billing={billing} setBilling={setBilling} plan={plan} setPlan={setPlan} currentMembership={membership} changing={changingMembership} setChanging={setChangingMembership} busy={busy} onClose={()=>{setChangingMembership(false);setModal(null);}} onSubmit={submitMembership}/>}
    {modal === "trainer" && <TrainerModal busy={busy} availability={traineeOperations?.trainerAvailability??[]} sessions={traineeOperations?.trainerSessions??[]} planMenus={bookingPlanMenus} initialSlot={bookingInitialSlot} onClose={()=>{setModal(null);setBookingInitialSlot((current)=>current?.menuTitle&&bookingPlanMenus.some((menu)=>menu.title===current.menuTitle)?{menuTitle:current.menuTitle}:null);}} onSubmit={submitTrainerSlot}/>}
    {modal === "checkin" && <CheckInModal busy={busy} onClose={()=>setModal(null)} onSubmit={(heightCm,weightKg)=>traineeAction({action:"checkIn",heightCm,weightKg},"Workout checked in",()=>startWorkout(true))}/>}
    {modal === "trainerRequest" && <TrainerRequestModal kind={traineeOperations?.trainee.trainerId?"change":"new"} busy={busy} onClose={()=>setModal(null)} onSubmit={(reason)=>traineeAction({action:"requestTrainer",kind:traineeOperations?.trainee.trainerId?"change":"new",reason},traineeOperations?.trainee.trainerId?"Trainer change requested":"Trainer requested")}/>}

    {selectedTrainingDetail&&<TrainingDetailModal detail={selectedTrainingDetail} onClose={()=>setSelectedTrainingDetail(null)} onOpenMenu={()=>{setSelectedTrainingDetail(null);startWorkout();}}/>}
    {traineeOperations?.activeCheckIn&&!workoutOpen&&!modal&&!selectedTrainingDetail&&<ActiveWorkoutCard floating activeCheckIn={traineeOperations.activeCheckIn} title={workoutTitle} exerciseCount={workoutExercises.length} onResume={()=>{navigate("progress");startWorkout();}}/>}

    <section className={`workout-drawer ${workoutOpen ? "open" : ""}`} aria-label="Current workout"><div className="drawer-head"><div><p className="eyebrow">{workoutExercises.length} EXERCISE WORKOUT</p><h2>{workoutTitle}</h2></div><button onClick={()=>setWorkoutOpen(false)} aria-label="Close workout">×</button></div><div className="workout-progress"><i style={{width:`${((exerciseIndex+1)/workoutExercises.length)*100}%`}}/><span>Exercise {exerciseIndex+1} of {workoutExercises.length}</span></div><div className="exercise-stage"><div className="exercise-image"><Image src={exercise.image} alt={`${exercise.name} muscle guide`} width={900} height={900}/><div className="muscle-legend"><span><i/>Primary</span><span><i/>Secondary</span></div></div><div className="exercise-copy"><div className="tag strength">{exercise.type}</div><h2>{exercise.name}</h2><p>{exercise.description}</p><div className="exercise-metrics"><Metric label="SETS" value={String(exercise.sets)}/><Metric label="REPS" value={exercise.reps}/><Metric label="LOAD" value={exercise.load}/><Metric label="REST" value={exercise.rest}/></div><div className="equipment"><span>Equipment</span><strong>{exercise.equipment}</strong></div><div className="workout-drawer-actions"><button className="outline-button visible-outline" disabled={busy||exerciseIndex===0} onClick={()=>{const previousIndex=Math.max(exerciseIndex-1,0);saveWorkoutProgress(previousIndex);setExerciseIndex(previousIndex);}}>← Previous</button><button className="primary-button" disabled={busy} onClick={()=>{if(exerciseIndex<workoutExercises.length-1){const nextIndex=exerciseIndex+1;saveWorkoutProgress(nextIndex);setExerciseIndex(nextIndex);}else void traineeAction({action:"finishWorkout"},"Workout sent to trainer",()=>{clearWorkoutProgress();setWorkoutOpen(false);});}}>{busy&&exerciseIndex===workoutExercises.length-1?"Finishing…":exerciseIndex===workoutExercises.length-1?"Finish & send to trainer":"Next"}<span>{exerciseIndex===workoutExercises.length-1?"✓":"→"}</span></button></div></div></div></section>
    {toast && <div className="toast show"><span>✓</span><p><strong>{toast.title}</strong><small>{toast.message}</small></p></div>}
    <ChatFloatingBox dashboard={chatDashboard} refresh={refreshChat}/>
  </div>;
}

function Summary({label,value}:{label:string;value:string}) { return <div><span>{label}</span><strong>{value}</strong></div>; }
function Metric({label,value}:{label:string;value:string}) { return <div><span>{label}</span><strong>{value}</strong></div>; }
function Stat({label,value,note}:{label:string;value:string;note:string}) { return <article><span>{label}</span><strong>{value}</strong><small>{note}</small></article>; }
function toWorkoutExercise(item:GeneratedExercise) {
  const catalog=exerciseCatalog.find((exercise)=>exercise.id===item.exerciseId);
  const load=item.load.method==="kilograms"?`${item.load.valueKg} kg`:item.load.method==="bodyweight"?"Body weight":`RPE ${item.load.targetRpe}`;
  return {id:item.exerciseId,name:catalog?.name??item.exerciseId.replaceAll("_"," "),description:item.note||"Follow the trainer-approved prescription.",sets:item.sets,reps:item.reps.join("/"),rest:`${item.restSeconds}s`,load,equipment:catalog?.equipmentId.replaceAll("_"," ")??"Gym equipment",type:"STRENGTH" as const,image:catalog?.imagePath??exerciseImage(item.exerciseId),primaryMuscles:[],secondaryMuscles:[]};
}
function ActiveWorkoutCard({activeCheckIn,title,exerciseCount,onResume,floating=false}:{activeCheckIn:ActiveCheckIn;title:string;exerciseCount:number;onResume:()=>void;floating?:boolean}) {
  const pending=Boolean(activeCheckIn.workoutFinishedAt);
  const checkedInAt=new Date(activeCheckIn.checkedInAt).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"});
  return <article className={`active-workout-card ${pending?"pending":""} ${floating?"floating":""}`} aria-live="polite">
    <div className="active-workout-orb"><span/></div>
    <div className="active-workout-copy"><div className="active-workout-kicker"><i/>{pending?"Awaiting trainer":"Live workout"}</div><h2>{pending?"Workout sent for assessment":title}</h2><p>{pending?"Your workout is finished. Your trainer will save the assessment and close the session.":`Checked in at ${checkedInAt} · ${exerciseCount} exercises loaded`}</p></div>
    <div className="active-workout-meta"><span>{activeCheckIn.weightKg} kg</span><b>{pending?"PENDING REVIEW":"IN PROGRESS"}</b></div>
    {!pending&&<button type="button" className="active-workout-cta" onClick={onResume}>Resume workout <span>→</span></button>}
  </article>;
}
function BodyWeightChart({records,fallbackWeightKg}:{records:CheckInRecord[];fallbackWeightKg:number}) {
  const points=(records.length?records:[{id:"fallback",traineeId:"member_demo",sessionId:null,heightCm:0,weightKg:fallbackWeightKg,checkedInAt:new Date().toISOString()}]).toSorted((a,b)=>a.checkedInAt.localeCompare(b.checkedInAt)).slice(-6);
  const weights=points.map(point=>point.weightKg);
  const min=Math.min(...weights);
  const max=Math.max(...weights);
  const range=Math.max(max-min,1);
  const coords=points.map((point,index)=>({ ...point, x:points.length===1?350:20+index*(660/(points.length-1)), y:25+((max-point.weightKg)/range)*125 }));
  const line=coords.map((point,index)=>`${index===0?"M":"L"} ${point.x} ${point.y}`).join(" ");
  const area=`${line} L ${coords.at(-1)?.x??20} 175 L ${coords[0]?.x??20} 175Z`;
  const latest=weights.at(-1)??fallbackWeightKg;
  const first=weights[0]??latest;
  const delta=Number((latest-first).toFixed(1));
  const label=points.length>1?`${Math.abs(delta)} kg ${delta<=0?"down":"up"}`:"First check-in";
  return <article className="card chart-card"><div className="card-label"><span>BODY WEIGHT</span><b>{label}</b></div><div className="chart"><div className="chart-lines"><i/><i/><i/><i/></div><svg viewBox="0 0 700 180" role="img" aria-label={`Weight trend from ${first} to ${latest} kilograms`}><defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d4ff3f" stopOpacity=".3"/><stop offset="1" stopColor="#d4ff3f" stopOpacity="0"/></linearGradient></defs><path className="area" d={area}/><path className="line" d={line}/>{coords.map(point=><circle key={point.id} cx={point.x} cy={point.y} r="5"/>)}</svg><div className="chart-labels">{points.map((point,index)=><span key={`${point.id}-${index}`}>{new Date(point.checkedInAt).toLocaleDateString("en-US",{month:"short",day:"numeric"})}</span>)}</div></div></article>;
}
function PlanDay({date,day,title,detail,complete,current,planned,onOpen,onBook}:{date:string;day:string;title:string;detail:string;complete?:boolean;current?:boolean;planned?:boolean;onOpen?:()=>void;onBook?:()=>void}) { return <article className={`day-workout ${complete?"complete":""} ${current?"current":""}`} onClick={onOpen}><div className="day-marker">{day}<span>{date}</span></div><div><div className={`tag ${current?"coaching":"strength"}`}>{complete?"COMPLETED":current?"UP NEXT":"PLANNED"}</div><h3>{title}</h3><p>{detail}</p></div><div className="plan-item-actions">{complete?<span className="status-check">✓</span>:planned?<span className="status-planned">PLANNED</span>:<span className="status-planned">UP NEXT</span>}{onBook&&<button type="button" onClick={(event)=>{event.stopPropagation();onBook();}}>Choose schedule</button>}</div></article>; }
function TrainingDetailModal({detail,onClose,onOpenMenu}:{detail:TrainingDetail;onClose:()=>void;onOpenMenu:()=>void}) { return <><div className="modal-backdrop open" onClick={onClose}/><section className="modal open trainee-detail-modal" role="dialog" aria-modal="true" aria-labelledby="training-detail-title"><button className="modal-close" onClick={onClose} aria-label="Close">×</button><p className="eyebrow">TRAINING DETAIL</p><div className={`detail-status ${detail.status}`}>{detail.status}</div><h2 id="training-detail-title">{detail.title}</h2><p>{detail.dateLabel}</p><div className="schedule-detail-list"><span>Trainer <strong>{detail.trainerName}</strong></span><span>Duration <strong>{detail.durationMinutes} minutes</strong></span><span>Focus <strong>{detail.focus}</strong></span></div><button className="primary-button" onClick={onOpenMenu}>View training menu →</button></section></>; }
function initials(name:string) { return name.split(" ").map(x=>x[0]).join("").slice(0,2).toUpperCase(); }

function ModalFrame({children,onClose,compact=false}:{children:React.ReactNode;onClose:()=>void;compact?:boolean}) { return <section className={`modal open ${compact?"compact-modal":""}`} role="dialog" aria-modal="true"><button className="modal-close" onClick={onClose} aria-label="Close">×</button>{children}</section>; }

function OnboardingModal({step,setStep,goals,setGoals,member,busy,onClose,onSubmit}:{step:number;setStep:(n:number)=>void;goals:Goal[];setGoals:(goals:Goal[])=>void;member:DashboardData["member"];busy:boolean;onClose:()=>void;onSubmit:(e:FormEvent<HTMLFormElement>)=>void}) {
  return <ModalFrame onClose={onClose}><div className="stepper"><i className="active"/><i className={step>=1?"active":""}/><i className={step>=2?"active":""}/></div><form onSubmit={onSubmit}>
    <div className={`form-step ${step===0?"active":""}`}><p className="eyebrow">WELCOME TO FORM</p><h2>Let&apos;s get to know you.</h2><p>Your basics help us shape a plan that fits your life.</p><label>Full name<input name="name" defaultValue={member.name} required minLength={2}/></label><label>Phone number<input name="phone" type="tel" defaultValue={member.phone} required minLength={7}/></label><button type="button" className="primary-button" onClick={()=>setStep(1)}>Continue →</button></div>
    <div className={`form-step ${step===1?"active":""}`}><p className="eyebrow">YOUR BODY</p><h2>A useful starting point.</h2><p>You can update these details any time.</p><div className="form-grid"><label>Age<input name="age" type="number" defaultValue={member.age} min="13" max="100" required/></label><label>Weight (kg)<input name="weightKg" type="number" defaultValue={member.weightKg} min="25" max="350" step="0.1" required/></label><label>Height (cm)<input name="heightCm" type="number" defaultValue={member.heightCm} min="100" max="250" required/></label><div className="trainer-owned-field"><span>Experience level</span><strong>Assigned by your trainer after a completed session</strong><input type="hidden" name="experience" value={member.experience}/></div></div><button type="button" className="primary-button" onClick={()=>setStep(2)}>Continue →</button></div>
    <div className={`form-step ${step===2?"active":""}`}><input type="hidden" name="name" value={member.name}/><input type="hidden" name="phone" value={member.phone}/><input type="hidden" name="age" value={member.age}/><input type="hidden" name="weightKg" value={member.weightKg}/><input type="hidden" name="heightCm" value={member.heightCm}/><input type="hidden" name="experience" value={member.experience}/><p className="eyebrow">YOUR PURPOSES</p><h2>What are you training for?</h2><p>Choose 1–3 purposes and set the weekly plan you can sustain.</p><div className="plan-preferences"><label>Target sessions per week<input name="targetSessionsPerWeek" type="number" min="1" max="7" defaultValue={member.targetSessionsPerWeek}/></label><label>Training duration (minutes)<input name="sessionDurationMinutes" type="number" min="20" max="120" step="5" defaultValue={member.sessionDurationMinutes}/></label></div><div className="purpose-count"><strong>{goals.length} of 3 selected</strong><span>{goals.length===3?"Maximum reached":"Select up to 3"}</span></div><div className="goal-options expanded-goals">{TRAINING_GOALS.map((option)=>{const rank=goals.indexOf(option.value);const selected=rank>=0;const unavailable=!selected&&goals.length>=3;return <button type="button" className={selected?"selected":""} disabled={unavailable} aria-pressed={selected} key={option.value} onClick={()=>{if(selected){if(goals.length>1)setGoals(goals.filter(item=>item!==option.value));}else setGoals([...goals,option.value]);}}><span>{option.icon}</span>{selected&&<b className="selection-rank">{rank+1}</b>}<strong>{option.value}</strong><small>{option.description}</small></button>;})}</div><button className="primary-button" disabled={busy||goals.length===0}>{busy?"Building…":`Build plan with ${goals.length} purpose${goals.length===1?"":"s"} →`}</button></div>
  </form></ModalFrame>;
}

function MembershipModal({billing,setBilling,plan,setPlan,currentMembership,changing,setChanging,busy,onClose,onSubmit}:{billing:BillingCycle;setBilling:(b:BillingCycle)=>void;plan:MembershipPlan;setPlan:(p:MembershipPlan)=>void;currentMembership:MembershipSelection|null;changing:boolean;setChanging:(value:boolean)=>void;busy:boolean;onClose:()=>void;onSubmit:()=>void}) {
  const recurring:{name:Exclude<MembershipPlan,"Pay per visit">;copy:string;monthly:string;yearly:string}[]=[{name:"Unlimited",copy:"Gym access, plans & classes",monthly:"Rp 599k /mo",yearly:"Rp 5.75m /yr"},{name:"Unlimited + Coach",copy:"Includes 2 PT sessions / month",monthly:"Rp 1.25m /mo",yearly:"Rp 12m /yr"}];
  const selectBilling=(cycle:BillingCycle)=>{setBilling(cycle);if(plan==="Pay per visit")setPlan("Unlimited");};
  const showOptions=!currentMembership||changing;
  const activeLabel=currentMembership?`${currentMembership.plan}${currentMembership.plan==="Pay per visit"?"":` · ${currentMembership.billing}`}`:"No active membership";
  return <ModalFrame onClose={onClose} compact><p className="eyebrow">MEMBERSHIP</p><h2>{showOptions?"Choose how you train.":"Your membership."}</h2><p>{showOptions?"Select a recurring membership or purchase one gym visit. Payment is skipped for now and your membership changes immediately.":"You already have an active membership. Change it only when you want to switch plan."}</p>
    {currentMembership&&!showOptions&&<div className="current-membership-card"><span>ACTIVE MEMBERSHIP</span><strong>{activeLabel}</strong><small>{currentMembership.plan==="Pay per visit"?"One flexible visit":"Recurring gym access"}</small><button className="primary-button" onClick={()=>setChanging(true)}>Change membership →</button></div>}
    {showOptions&&<><div className="membership-option-label">RECURRING MEMBERSHIP</div><div className="billing-toggle"><button className={plan!=="Pay per visit"&&billing==="monthly"?"active":""} onClick={()=>selectBilling("monthly")}>Monthly</button><button className={plan!=="Pay per visit"&&billing==="yearly"?"active":""} onClick={()=>selectBilling("yearly")}>Yearly <span>Save 20%</span></button></div><div className="price-options">{recurring.map(option=><button className={plan===option.name?"selected":""} key={option.name} onClick={()=>setPlan(option.name)}><span><strong>{option.name}</strong><small>{option.copy}</small></span><b>{option[billing]}</b></button>)}</div><div className="membership-divider"><span>OR</span></div><button className={`one-time-membership ${plan==="Pay per visit"?"selected":""}`} onClick={()=>setPlan("Pay per visit")}><span><strong>Pay per visit</strong><small>One flexible gym visit · no recurring billing</small></span><b>Rp 85k <small>one time</small></b></button><button className="primary-button" onClick={onSubmit} disabled={busy}>{busy?"Saving…":"Continue payment →"}</button></>}
  </ModalFrame>;
}

function TrainerModal({busy,availability,sessions,planMenus,initialSlot,onClose,onSubmit}:{busy:boolean;availability:AvailabilityDay[];sessions:PortalSession[];planMenus:ExerciseMenu[];initialSlot:BookingInitial|null;onClose:()=>void;onSubmit:(date:string,hour:number,menuTitle:string)=>void}) {
  const planTitles=planMenus.map((menu)=>menu.title);
  const slotPreselected=initialSlot?.date!==undefined&&initialSlot.hour!==undefined;
  const initialMenuIsInPlan=Boolean(initialSlot?.menuTitle&&planTitles.includes(initialSlot.menuTitle));
  const programPreselected=initialMenuIsInPlan;
  const [date,setDate]=useState(initialSlot?.date??availability[0]?.date??"2026-07-16");
  const [hour,setHour]=useState<number|null>(initialSlot?.hour??null);
  const [menuTitle,setMenuTitle]=useState(initialMenuIsInPlan?initialSlot?.menuTitle??"":planTitles[0]??"");
  const selectedMenuTitle=planTitles.includes(menuTitle)?menuTitle:planTitles[0]??"";
  const openedHours=availability.find(item=>item.date===date)?.availableHours??[];
  const booked=sessions.filter(item=>item.startsAt.slice(0,10)===date).map(item=>Number(item.startsAt.slice(11,13)));
  const availableHours=openedHours.filter(value=>!booked.includes(value));
  const selectedDate=new Date(`${date}T00:00:00`);
  const heading=programPreselected?"Confirm your training.":slotPreselected?"Choose your training.":"Choose a trainer slot.";
  const description=!planMenus.length?"Ask your trainer to assign a plan before booking a session.":programPreselected?"The program was selected from your plan. Confirm the chosen trainer time.":slotPreselected?"Choose a program for this available hour.":"Choose an available hour, then select a program.";
  const selectedMenu=planMenus.find((menu)=>menu.title===selectedMenuTitle);
  return <ModalFrame onClose={onClose} compact><p className="eyebrow">PERSONAL TRAINING</p><h2>{heading}</h2><p>{description}</p>{slotPreselected?<div className="selected-booking-slot"><span>{selectedDate.toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"})}</span><strong>{String(hour).padStart(2,"0")}:00</strong></div>:<><div className="date-options">{availability.map(item=>{const value=item.date;const parsed=new Date(`${value}T00:00:00`);return <button type="button" className={date===value?"selected":""} key={value} onClick={()=>{setDate(value);setHour(null);}}><span>{parsed.toLocaleDateString("en-US",{weekday:"short"}).toUpperCase()}</span><strong>{parsed.getDate()}</strong></button>;})}</div><div className="booking-hour-grid">{availableHours.map(value=><button type="button" className={hour===value?"selected":""} key={value} onClick={()=>setHour(value)}>{String(value).padStart(2,"0")}:00</button>)}{!availableHours.length&&<p>No available hours on this date.</p>}</div></>}{programPreselected&&selectedMenu?<div className="selected-booking-program plan-option-with-image"><Image src={menuImage(selectedMenu)} alt="" width={72} height={72}/><div><span>PROGRAM FROM YOUR PLAN</span><strong>{selectedMenuTitle}</strong></div></div>:planMenus.length?<div className="training-menu-options image-plan-options" aria-label="Training menu">{planMenus.map((menu)=><button type="button" className={selectedMenuTitle===menu.title?"selected":""} aria-pressed={selectedMenuTitle===menu.title} key={menu.id} onClick={()=>setMenuTitle(menu.title)}><Image src={menuImage(menu)} alt="" width={72} height={72}/><div className="plan-option-copy"><strong>{menu.title}</strong><small>{menu.exercises.length} exercises · {menu.estimatedDurationMinutes} min</small></div></button>)}</div>:<div className="card generator-empty">No assigned plan is available to book.</div>}<button className="primary-button" disabled={busy||hour===null||!availableHours.includes(hour)||!selectedMenuTitle} onClick={()=>hour!==null&&onSubmit(date,hour,selectedMenuTitle)}>{busy?"Booking…":programPreselected?"Confirm booking →":slotPreselected?"Confirm training →":"Confirm trainer slot →"}</button></ModalFrame>;
}

function CheckInModal({busy,onClose,onSubmit}:{busy:boolean;onClose:()=>void;onSubmit:(height:number,weight:number)=>void}) { const [height,setHeight]=useState(175);const [weight,setWeight]=useState(74.8);return <ModalFrame onClose={onClose} compact><p className="eyebrow">START WORKOUT</p><h2>Check in.</h2><p>Record today&apos;s body measurements before beginning your session.</p><div className="form-grid"><label>Height (cm)<input type="number" min="100" max="250" value={height} onChange={event=>setHeight(Number(event.target.value))}/></label><label>Weight (kg)<input type="number" min="25" max="350" step="0.1" value={weight} onChange={event=>setWeight(Number(event.target.value))}/></label></div><button className="primary-button" disabled={busy} onClick={()=>onSubmit(height,weight)}>{busy?"Checking in…":"Check in & start →"}</button></ModalFrame>; }

function TrainerRequestModal({kind,busy,onClose,onSubmit}:{kind:"new"|"change";busy:boolean;onClose:()=>void;onSubmit:(reason:string)=>void}) { const [reason,setReason]=useState("");const changing=kind==="change";return <ModalFrame onClose={onClose} compact><p className="eyebrow">{changing?"TRAINER CHANGE":"TRAINER REQUEST"}</p><h2>{changing?"Request a new trainer.":"Request trainer allocation."}</h2><p>Management will review your request and allocate a suitable available trainer.</p><label>{changing?"Why would you like to change?":"What support do you need?"}<textarea className="modal-textarea" maxLength={200} value={reason} onChange={event=>setReason(event.target.value)} placeholder="Schedule, specialty, training style…"/></label><button className="primary-button" disabled={busy||reason.trim().length<5} onClick={()=>onSubmit(reason)}>{busy?"Sending…":"Send to management →"}</button></ModalFrame>; }

function exerciseImage(exerciseId:string){if(exerciseId.includes("squat")||exerciseId.includes("deadlift"))return "/exercises/barbell-squat.png";if(exerciseId.includes("pulldown")||exerciseId.includes("row"))return "/exercises/lat-pulldown.png";return "/exercises/incline-walk.png";}
function todayKey(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());}
async function redirectToActiveSession(){const response=await fetch("/api/auth/session").catch(()=>null);if(!response?.ok){window.location.assign("/login");return null;}const payload=await response.json() as {session?:{role:"manager"|"trainer"|"trainee"}};window.location.assign(payload.session?.role==="manager"?"/manager":payload.session?.role==="trainer"?"/trainer":"/");return null;}
function daysBetween(value:string){const today=new Date(`${todayKey()}T00:00:00+07:00`);const target=new Date(`${value.slice(0,10)}T00:00:00+07:00`);return Math.max(0,Math.round((today.getTime()-target.getTime())/86400000));}
function formatTrainingTime(minutes:number){if(minutes<=0)return "0m";const hours=Math.floor(minutes/60);const remainder=minutes%60;if(!hours)return `${remainder}m`;return remainder?`${hours}h ${remainder}m`:`${hours}h`;}
function menuImage(menu:ExerciseMenu){const first=menu.exercises[0]?.exerciseId;return exerciseCatalog.find((exercise)=>exercise.id===first)?.imagePath??"/exercises/goblet-squat.png";}
