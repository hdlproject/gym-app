import { z } from "zod";

const reviewRegistration = z.object({ action: z.literal("reviewRegistration"), id: z.string(), decision: z.enum(["approved", "rejected"]) });
const reviewAllocation = z.object({ action: z.literal("reviewAllocation"), id: z.string(), decision: z.enum(["approved", "rejected"]), trainerId: z.string().nullable() });
const availabilityDay = z.object({ date: z.string().date(), availableHours: z.array(z.number().int().min(0).max(23)).max(24).refine((hours)=>new Set(hours).size===hours.length,"Hours must be unique") });
const saveAvailability = z.object({ action: z.literal("saveAvailability"), days: z.array(availabilityDay).min(1).max(31).refine((days)=>new Set(days.map((day)=>day.date)).size===days.length,"Dates must be unique") });
const bookTrainerSlot = z.object({ action: z.literal("bookTrainerSlot"), trainerId: z.string(), date: z.string().date(), hour: z.number().int().min(0).max(23), menuTitle: z.string().trim().min(3).max(100) });
const trainerRequest = z.object({ action: z.literal("requestTrainer"), kind: z.enum(["new", "change"]), reason: z.string().trim().min(5).max(200) });
const checkIn = z.object({ action: z.literal("checkIn"), heightCm: z.number().min(100).max(250), weightKg: z.number().min(25).max(350) });
const finishWorkout = z.object({ action: z.literal("finishWorkout") });
const saveWorkoutProgress = z.object({ action: z.literal("saveWorkoutProgress"), exerciseIndex: z.number().int().min(0).max(100) });

export const v2ActionSchema = z.discriminatedUnion("action", [reviewRegistration, reviewAllocation, saveAvailability, bookTrainerSlot, trainerRequest, checkIn, finishWorkout, saveWorkoutProgress]);
export type V2Action = z.infer<typeof v2ActionSchema>;
