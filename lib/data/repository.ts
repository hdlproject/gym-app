import { neon } from "@neondatabase/serverless";
import { cache } from "@/lib/cache/memory-cache";
import type { DashboardData, MemberProfile, TrainerBooking } from "@/lib/domain";
import { dashboardSeed } from "./seed";

const DASHBOARD_KEY = "dashboard:member_demo";

async function getDatabaseProfile(): Promise<MemberProfile | null> {
  if (!process.env.DATABASE_URL) return null;
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`SELECT id, name, phone, age, weight_kg, height_cm, experience, goal FROM members WHERE id = 'member_demo' LIMIT 1`;
  if (!rows[0]) return null;
  const row = rows[0];
  return { id: String(row.id), name: String(row.name), phone: String(row.phone), age: Number(row.age), weightKg: Number(row.weight_kg), heightCm: Number(row.height_cm), experience: row.experience as MemberProfile["experience"], goal: row.goal as MemberProfile["goal"] };
}

export const repository = {
  async getDashboard(): Promise<DashboardData> {
    const cached = await cache.get<DashboardData>(DASHBOARD_KEY);
    if (cached) return cached;
    const profile = await getDatabaseProfile().catch(() => null);
    const dashboard = profile ? { ...dashboardSeed, member: profile } : structuredClone(dashboardSeed);
    await cache.set(DASHBOARD_KEY, dashboard, 300);
    return dashboard;
  },

  async saveProfile(input: Omit<MemberProfile, "id">): Promise<MemberProfile> {
    const profile = { id: "member_demo", ...input };
    if (process.env.DATABASE_URL) {
      const sql = neon(process.env.DATABASE_URL);
      await sql`INSERT INTO members (id, name, phone, age, weight_kg, height_cm, experience, goal) VALUES (${profile.id}, ${profile.name}, ${profile.phone}, ${profile.age}, ${profile.weightKg}, ${profile.heightCm}, ${profile.experience}, ${profile.goal}) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, phone = EXCLUDED.phone, age = EXCLUDED.age, weight_kg = EXCLUDED.weight_kg, height_cm = EXCLUDED.height_cm, experience = EXCLUDED.experience, goal = EXCLUDED.goal, updated_at = NOW()`;
    }
    const dashboard = await this.getDashboard();
    await cache.set(DASHBOARD_KEY, { ...dashboard, member: profile }, 300);
    return profile;
  },

  async saveBooking(input: Omit<TrainerBooking, "id" | "memberId" | "trainerId">): Promise<TrainerBooking> {
    const booking = { id: crypto.randomUUID(), memberId: "member_demo", trainerId: "trainer_maya", ...input };
    await cache.set(`booking:${booking.id}`, booking, 3600);
    return booking;
  },
};
