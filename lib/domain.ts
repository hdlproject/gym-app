export const GOAL_VALUES = [
  "Build strength",
  "Build muscle",
  "Lose weight",
  "Improve fitness",
  "Running & endurance",
  "Football performance",
  "Swimming performance",
  "Boxing",
  "Muay Thai",
  "Badminton",
  "Tennis",
  "Padel",
  "Mobility & recovery",
] as const;

export type Goal = (typeof GOAL_VALUES)[number];
export type MembershipPlan = "Unlimited" | "Pay per visit" | "Unlimited + Coach";
export type BillingCycle = "monthly" | "yearly";

export interface MemberProfile {
  id: string;
  name: string;
  phone: string;
  age: number;
  weightKg: number;
  heightCm: number;
  experience: "Beginner" | "Intermediate" | "Advanced";
  goals: Goal[];
  targetSessionsPerWeek: number;
  sessionDurationMinutes: number;
}

export interface Exercise {
  id: string;
  name: string;
  description: string;
  sets: number;
  reps: string;
  rest: string;
  equipment: string;
  type: "STRENGTH" | "CARDIO FINISHER";
  image: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
}

export interface Workout {
  id: string;
  title: string;
  durationMinutes: number;
  scheduledAt: string;
  exercises: Exercise[];
}

export interface TrainingSession {
  title: string;
  focus: string;
  durationMinutes: number;
}

export interface DashboardData {
  member: MemberProfile;
  workout: Workout;
  completedSessions: number;
  weeklyTarget: number;
  programWeek: number;
  programLength: number;
  weeklyPlan: TrainingSession[];
}

export interface TrainerBooking {
  id: string;
  memberId: string;
  trainerId: string;
  date: string;
  time: string;
  focus: string;
}
