import { GymApp } from "@/components/gym-app";
import { requirePageRole } from "@/lib/auth/page";

export default async function Home() {
  await requirePageRole("trainee");
  return <GymApp />;
}
