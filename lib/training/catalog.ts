import type { DashboardData, Goal, TrainingSession } from "../domain.ts";

export interface TrainingGoalDefinition {
  value: Goal;
  category: "Strength" | "Body composition" | "Endurance" | "Team sport" | "Aquatics" | "Combat" | "Racket sport" | "Recovery";
  icon: string;
  description: string;
  weeklyTarget: number;
  workoutTitle: string;
  sessions: readonly TrainingSession[];
}

export const TRAINING_GOALS: readonly TrainingGoalDefinition[] = [
  { value: "Build strength", category: "Strength", icon: "◇", description: "Lift confidently and get stronger", weeklyTarget: 3, workoutTitle: "Full Body Foundation", sessions: [session("Upper Body Strength", "Chest, back & shoulders", 42), session("Lower Body Strength", "Squat, hinge & core", 45), session("Full Body Foundation", "Strength & technique", 48)] },
  { value: "Build muscle", category: "Body composition", icon: "△", description: "Train for size and definition", weeklyTarget: 4, workoutTitle: "Hypertrophy Foundations", sessions: [session("Push Hypertrophy", "Chest, shoulders & triceps", 52), session("Pull Hypertrophy", "Back & biceps", 50), session("Legs & Core", "Quads, glutes & hamstrings", 55), session("Upper Body Volume", "Balanced accessory work", 45)] },
  { value: "Lose weight", category: "Body composition", icon: "↓", description: "Combine strength and sustainable cardio", weeklyTarget: 4, workoutTitle: "Metabolic Full Body", sessions: [session("Full Body Circuit", "Strength & calorie output", 42), session("Zone 2 Cardio", "Aerobic base", 38), session("Metabolic Full Body", "Intervals & resistance", 45), session("Active Recovery", "Walking & mobility", 35)] },
  { value: "Improve fitness", category: "Endurance", icon: "↗", description: "Build everyday energy and stamina", weeklyTarget: 3, workoutTitle: "Total Fitness Builder", sessions: [session("Cardio Base", "Steady aerobic work", 35), session("Functional Strength", "Movement quality", 42), session("Total Fitness Builder", "Strength & conditioning", 45)] },
  { value: "Running & endurance", category: "Endurance", icon: "◎", description: "Run farther with better efficiency", weeklyTarget: 4, workoutTitle: "Runner Strength Support", sessions: [session("Easy Endurance Run", "Aerobic base", 40), session("Tempo Intervals", "Speed endurance", 38), session("Runner Strength Support", "Legs, calves & core", 44), session("Long Easy Run", "Endurance & pacing", 55)] },
  { value: "Football performance", category: "Team sport", icon: "⬡", description: "Speed, power and match endurance", weeklyTarget: 4, workoutTitle: "Football Strength & Power", sessions: [session("Acceleration & Agility", "First-step speed", 45), session("Match Conditioning", "Repeated sprint ability", 48), session("Football Strength & Power", "Lower body & core", 50), session("Ball Work & Recovery", "Technique & mobility", 42)] },
  { value: "Swimming performance", category: "Aquatics", icon: "≈", description: "Technique, endurance and dryland power", weeklyTarget: 4, workoutTitle: "Swimmer Dryland Strength", sessions: [session("Technique & Drills", "Efficiency in the water", 45), session("Aerobic Swim", "Pool endurance", 50), session("Swimmer Dryland Strength", "Back, shoulders & core", 46), session("Threshold Swim", "Sustained speed", 45)] },
  { value: "Boxing", category: "Combat", icon: "✦", description: "Footwork, technique and conditioning", weeklyTarget: 4, workoutTitle: "Boxing Strength & Conditioning", sessions: [session("Boxing Fundamentals", "Stance, guard & punches", 50), session("Bag Conditioning", "Combinations & work rate", 45), session("Boxing Strength & Conditioning", "Power, rotation & stamina", 48), session("Footwork & Defense", "Movement, slips & rolls", 42)] },
  { value: "Muay Thai", category: "Combat", icon: "✧", description: "Striking skill, balance and power", weeklyTarget: 4, workoutTitle: "Muay Thai Athletic Support", sessions: [session("Muay Thai Technique", "Stance, kicks & checks", 55), session("Pad Conditioning", "Combinations & endurance", 48), session("Muay Thai Athletic Support", "Hip power, balance & core", 50), session("Clinch & Mobility", "Control, balance & recovery", 45)] },
  { value: "Badminton", category: "Racket sport", icon: "◉", description: "Faster movement and court endurance", weeklyTarget: 3, workoutTitle: "Badminton Court Strength", sessions: [session("Footwork & Agility", "Court movement", 42), session("Stroke Practice", "Timing & consistency", 45), session("Badminton Court Strength", "Legs, shoulders & core", 44)] },
  { value: "Tennis", category: "Racket sport", icon: "●", description: "Court speed, power and resilience", weeklyTarget: 3, workoutTitle: "Tennis Athletic Support", sessions: [session("Tennis Movement", "Footwork & positioning", 45), session("Serve & Rally", "Technique & consistency", 50), session("Tennis Athletic Support", "Rotation, legs & shoulders", 46)] },
  { value: "Padel", category: "Racket sport", icon: "◍", description: "Reaction speed and all-court fitness", weeklyTarget: 3, workoutTitle: "Padel Athletic Support", sessions: [session("Padel Movement", "Positioning & reactions", 42), session("Volley & Wall Play", "Technique & control", 48), session("Padel Athletic Support", "Agility, rotation & stamina", 45)] },
  { value: "Mobility & recovery", category: "Recovery", icon: "○", description: "Move freely and recover better", weeklyTarget: 3, workoutTitle: "Mobility & Stability", sessions: [session("Full Body Mobility", "Range of motion", 32), session("Core & Stability", "Control & balance", 35), session("Mobility & Stability", "Recovery & movement quality", 38)] },
] as const;

function session(title: string, focus: string, durationMinutes: number): TrainingSession {
  return { title, focus, durationMinutes };
}

export function getTrainingGoal(goal: Goal): TrainingGoalDefinition {
  return TRAINING_GOALS.find((item) => item.value === goal) ?? TRAINING_GOALS[0];
}

export function personalizeDashboard(source: DashboardData, goals: Goal[],preferences?:{targetSessionsPerWeek:number;sessionDurationMinutes:number}): DashboardData {
  const selectedGoals = goals.slice(0, 3);
  const definitions = selectedGoals.map(getTrainingGoal);
  const primary = definitions[0] ?? TRAINING_GOALS[0];
  const dashboard = structuredClone(source);
  const defaultTarget = selectedGoals.length === 1 ? primary.weeklyTarget : selectedGoals.length === 2 ? 4 : 5;
  const target = preferences?.targetSessionsPerWeek ?? defaultTarget;
  const blendedSessions: TrainingSession[] = [];

  for (let sessionIndex = 0; blendedSessions.length < target; sessionIndex += 1) {
    let added = false;
    for (const definition of definitions) {
      const candidate = definition.sessions[sessionIndex % definition.sessions.length];
      if (!blendedSessions.some((item) => item.title === candidate.title)) {
        blendedSessions.push({ ...candidate, durationMinutes:preferences?.sessionDurationMinutes??candidate.durationMinutes });
        added = true;
        if (blendedSessions.length === target) break;
      }
    }
    if (!added) {
      const repeated=primary.sessions[sessionIndex%primary.sessions.length];
      const occurrence=blendedSessions.filter((item)=>item.title.startsWith(repeated.title)).length+1;
      blendedSessions.push({...repeated,title:`${repeated.title} · Session ${occurrence}`,durationMinutes:preferences?.sessionDurationMinutes??repeated.durationMinutes});
    }
  }

  dashboard.member.goals = selectedGoals.length ? selectedGoals : [primary.value];
  dashboard.weeklyTarget = blendedSessions.length;
  dashboard.weeklyPlan = blendedSessions;
  dashboard.workout.title = primary.workoutTitle;
  dashboard.workout.durationMinutes = preferences?.sessionDurationMinutes??primary.sessions[2].durationMinutes;
  if(preferences){dashboard.member.targetSessionsPerWeek=preferences.targetSessionsPerWeek;dashboard.member.sessionDurationMinutes=preferences.sessionDurationMinutes;}
  return dashboard;
}
