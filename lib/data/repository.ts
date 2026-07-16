import { cache } from "@/lib/cache/memory-cache";
import type { DashboardData, MemberProfile, TrainerBooking } from "@/lib/domain";
import { database } from "./database";
import { dashboardSeed } from "./seed";
import { personalizeDashboard } from "../training/catalog";

const DASHBOARD_KEY = "dashboard:member_demo";

async function getDatabaseProfile(): Promise<MemberProfile | null> {
  const sql = database();
  if (!sql) return null;
  const rows = await sql`SELECT id, name, phone, age, weight_kg, height_cm, experience, goals FROM members WHERE id = 'member_demo' LIMIT 1`;
  if (!rows[0]) return null;
  const row = rows[0];
  return { id: String(row.id), name: String(row.name), phone: String(row.phone), age: Number(row.age), weightKg: Number(row.weight_kg), heightCm: Number(row.height_cm), experience: row.experience as MemberProfile["experience"], goals: row.goals as MemberProfile["goals"] };
}

export const repository = {
  async getDashboard(): Promise<DashboardData> {
    const cached = await cache.get<DashboardData>(DASHBOARD_KEY);
    if (cached) return cached;
    const profile = await getDatabaseProfile().catch(() => null);
    const goals = profile?.goals ?? dashboardSeed.member.goals;
    const dashboard = personalizeDashboard(dashboardSeed, goals);
    if (profile) dashboard.member = profile;
    await cache.set(DASHBOARD_KEY, dashboard, 300);
    return dashboard;
  },

  async saveProfile(input: Omit<MemberProfile, "id">): Promise<MemberProfile> {
    const profile = { id: "member_demo", ...input };
    const sql = database();
    if (sql) {
      const separator = "\u001f";
      await sql`INSERT INTO members (id, name, phone, age, weight_kg, height_cm, experience, goals) VALUES (${profile.id}, ${profile.name}, ${profile.phone}, ${profile.age}, ${profile.weightKg}, ${profile.heightCm}, ${profile.experience}, string_to_array(${profile.goals.join(separator)}, ${separator})) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, phone = EXCLUDED.phone, age = EXCLUDED.age, weight_kg = EXCLUDED.weight_kg, height_cm = EXCLUDED.height_cm, experience = EXCLUDED.experience, goals = EXCLUDED.goals, updated_at = NOW()`;
    }
    const dashboard = personalizeDashboard(await this.getDashboard(), profile.goals);
    dashboard.member = profile;
    await cache.set(DASHBOARD_KEY, dashboard, 300);
    return profile;
  },

  async saveBooking(input: Omit<TrainerBooking, "id" | "memberId" | "trainerId">): Promise<TrainerBooking> {
    const booking = { id: crypto.randomUUID(), memberId: "member_demo", trainerId: "trainer_maya", ...input };
    await cache.set(`booking:${booking.id}`, booking, 3600);
    return booking;
  },
};
