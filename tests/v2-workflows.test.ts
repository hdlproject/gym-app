import assert from "node:assert/strict";
import test from "node:test";
import { v2Repository } from "../lib/v2/repository.ts";
import { v2ActionSchema } from "../lib/v2/validation.ts";

const skip = process.env.DATABASE_URL ? false : "requires DATABASE_URL";

test("manager, trainer, and trainee workflows share operational state", { skip }, async () => {
  const manager = await v2Repository.dashboard("manager");
  assert.equal(manager.role, "manager");
  assert.ok(manager.summary.pendingTrainees > 0);
  assert.ok(manager.summary.changeRequests > 0);

  const trainee = await v2Repository.dashboard("trainee");
  assert.equal(trainee.role, "trainee");
  assert.equal(trainee.trainee.trainerName, "Maya Kusuma");
  assert.ok(trainee.sessions.every((session) => session.traineeId === trainee.trainee.id));
  assert.ok(trainee.trainerAvailability.length > 0);

  const reviewed = await v2Repository.act({ action: "reviewRegistration", id: "reg_1", decision: "approved" });
  assert.equal(reviewed.registrations.find((item) => item.id === "reg_1")?.status, "approved");

  const allocated = await v2Repository.act({ action: "reviewAllocation", id: "alloc_1", decision: "approved", trainerId: "trainer_bima" });
  assert.equal(allocated.trainees.find((item) => item.id === "trainee_4")?.trainerId, "trainer_bima");

  await v2Repository.act({ action: "bookTrainerSlot", trainerId: "trainer_maya", date: "2026-07-18", hour: 10, menuTitle: "Full Body Foundation" });
  const checkedIn = await v2Repository.act({ action: "checkIn", heightCm: 175, weightKg: 74.8 });
  assert.equal(checkedIn.activeCheckIn?.traineeId, "member_demo");
  assert.ok(checkedIn.checkInHistory.some((item) => item.id === checkedIn.activeCheckIn?.id && item.weightKg === 74.8));
  const finished = await v2Repository.act({ action: "finishWorkout" });
  assert.ok(finished.activeCheckIn?.workoutFinishedAt);
  assert.equal(await v2Repository.completeSessionFromPerformance("member_demo",finished.activeCheckIn!.sessionId!),true);
  assert.equal((await v2Repository.dashboard("trainee")).activeCheckIn, null);
});

test("v2 action validation rejects incomplete allocation and invalid measurements", () => {
  assert.equal(v2ActionSchema.safeParse({ action: "reviewAllocation", id: "alloc_1", decision: "approved" }).success, false);
  assert.equal(v2ActionSchema.safeParse({ action: "checkIn", heightCm: 40, weightKg: 10 }).success, false);
  assert.equal(v2ActionSchema.safeParse({ action: "checkOut" }).success, false);
});

test("trainer can toggle arbitrary hours but cannot block or double-book occupied slots", { skip }, async () => {
  const saved = await v2Repository.act({ action: "saveAvailability", days: [{ date: "2026-07-17", availableHours: [8, 9, 10] }] });
  assert.deepEqual(saved.availability.find((item) => item.date === "2026-07-17")?.availableHours, [8, 9, 10]);

  await assert.rejects(
    v2Repository.act({ action: "saveAvailability", days: [{ date: "2026-07-16", availableHours: [7, 9, 11] }] }),
    /Booked hours/,
  );

  const booked = await v2Repository.act({ action: "bookTrainerSlot", trainerId: "trainer_maya", date: "2026-07-17", hour: 9, menuTitle: "Technique & form" });
  assert.ok(booked.sessions.some((item) => item.startsAt.startsWith("2026-07-17T09:00")));
  await assert.rejects(
    v2Repository.act({ action: "bookTrainerSlot", trainerId: "trainer_maya", date: "2026-07-17", hour: 9, menuTitle: "Another session" }),
    /not available/,
  );
  await assert.rejects(
    v2Repository.act({ action: "bookTrainerSlot", trainerId: "trainer_maya", date: "2026-07-17", hour: 11, menuTitle: "Closed hour" }),
    /not available/,
  );
});
