import type { BillingCycle, MembershipPlan } from "../domain.ts";
import { database } from "./database.ts";

export type MembershipSelection = { plan: MembershipPlan; billing?: BillingCycle };

export const membershipRepository = {
  async get(memberId = "member_demo"): Promise<MembershipSelection | null> {
    const sql = database();
    if (!sql) throw new Error("DATABASE_URL is required because membership must be persisted");
    const row = (await sql`SELECT plan, billing FROM member_memberships WHERE member_id = ${memberId} AND status = 'active' LIMIT 1`)[0] as { plan: MembershipPlan; billing: BillingCycle | null } | undefined;
    if (!row) return null;
    return row.plan === "Pay per visit" ? { plan: row.plan } : { plan: row.plan, billing: row.billing ?? "monthly" };
  },

  async save(input: MembershipSelection, memberId = "member_demo"): Promise<MembershipSelection> {
    const sql = database();
    if (!sql) throw new Error("DATABASE_URL is required because membership must be persisted");
    const billing = input.plan === "Pay per visit" ? null : input.billing ?? "monthly";
    await sql`
      INSERT INTO member_memberships (member_id, plan, billing, status, updated_at)
      VALUES (${memberId}, ${input.plan}, ${billing}, 'active', NOW())
      ON CONFLICT (member_id) DO UPDATE
      SET plan = EXCLUDED.plan,
          billing = EXCLUDED.billing,
          status = 'active',
          updated_at = NOW()
    `;
    return input.plan === "Pay per visit" ? { plan: input.plan } : { plan: input.plan, billing: billing as BillingCycle };
  },
};
