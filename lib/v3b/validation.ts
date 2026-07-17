import { z } from "zod";
import { GOAL_VALUES } from "../domain.ts";

export const experienceLevelSchema = z.enum(["Beginner","Intermediate","Advanced"]);
export const loadSchema = z.object({ method:z.enum(["kilograms","rpe","bodyweight"]), valueKg:z.number().positive().max(500).nullable(), targetRpe:z.number().min(1).max(10).nullable() }).superRefine((load,ctx)=>{
  if(load.method==="kilograms"&&load.valueKg===null)ctx.addIssue({code:"custom",message:"Kilogram load requires valueKg"});
  if(load.method!=="kilograms"&&load.valueKg!==null)ctx.addIssue({code:"custom",message:"Only kilogram loads may include valueKg"});
  if(load.method==="rpe"&&load.targetRpe===null)ctx.addIssue({code:"custom",message:"RPE load requires targetRpe"});
});
export const generatedExerciseSchema = z.object({ order:z.number().int().positive(), exerciseId:z.string().min(2).max(80), sets:z.number().int().min(1).max(6), reps:z.array(z.number().int().min(1).max(30)).min(1).max(6), load:loadSchema, restSeconds:z.number().int().min(30).max(240), note:z.string().max(240) }).refine((item)=>item.reps.length===item.sets,"Repetition entries must match sets");
export const generatedMenuSchema = z.object({ schemaVersion:z.literal("1.0"), title:z.string().trim().min(3).max(100), primaryPurpose:z.enum(GOAL_VALUES), secondaryPurposes:z.array(z.enum(GOAL_VALUES)).max(2), estimatedDurationMinutes:z.number().int().min(20).max(120), exercises:z.array(generatedExerciseSchema).min(2).max(12) });
export const trainerGenerateRequestSchema = z.object({traineeId:z.string().trim().min(1).max(100)});

const performanceExerciseSchema = z.object({exerciseId:z.string().min(2).max(80),score:z.number().int().min(1).max(10),trainerNote:z.string().trim().max(240)});
export const v3bActionSchema = z.discriminatedUnion("action",[
  z.object({action:z.literal("assignPlanSource"),traineeId:z.string(),source:z.enum(["static","ai"])}),
  z.object({action:z.literal("createStaticPlan"),traineeId:z.string()}),
  z.object({action:z.literal("saveStaticPlan"),traineeId:z.string(),plans:z.array(z.object({menuId:z.string().optional(),title:z.string().trim().min(3).max(100),exercises:z.array(generatedExerciseSchema).min(2).max(12)})).min(1).max(12)}),
  z.object({action:z.literal("reviewMenu"),menuId:z.string(),decision:z.enum(["approved","rejected"]),reason:z.string().trim().max(240).optional(),exercises:z.array(generatedExerciseSchema).min(2).max(12).optional()}),
  z.object({action:z.literal("recordPerformance"),sessionId:z.string(),traineeId:z.string(),experienceLevel:experienceLevelSchema,exercises:z.array(performanceExerciseSchema).min(1).max(12)}),
]);
export type V3bAction = z.infer<typeof v3bActionSchema>;
