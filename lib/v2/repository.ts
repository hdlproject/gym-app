import { readAppState, writeAppState } from "../data/app-state.ts";
import type { V2Action } from "./validation";
import type { V2State } from "./domain";
import { v2Seed } from "./seed.ts";

const V2_STATE_KEY = "v2";

async function getState() {
  const state = await readAppState<V2State>(V2_STATE_KEY, v2Seed);
  state.checkInHistory ??= structuredClone(v2Seed.checkInHistory);
  state.activeCheckIn ??= null;
  state.sessions = state.sessions.filter((session) => !(session.id === "session_4" && session.traineeId === "member_demo" && session.startsAt === "2026-07-18T10:00:00+07:00"));
  const changed = ensureDateAvailability(state, todayKey());
  if (changed) await saveState(state);
  return state;
}

async function saveState(state: V2State) {
  return writeAppState(V2_STATE_KEY, state);
}

export const v2Repository = {
  async dashboard(role: "manager" | "trainer" | "trainee") {
    const state = await getState();
    if (role === "manager") return { role, registrations: state.registrations, allocationRequests: state.allocationRequests, trainers: state.trainers, summary: { pendingTrainers: state.registrations.filter((item) => item.role === "trainer" && item.status === "pending").length, pendingTrainees: state.registrations.filter((item) => item.role === "trainee" && item.status === "pending").length, unallocatedTrainees: state.trainees.filter((item) => !item.trainerId).length, newAllocations: state.allocationRequests.filter((item) => item.kind === "new" && item.status === "pending").length, changeRequests: state.allocationRequests.filter((item) => item.kind === "change" && item.status === "pending").length } };
    if (role === "trainer") return { role, trainer: state.trainers[0], sessions: state.sessions.filter((item) => item.trainerId === "trainer_maya"), trainees: state.trainees.filter((item) => item.trainerId === "trainer_maya"), availability: state.availability, activeCheckIn:state.activeCheckIn, checkInHistory:state.checkInHistory };
    const trainee = state.trainees.find((item) => item.id === "member_demo")!;
    return { role, trainee, sessions: state.sessions.filter((item) => item.traineeId === trainee.id), trainerSessions: state.sessions.filter((item)=>item.trainerId===trainee.trainerId), trainerAvailability: state.availability, activeCheckIn: state.activeCheckIn, checkInHistory:state.checkInHistory.filter((item)=>item.traineeId===trainee.id), pendingRequest: state.allocationRequests.find((item) => item.traineeId === trainee.id && item.status === "pending") ?? null };
  },

  async roster() {
    const state = await getState();
    return { trainers: state.trainers, trainees: state.trainees };
  },

  async act(input: V2Action) {
    const state = await getState();
    if (input.action === "reviewRegistration") {
      const registration = state.registrations.find((item) => item.id === input.id);
      if (!registration) throw new Error("Registration not found");
      registration.status = input.decision;
    }
    if (input.action === "reviewAllocation") {
      const request = state.allocationRequests.find((item) => item.id === input.id);
      if (!request) throw new Error("Allocation request not found");
      if (input.decision === "approved" && !input.trainerId) throw new Error("Trainer is required for approval");
      request.status = input.decision;
      request.allocatedTrainerId = input.decision === "approved" ? input.trainerId : null;
      if (input.decision === "approved") {
        const trainee = state.trainees.find((item) => item.id === request.traineeId);
        const trainer = state.trainers.find((item) => item.id === input.trainerId);
        if (trainee && trainer) { trainee.trainerId = trainer.id; trainee.trainerName = trainer.name; }
      }
    }
    if (input.action === "saveAvailability") {
      for(const day of input.days){
        const bookedHours = state.sessions.filter((item)=>item.trainerId==="trainer_maya"&&item.startsAt.slice(0,10)===day.date).map((item)=>Number(item.startsAt.slice(11,13)));
        if (bookedHours.some((hour)=>!day.availableHours.includes(hour))) throw new Error(`Booked hours on ${day.date} cannot be made unavailable`);
      }
      for(const day of input.days){
        const existing=state.availability.find((item)=>item.date===day.date);
        if(existing) existing.availableHours=[...day.availableHours].sort((a,b)=>a-b);
        else state.availability.push({date:day.date,availableHours:[...day.availableHours].sort((a,b)=>a-b)});
      }
    }
    if (input.action === "bookTrainerSlot") {
      const available=state.availability.find((item)=>item.date===input.date)?.availableHours??[];
      const occupied=state.sessions.some((item)=>item.trainerId===input.trainerId&&item.startsAt.slice(0,10)===input.date&&Number(item.startsAt.slice(11,13))===input.hour);
      if(!available.includes(input.hour)||occupied) throw new Error("Trainer slot is not available");
      const trainee=state.trainees.find((item)=>item.id==="member_demo")!;
      const offset="+07:00";
      state.sessions.push({id:crypto.randomUUID(),traineeId:trainee.id,traineeName:trainee.name,trainerId:input.trainerId,startsAt:`${input.date}T${String(input.hour).padStart(2,"0")}:00:00${offset}`,durationMinutes:50,menuTitle:input.menuTitle,focus:"Personalized coached session",status:"scheduled"});
    }
    if (input.action === "requestTrainer") {
      const trainee = state.trainees.find((item) => item.id === "member_demo")!;
      state.allocationRequests.push({ id: crypto.randomUUID(), traineeId: trainee.id, traineeName: trainee.name, kind: input.kind, currentTrainerName: trainee.trainerName, requestedAt: new Date().toISOString(), reason: input.reason, status: "pending", allocatedTrainerId: null });
    }
    if (input.action === "checkIn") {
      if(state.activeCheckIn)throw new Error("A workout is already checked in");
      const session=state.sessions.filter((item)=>item.traineeId==="member_demo"&&item.status==="scheduled").sort((a,b)=>a.startsAt.localeCompare(b.startsAt))[0];
      if(!session)throw new Error("Book a trainer session before checking in");
      const checkedInAt=new Date().toISOString();
      const id=crypto.randomUUID();
      state.activeCheckIn = { id, traineeId: "member_demo", sessionId:session.id, heightCm: input.heightCm, weightKg: input.weightKg, checkedInAt, workoutFinishedAt:null, exerciseIndex:0 };
      state.checkInHistory.push({ id, traineeId:"member_demo", sessionId:session.id, heightCm:input.heightCm, weightKg:input.weightKg, checkedInAt });
      const trainee=state.trainees.find((item)=>item.id==="member_demo");
      if(trainee){trainee.trend=Number((input.weightKg-trainee.weightKg).toFixed(1));trainee.weightKg=input.weightKg;}
    }
    if (input.action === "finishWorkout") {
      if(!state.activeCheckIn)throw new Error("No workout is checked in");
      state.activeCheckIn.workoutFinishedAt=new Date().toISOString();
    }
    if (input.action === "saveWorkoutProgress") {
      if(!state.activeCheckIn)throw new Error("No workout is checked in");
      state.activeCheckIn.exerciseIndex=input.exerciseIndex;
    }
    return saveState(state);
  },

  async completeSessionFromPerformance(traineeId:string,sessionId:string){
    const state = await getState();
    const active=state.activeCheckIn;
    if(!active||active.traineeId!==traineeId||active.sessionId!==sessionId)return false;
    if(!active.workoutFinishedAt)throw new Error("The trainee has not finished the workout");
    const session=state.sessions.find((item)=>item.id===sessionId&&item.traineeId===traineeId);
    const trainee=state.trainees.find((item)=>item.id===traineeId);
    if(session&&session.status!=="completed"){
      session.status="completed";
      if(trainee){trainee.completedSessions+=1;trainee.lastSessionAt=new Date().toISOString();}
    }
    state.activeCheckIn=null;
    await saveState(state);
    return true;
  },
};

function ensureDateAvailability(state: V2State, date:string){
  if(!date.startsWith("2026-07")) return false;
  if(state.availability.some((day)=>day.date===date)) return false;
  state.availability.push({date,availableHours:[8,9,10,11,12,13,14]});
  state.availability.sort((a,b)=>a.date.localeCompare(b.date));
  return true;
}

function todayKey(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());}
