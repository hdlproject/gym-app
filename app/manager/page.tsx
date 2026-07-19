import { StaffPortal } from "@/components/staff-portal";
import { requirePageRole } from "@/lib/auth/page";

export default async function ManagerPage() { await requirePageRole("manager"); return <StaffPortal role="manager" />; }
