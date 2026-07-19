import { StaffPortal } from "@/components/staff-portal";
import { requirePageRole } from "@/lib/auth/page";

export default async function TrainerPage() { await requirePageRole("trainer"); return <StaffPortal role="trainer" />; }
