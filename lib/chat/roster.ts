import type { ChatPartner, ChatRole } from "./domain";

export type ChatRosterInput = {
  trainers: { id: string; name: string }[];
  trainees: { id: string; name: string; trainerId: string | null }[];
};

export function validPartners(session: { userId: string; role: ChatRole }, roster: ChatRosterInput, manager: { id: string; name: string }): ChatPartner[] {
  if (session.role === "manager") {
    return [
      ...roster.trainers.map((trainer) => ({ id: trainer.id, role: "trainer" as const, name: trainer.name })),
      ...roster.trainees.map((trainee) => ({ id: trainee.id, role: "trainee" as const, name: trainee.name })),
    ];
  }
  if (session.role === "trainer") {
    return [
      ...roster.trainers.filter((trainer) => trainer.id !== session.userId).map((trainer) => ({ id: trainer.id, role: "trainer" as const, name: trainer.name })),
      ...roster.trainees.filter((trainee) => trainee.trainerId === session.userId).map((trainee) => ({ id: trainee.id, role: "trainee" as const, name: trainee.name })),
      { id: manager.id, role: "manager" as const, name: manager.name },
    ];
  }
  const trainee = roster.trainees.find((item) => item.id === session.userId);
  const partners: ChatPartner[] = [];
  if (trainee?.trainerId) {
    const trainer = roster.trainers.find((item) => item.id === trainee.trainerId);
    if (trainer) partners.push({ id: trainer.id, role: "trainer" as const, name: trainer.name });
  }
  partners.push({ id: manager.id, role: "manager" as const, name: manager.name });
  return partners;
}
