"use client";

import Image from "next/image";
import { FormEvent, useEffect, useState } from "react";
import type { BillingCycle, DashboardData, Goal, MembershipPlan } from "@/lib/domain";
import { dashboardSeed } from "@/lib/data/seed";
import { getTrainingGoal, TRAINING_GOALS } from "@/lib/training/catalog";

type View = "home" | "plan" | "schedule" | "progress";
type Modal = "onboarding" | "membership" | "trainer" | null;

const navItems: { id: View; icon: string; label: string }[] = [
  { id: "home", icon: "⌂", label: "Home" }, { id: "plan", icon: "◫", label: "My plan" },
  { id: "schedule", icon: "◷", label: "Schedule" }, { id: "progress", icon: "↗", label: "Progress" },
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
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/dashboard").then((r) => r.ok ? r.json() : Promise.reject()).then(setDashboard).catch(() => undefined);
    if (!localStorage.getItem("formOnboarded")) window.setTimeout(() => setModal("onboarding"), 500);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const firstName = dashboard.member.name.split(" ")[0];
  const exercise = dashboard.workout.exercises[exerciseIndex];
  const activeGoal = getTrainingGoal(dashboard.member.goals[0]);
  const weeklyPercent = Math.min(100, Math.round((dashboard.completedSessions / dashboard.weeklyTarget) * 100));
  const notify = (title: string, message: string) => setToast({ title, message });
  const navigate = (next: View) => { setView(next); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const startWorkout = () => { setExerciseIndex(0); setWorkoutOpen(true); };

  async function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    const values = new FormData(event.currentTarget);
    const body = { name: String(values.get("name")), phone: String(values.get("phone")), age: Number(values.get("age")), weightKg: Number(values.get("weightKg")), heightCm: Number(values.get("heightCm")), experience: String(values.get("experience")), goals };
    const response = await fetch("/api/profile", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    setBusy(false);
    if (!response.ok) { notify("Couldn’t save profile", "Please check the information and try again."); return; }
    await response.json();
    const personalized = await fetch("/api/dashboard").then((result) => result.json());
    setDashboard(personalized);
    localStorage.setItem("formOnboarded", "true"); setModal(null);
    notify("Your plan is ready", `Your ${goals.join(" + ").toLowerCase()} schedule is now personalized.`);
  }

  async function submitMembership() {
    setBusy(true);
    const response = await fetch("/api/memberships", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ plan, billing }) });
    setBusy(false); setModal(null);
    notify(response.ok ? "Membership selected" : "Something went wrong", response.ok ? `${plan} is ready for secure payment.` : "Please try again.");
  }

  async function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    const values = new FormData(event.currentTarget);
    const response = await fetch("/api/bookings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ date: values.get("date"), time: values.get("time"), focus: values.get("focus") }) });
    setBusy(false); setModal(null);
    notify(response.ok ? "Session confirmed" : "Time unavailable", response.ok ? "Maya is booked for Saturday at 10:00 AM." : "Choose another time and try again.");
  }

  return <div className="app-shell">
    <aside className="sidebar" aria-label="Primary navigation">
      <button className="brand" onClick={() => navigate("home")} aria-label="Form home"><span>F</span><strong>FORM</strong></button>
      <nav className="side-nav">{navItems.map((item) => <button key={item.id} className={`nav-item ${view === item.id ? "active" : ""}`} onClick={() => navigate(item.id)}><span className="icon">{item.icon}</span><span>{item.label}</span></button>)}</nav>
      <div className="side-bottom"><button className="nav-item" onClick={() => notify("Form support", "Email hello@form.fit — we usually reply in a few hours.")}><span className="icon">?</span><span>Help</span></button><button className="profile-chip" onClick={() => { setStep(0); setModal("onboarding"); }}><span className="avatar">{initials(dashboard.member.name)}</span><span><strong>{dashboard.member.name}</strong><small>Member</small></span><span>•••</span></button></div>
    </aside>

    <main>
      <header className="topbar"><button className="mobile-brand brand" onClick={() => navigate("home")}><span>F</span><strong>FORM</strong></button><div className="top-actions"><button className="icon-button" onClick={() => notify("You’re all caught up", "No new notifications right now.")} aria-label="Notifications">♢<i /></button><button className="outline-button" onClick={() => setModal("membership")}>Membership <span>Active</span></button><button className="avatar mobile-avatar" onClick={() => setModal("onboarding")}>{initials(dashboard.member.name)}</button></div></header>

      {view === "home" && <section className="view active">
        <div className="page-heading home-heading"><div><p className="eyebrow">THURSDAY, JUL 16</p><h1>Ready when you are, {firstName}.</h1><p>Every session moves you forward. Here&apos;s what&apos;s next.</p></div><button className="primary-button" onClick={startWorkout}>Start workout <span>→</span></button></div>
        <div className="dashboard-grid">
          <article className="card next-workout"><div className="card-label"><span>UP NEXT</span><button className="dots" aria-label="Workout menu">•••</button></div><div className="workout-main"><div className="date-tile"><strong>18</strong><span>JUL</span></div><div><div className="tag strength">{activeGoal.category.toUpperCase()}</div><h2>{dashboard.workout.title}</h2><p>◷ {dashboard.workout.durationMinutes} min <b>•</b> {dashboard.workout.exercises.length} exercises</p></div></div><div className="workout-preview"><Image src={dashboard.workout.exercises[0].image} alt={`${dashboard.workout.exercises[0].name} muscle guide`} width={700} height={400} priority /><div><strong>{dashboard.workout.exercises[0].name}</strong><span>{dashboard.workout.exercises[0].sets} sets × {dashboard.workout.exercises[0].reps} reps</span></div><span className="more-count">+{dashboard.workout.exercises.length-1}</span></div><button className="full-button" onClick={startWorkout}>Start this workout <span>→</span></button></article>
          <article className="card weekly-card"><div className="card-label"><span>THIS WEEK</span><button onClick={() => navigate("schedule")}>View schedule</button></div><div className="week-score"><div><strong>{dashboard.completedSessions}</strong><span>of {dashboard.weeklyTarget} sessions</span></div><div className="ring" style={{background:`conic-gradient(var(--coral) ${weeklyPercent}%, #ecece7 0)`}}><span>{weeklyPercent}<small>%</small></span></div></div><div className="week-days"><Day label="M" state="done"/><Day label="T"/><Day label="W" state="done"/><Day label="T" state="today"/><Day label="F"/><Day label="S" state="planned"/><Day label="S"/></div><p className="encourage"><span>✦</span> {Math.max(0,dashboard.weeklyTarget-dashboard.completedSessions)} more session{dashboard.weeklyTarget-dashboard.completedSessions===1?"":"s"} to hit your weekly goal.</p></article>
          <article className="card coach-card"><div className="coach-top"><div className="coach-avatar">MK<span /></div><div><div className="tag coaching">COACHING</div><h3>Session with Maya</h3><p>Saturday, 10:00 AM · 60 min</p></div></div><blockquote>“We&apos;ll focus on squat form and build confidence under the bar.”</blockquote><div className="coach-actions"><button onClick={() => notify("Message sent", "Maya will reply in your coaching inbox.")}>Message</button><button onClick={() => setModal("trainer")}>Reschedule</button></div></article>
          <article className="card focus-card"><div className="card-label"><span>YOUR PURPOSES</span><button onClick={() => { setGoals(dashboard.member.goals); setStep(2); setModal("onboarding"); }}>Edit</button></div><div className="focus-content"><div className="target-icon">{activeGoal.icon}</div><div><h3>{dashboard.member.goals.join(" + ")}</h3><p>{dashboard.weeklyTarget} sessions · {dashboard.member.goals.length} purpose{dashboard.member.goals.length===1?"":"s"}</p></div></div><div className="goal-progress"><span><b>Week {dashboard.programWeek}</b> of {dashboard.programLength}</span><strong>25%</strong></div><div className="progress-bar"><i style={{width:"25%"}} /></div></article>
        </div>
        <section className="explore-section"><div className="section-title"><div><p className="eyebrow">EXPLORE</p><h2>Move your way</h2></div><button onClick={() => {setGoals(dashboard.member.goals);setStep(2);setModal("onboarding");}}>See all activities →</button></div><div className="activity-row">{[["◇","Body building","Build muscle & strength","coral","Build muscle"],["✦","Combat","Boxing & Muay Thai","orange","Boxing"],["≈","Swimming","Endurance & technique","blue","Swimming performance"],["◉","Racket sports","Tennis, padel & more","green","Tennis"]].map(([icon,title,copy,color,target]) => <button className="activity-card" key={title} onClick={() => {setGoals([target as Goal]);setStep(2);setModal("onboarding");}}><span className={`activity-icon ${color}`}>{icon}</span><strong>{title}</strong><small>{copy}</small></button>)}</div></section>
      </section>}

      {view === "plan" && <section className="view active"><div className="page-heading"><div><p className="eyebrow">PERSONALIZED FOR YOU</p><h1>Your training plan</h1><p>{activeGoal.description}, blended with your other purposes and recovery needs.</p></div><button className="primary-button" onClick={() => { setGoals(dashboard.member.goals); setStep(2); setModal("onboarding"); }}>Adjust plan</button></div><div className="plan-summary"><Summary label="Primary purpose" value={dashboard.member.goals[0]}/><Summary label="Purpose mix" value={`${dashboard.member.goals.length} selected`}/><Summary label="Weekly rhythm" value={`${dashboard.weeklyTarget} sessions`}/><Summary label="Experience" value={dashboard.member.experience}/></div><div className="plan-week">{dashboard.weeklyPlan.map((item,index)=><PlanDay key={item.title} date={["13","15","17","18","19"][index]} day={["MON","WED","FRI","SAT","SUN"][index]} title={item.title} detail={`${item.focus} · ${item.durationMinutes} min`} complete={index<2} current={index===2} planned={index>2} onOpen={index===2?startWorkout:undefined}/>)}</div></section>}

      {view === "schedule" && <section className="view active"><div className="page-heading"><div><p className="eyebrow">JULY 13—19</p><h1>Your schedule</h1><p>Keep training predictable and life flexible.</p></div><button className="primary-button" onClick={() => setModal("trainer")}>Book a trainer</button></div><div className="calendar-card card"><div className="calendar-head"><button aria-label="Previous month">←</button><h2>July 2026</h2><button aria-label="Next month">→</button></div><div className="calendar-grid">{["MON","TUE","WED","THU","FRI","SAT","SUN"].map(d=><span key={d}>{d}</span>)}<CalendarDay day="13" event="Upper body ✓" kind="done"/><CalendarDay day="14"/><CalendarDay day="15" event="Cardio ✓" kind="done"/><CalendarDay day="16" today/><CalendarDay day="17"/><CalendarDay day="18" event="10:00 Maya" second="Full body" kind="coach"/><CalendarDay day="19"/></div></div></section>}

      {view === "progress" && <section className="view active"><div className="page-heading"><div><p className="eyebrow">YOUR MOMENTUM</p><h1>Progress</h1><p>Small wins, measured over time.</p></div><button className="outline-button" onClick={() => notify("Check-in added", "Today’s body metrics have been recorded.")}>+ Add check-in</button></div><div className="stats-grid"><Stat label="WORKOUTS" value="8" note="Last 30 days"/><Stat label="TRAINING TIME" value="6.2h" note="↑ 18% this month"/><Stat label="CONSISTENCY" value="86%" note="3-week streak"/></div><article className="card chart-card"><div className="card-label"><span>BODY WEIGHT</span><b>Last 6 weeks</b></div><div className="chart"><div className="chart-lines"><i/><i/><i/><i/></div><svg viewBox="0 0 700 180" role="img" aria-label="Weight trend from 76.4 to 74.8 kilograms"><defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ef6b54" stopOpacity=".3"/><stop offset="1" stopColor="#ef6b54" stopOpacity="0"/></linearGradient></defs><path className="area" d="M20 35 C110 42,120 62,210 70 S330 75,390 105 S510 108,560 130 S645 142,680 150 L680 175 L20 175Z"/><path className="line" d="M20 35 C110 42,120 62,210 70 S330 75,390 105 S510 108,560 130 S645 142,680 150"/>{[[20,35],[210,70],[390,105],[560,130],[680,150]].map(([cx,cy])=><circle key={cx} cx={cx} cy={cy} r="5"/>)}</svg><div className="chart-labels">{["Jun 11","Jun 18","Jun 25","Jul 2","Jul 9","Today"].map(x=><span key={x}>{x}</span>)}</div></div></article></section>}
    </main>

    <nav className="mobile-nav" aria-label="Mobile navigation">{navItems.map(item=><button key={item.id} className={view===item.id?"active":""} onClick={()=>navigate(item.id)}><span>{item.icon}</span>{item.label.replace("My ","")}</button>)}</nav>

    {modal && <div className="modal-backdrop open" onClick={()=>setModal(null)} />}
    {modal === "onboarding" && <OnboardingModal step={step} setStep={setStep} goals={goals} setGoals={setGoals} member={dashboard.member} busy={busy} onClose={()=>setModal(null)} onSubmit={submitProfile}/>}
    {modal === "membership" && <MembershipModal billing={billing} setBilling={setBilling} plan={plan} setPlan={setPlan} busy={busy} onClose={()=>setModal(null)} onSubmit={submitMembership}/>}
    {modal === "trainer" && <TrainerModal busy={busy} onClose={()=>setModal(null)} onSubmit={submitBooking}/>}

    <section className={`workout-drawer ${workoutOpen ? "open" : ""}`} aria-label="Current workout"><div className="drawer-head"><div><p className="eyebrow">WORKOUT 1 OF 3</p><h2>{dashboard.workout.title}</h2></div><button onClick={()=>setWorkoutOpen(false)} aria-label="Close workout">×</button></div><div className="workout-progress"><i style={{width:`${((exerciseIndex+1)/dashboard.workout.exercises.length)*100}%`}}/><span>Exercise {exerciseIndex+1} of {dashboard.workout.exercises.length}</span></div><div className="exercise-stage"><div className="exercise-image"><Image src={exercise.image} alt={`${exercise.name} muscle guide`} width={900} height={900}/><div className="muscle-legend"><span><i/>Primary</span><span><i/>Secondary</span></div></div><div className="exercise-copy"><div className="tag strength">{exercise.type}</div><h2>{exercise.name}</h2><p>{exercise.description}</p><div className="exercise-metrics"><Metric label="SETS" value={String(exercise.sets)}/><Metric label="REPS" value={exercise.reps}/><Metric label="REST" value={exercise.rest}/></div><div className="equipment"><span>Equipment</span><strong>{exercise.equipment}</strong></div><button className="primary-button" onClick={()=>{if(exerciseIndex<dashboard.workout.exercises.length-1)setExerciseIndex(x=>x+1);else{setWorkoutOpen(false);notify("Workout complete","A strong session — your progress is updated.");}}}>{exerciseIndex===dashboard.workout.exercises.length-1?"Finish workout":"Complete exercise"}<span>{exerciseIndex===dashboard.workout.exercises.length-1?"✓":"→"}</span></button></div></div></section>
    {toast && <div className="toast show"><span>✓</span><p><strong>{toast.title}</strong><small>{toast.message}</small></p></div>}
  </div>;
}

function Day({label,state}:{label:string;state?:"done"|"today"|"planned"}) { return <div><span>{label}</span><i className={state}>{state==="done"?"✓":state?"":"—"}</i></div>; }
function Summary({label,value}:{label:string;value:string}) { return <div><span>{label}</span><strong>{value}</strong></div>; }
function Metric({label,value}:{label:string;value:string}) { return <div><span>{label}</span><strong>{value}</strong></div>; }
function Stat({label,value,note}:{label:string;value:string;note:string}) { return <article><span>{label}</span><strong>{value}</strong><small>{note}</small></article>; }
function PlanDay({date,day,title,detail,complete,current,planned,onOpen}:{date:string;day:string;title:string;detail:string;complete?:boolean;current?:boolean;planned?:boolean;onOpen?:()=>void}) { return <article className={`day-workout ${complete?"complete":""} ${current?"current":""}`}><div className="day-marker">{day}<span>{date}</span></div><div><div className={`tag ${current?"coaching":"strength"}`}>{complete?"COMPLETED":current?"UP NEXT":"PLANNED"}</div><h3>{title}</h3><p>{detail}</p></div>{complete?<span className="status-check">✓</span>:planned?<span className="status-planned">PLANNED</span>:<button onClick={onOpen}>View workout →</button>}</article>; }
function CalendarDay({day,event,second,kind,today}:{day:string;event?:string;second?:string;kind?:"done"|"coach";today?:boolean}) { return <button className={today?"is-today":""}><small>{day}</small>{event&&<i className={`event ${kind}-event`}>{event}</i>}{second&&<i className="event workout-event">{second}</i>}</button>; }
function initials(name:string) { return name.split(" ").map(x=>x[0]).join("").slice(0,2).toUpperCase(); }

function ModalFrame({children,onClose,compact=false}:{children:React.ReactNode;onClose:()=>void;compact?:boolean}) { return <section className={`modal open ${compact?"compact-modal":""}`} role="dialog" aria-modal="true"><button className="modal-close" onClick={onClose} aria-label="Close">×</button>{children}</section>; }

function OnboardingModal({step,setStep,goals,setGoals,member,busy,onClose,onSubmit}:{step:number;setStep:(n:number)=>void;goals:Goal[];setGoals:(goals:Goal[])=>void;member:DashboardData["member"];busy:boolean;onClose:()=>void;onSubmit:(e:FormEvent<HTMLFormElement>)=>void}) {
  return <ModalFrame onClose={onClose}><div className="stepper"><i className="active"/><i className={step>=1?"active":""}/><i className={step>=2?"active":""}/></div><form onSubmit={onSubmit}>
    <div className={`form-step ${step===0?"active":""}`}><p className="eyebrow">WELCOME TO FORM</p><h2>Let&apos;s get to know you.</h2><p>Your basics help us shape a plan that fits your life.</p><label>Full name<input name="name" defaultValue={member.name} required minLength={2}/></label><label>Phone number<input name="phone" type="tel" defaultValue={member.phone} required minLength={7}/></label><button type="button" className="primary-button" onClick={()=>setStep(1)}>Continue →</button></div>
    <div className={`form-step ${step===1?"active":""}`}><p className="eyebrow">YOUR BODY</p><h2>A useful starting point.</h2><p>You can update these details any time.</p><div className="form-grid"><label>Age<input name="age" type="number" defaultValue={member.age} min="13" max="100" required/></label><label>Weight (kg)<input name="weightKg" type="number" defaultValue={member.weightKg} min="25" max="350" step="0.1" required/></label><label>Height (cm)<input name="heightCm" type="number" defaultValue={member.heightCm} min="100" max="250" required/></label><label>Experience<select name="experience" defaultValue={member.experience}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label></div><button type="button" className="primary-button" onClick={()=>setStep(2)}>Continue →</button></div>
    <div className={`form-step ${step===2?"active":""}`}><input type="hidden" name="name" value={member.name}/><input type="hidden" name="phone" value={member.phone}/><input type="hidden" name="age" value={member.age}/><input type="hidden" name="weightKg" value={member.weightKg}/><input type="hidden" name="heightCm" value={member.heightCm}/><input type="hidden" name="experience" value={member.experience}/><p className="eyebrow">YOUR PURPOSES</p><h2>What are you training for?</h2><p>Choose 1–3 purposes. Your first choice is the primary focus.</p><div className="purpose-count"><strong>{goals.length} of 3 selected</strong><span>{goals.length===3?"Maximum reached":"Select up to 3"}</span></div><div className="goal-options expanded-goals">{TRAINING_GOALS.map((option)=>{const rank=goals.indexOf(option.value);const selected=rank>=0;const unavailable=!selected&&goals.length>=3;return <button type="button" className={selected?"selected":""} disabled={unavailable} aria-pressed={selected} key={option.value} onClick={()=>{if(selected){if(goals.length>1)setGoals(goals.filter(item=>item!==option.value));}else setGoals([...goals,option.value]);}}><span>{option.icon}</span>{selected&&<b className="selection-rank">{rank+1}</b>}<strong>{option.value}</strong><small>{option.description}</small></button>;})}</div><button className="primary-button" disabled={busy||goals.length===0}>{busy?"Building…":`Build plan with ${goals.length} purpose${goals.length===1?"":"s"} →`}</button></div>
  </form></ModalFrame>;
}

function MembershipModal({billing,setBilling,plan,setPlan,busy,onClose,onSubmit}:{billing:BillingCycle;setBilling:(b:BillingCycle)=>void;plan:MembershipPlan;setPlan:(p:MembershipPlan)=>void;busy:boolean;onClose:()=>void;onSubmit:()=>void}) { const options:{name:MembershipPlan;copy:string;monthly:string;yearly:string}[]=[{name:"Unlimited",copy:"Gym access, plans & classes",monthly:"Rp 599k /mo",yearly:"Rp 5.75m /yr"},{name:"Pay per visit",copy:"One flexible gym session",monthly:"Rp 85k",yearly:"Rp 85k"},{name:"Unlimited + Coach",copy:"Includes 2 PT sessions / month",monthly:"Rp 1.25m /mo",yearly:"Rp 12m /yr"}]; return <ModalFrame onClose={onClose} compact><p className="eyebrow">MEMBERSHIP</p><h2>Choose how you train.</h2><p>Simple options. Change or cancel any time.</p><div className="billing-toggle"><button className={billing==="monthly"?"active":""} onClick={()=>setBilling("monthly")}>Monthly</button><button className={billing==="yearly"?"active":""} onClick={()=>setBilling("yearly")}>Yearly <span>Save 20%</span></button></div><div className="price-options">{options.map(option=><button className={plan===option.name?"selected":""} key={option.name} onClick={()=>setPlan(option.name)}><span><strong>{option.name}</strong><small>{option.copy}</small></span><b>{option[billing]}</b></button>)}</div><button className="primary-button" onClick={onSubmit} disabled={busy}>{busy?"Saving…":"Continue to payment →"}</button></ModalFrame>; }

function TrainerModal({busy,onClose,onSubmit}:{busy:boolean;onClose:()=>void;onSubmit:(e:FormEvent<HTMLFormElement>)=>void}) { const [date,setDate]=useState("2026-07-18");const [time,setTime]=useState("10:00");return <ModalFrame onClose={onClose} compact><p className="eyebrow">PERSONAL TRAINING</p><h2>Book time with Maya.</h2><p>Choose an open session that works for you.</p><form onSubmit={onSubmit}><input type="hidden" name="date" value={date}/><input type="hidden" name="time" value={time}/><div className="date-options">{[["SAT","18","2026-07-18"],["MON","20","2026-07-20"],["WED","22","2026-07-22"],["FRI","24","2026-07-24"]].map(([d,n,value])=><button type="button" className={date===value?"selected":""} key={value} onClick={()=>setDate(value)}><span>{d}</span><strong>{n}</strong></button>)}</div><div className="time-options">{["08:00","10:00","13:30","17:00"].map(value=><button type="button" className={time===value?"selected":""} key={value} onClick={()=>setTime(value)}>{value}</button>)}</div><label>Session focus<select name="focus"><option>Technique & form</option><option>Strength foundations</option><option>Mobility & recovery</option></select></label><button className="primary-button" disabled={busy}>{busy?"Booking…":"Confirm session →"}</button></form></ModalFrame>; }
