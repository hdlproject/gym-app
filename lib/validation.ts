import { z } from "zod";
import { GOAL_VALUES } from "./domain.ts";

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(24),
  age: z.number().int().min(13).max(100),
  weightKg: z.number().min(25).max(350),
  heightCm: z.number().min(100).max(250),
  experience: z.enum(["Beginner", "Intermediate", "Advanced"]),
  goals: z.array(z.enum(GOAL_VALUES)).min(1).max(3).refine(
    (goals) => new Set(goals).size === goals.length,
    "Purposes must be unique",
  ),
  targetSessionsPerWeek: z.number().int().min(1).max(7),
  sessionDurationMinutes: z.number().int().min(20).max(120),
});

export const membershipSchema = z.union([
  z.object({
    plan: z.enum(["Unlimited", "Unlimited + Coach"]),
    billing: z.enum(["monthly", "yearly"]),
  }).strict(),
  z.object({
    plan: z.literal("Pay per visit"),
  }).strict(),
]);

export const bookingSchema = z.object({
  date: z.string().date(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  focus: z.string().trim().min(3).max(100),
});
