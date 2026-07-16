import { z } from "zod";

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(24),
  age: z.number().int().min(13).max(100),
  weightKg: z.number().min(25).max(350),
  heightCm: z.number().min(100).max(250),
  experience: z.enum(["Beginner", "Intermediate", "Advanced"]),
  goal: z.enum(["Build strength", "Build muscle", "Improve fitness"]),
});

export const membershipSchema = z.object({
  plan: z.enum(["Unlimited", "Pay per visit", "Unlimited + Coach"]),
  billing: z.enum(["monthly", "yearly"]),
});

export const bookingSchema = z.object({
  date: z.string().date(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  focus: z.string().trim().min(3).max(100),
});
