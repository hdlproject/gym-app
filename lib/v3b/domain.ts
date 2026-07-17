import type { Goal, TrainingSession } from "../domain.ts";
import type { PortalSession } from "../v2/domain.ts";

export type ExperienceLevel = "Beginner" | "Intermediate" | "Advanced";
export type MenuStatus = "pending_review" | "approved" | "rejected";
export type GenerationSource = "cloud" | "fallback";
export type PlanSource = "static" | "ai";

export interface ExerciseCatalogItem {
  id: string;
  name: string;
  equipmentId: string;
  purposes: Goal[];
  minExperience: ExperienceLevel;
  defaultRestSeconds: number;
}

export interface LoadPrescription {
  method: "kilograms" | "rpe" | "bodyweight";
  valueKg: number | null;
  targetRpe: number | null;
}

export interface GeneratedExercise {
  order: number;
  exerciseId: string;
  sets: number;
  reps: number[];
  load: LoadPrescription;
  restSeconds: number;
  note: string;
}

export interface GeneratedMenuContent {
  schemaVersion: "1.0";
  title: string;
  primaryPurpose: Goal;
  secondaryPurposes: Goal[];
  estimatedDurationMinutes: number;
  exercises: GeneratedExercise[];
}

export interface GenerationMetadata {
  source: GenerationSource;
  provider: string;
  model: string;
  promptVersion: "1.0";
  validatorVersion: "1.0";
  latencyMs: number;
  attempts: number;
  estimatedCostUsd: number | null;
}

export interface ExerciseMenu extends GeneratedMenuContent {
  id: string;
  traineeId: string;
  traineeName: string;
  requestedDurationMinutes: number;
  selectedMenuTitle: string | null;
  status: MenuStatus;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  rejectionReason: string | null;
  metadata: GenerationMetadata;
}

export interface PerformanceExercise {
  exerciseId: string;
  setsCompleted: number;
  repsCompleted: number[];
  loadKg: number | null;
  completedPrescription: boolean;
  trainerNote: string;
}

export interface PerformanceRecord {
  id: string;
  sessionId: string;
  traineeId: string;
  recordedBy: string;
  recordedAt: string;
  experienceLevel: ExperienceLevel;
  performanceScore: number;
  exercises: PerformanceExercise[];
}

export interface ExperienceAssignment {
  traineeId: string;
  level: ExperienceLevel;
  assignedBy: string;
  assignedAt: string;
}

export interface PlanAssignment {
  traineeId: string;
  source: PlanSource;
  assignedBy: string;
  assignedAt: string;
}

export interface V3bState {
  experienceAssignments: ExperienceAssignment[];
  planAssignments: PlanAssignment[];
  menus: ExerciseMenu[];
  performanceRecords: PerformanceRecord[];
}

export interface GenerationContext {
  trainee: {
    id: string;
    name: string;
    age: number;
    heightCm: number;
    weightKg: number;
    experienceLevel: ExperienceLevel;
    purposes: Goal[];
    targetSessionsPerWeek: number;
  };
  session: {
    durationMinutes: number;
    selectedMenuTitle: string | null;
    weeklyPlan: TrainingSession[];
    scheduledSessions: PortalSession[];
  };
  trainer: { id:string;name:string }|null;
  previousPerformanceScore: number | null;
  previousPerformance: PerformanceExercise[];
  eligibleExercises: ExerciseCatalogItem[];
}
