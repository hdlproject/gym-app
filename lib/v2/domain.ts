import type { Goal } from "../domain";

export type UserRole = "manager" | "trainer" | "trainee";
export type ReviewStatus = "pending" | "approved" | "rejected";
export type AllocationKind = "new" | "change";

export interface RegistrationReview {
  id: string;
  name: string;
  phone: string;
  role: "trainer" | "trainee";
  submittedAt: string;
  status: ReviewStatus;
  detail: string;
}

export interface TrainerOption {
  id: string;
  name: string;
  specialty: string;
  activeTrainees: number;
  capacity: number;
}

export interface AllocationRequest {
  id: string;
  traineeId: string;
  traineeName: string;
  kind: AllocationKind;
  currentTrainerName: string | null;
  requestedAt: string;
  reason: string;
  status: ReviewStatus;
  allocatedTrainerId: string | null;
}

export interface PortalTrainee {
  id: string;
  name: string;
  initials: string;
  goals: Goal[];
  completedSessions: number;
  monthlyTarget: number;
  weightKg: number;
  trend: number;
  trainerId: string | null;
  trainerName: string | null;
  lastSessionAt: string | null;
}

export interface PortalSession {
  id: string;
  traineeId: string;
  traineeName: string;
  trainerId: string;
  startsAt: string;
  durationMinutes: number;
  menuTitle: string;
  focus: string;
  status: "scheduled" | "completed";
}

export interface AvailabilityDay {
  date: string;
  availableHours: number[];
}

export interface ActiveCheckIn {
  id: string;
  traineeId: string;
  sessionId: string | null;
  heightCm: number;
  weightKg: number;
  checkedInAt: string;
  workoutFinishedAt: string | null;
  exerciseIndex?: number;
}

export interface CheckInRecord {
  id: string;
  traineeId: string;
  sessionId: string | null;
  heightCm: number;
  weightKg: number;
  checkedInAt: string;
}

export interface V2State {
  registrations: RegistrationReview[];
  allocationRequests: AllocationRequest[];
  trainers: TrainerOption[];
  trainees: PortalTrainee[];
  sessions: PortalSession[];
  availability: AvailabilityDay[];
  activeCheckIn: ActiveCheckIn | null;
  checkInHistory: CheckInRecord[];
}
