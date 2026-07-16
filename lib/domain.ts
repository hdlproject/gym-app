export type Goal = "Build strength" | "Build muscle" | "Improve fitness";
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
  goal: Goal;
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

export interface DashboardData {
  member: MemberProfile;
  workout: Workout;
  completedSessions: number;
  weeklyTarget: number;
  programWeek: number;
  programLength: number;
}

export interface TrainerBooking {
  id: string;
  memberId: string;
  trainerId: string;
  date: string;
  time: string;
  focus: string;
}
