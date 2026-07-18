import type { V2State } from "./domain";

export const v2Seed: V2State = {
  registrations: [
    { id: "reg_1", name: "Nadia Putri", phone: "+62 812 7744 1092", role: "trainee", submittedAt: "2026-07-16T08:42:00+07:00", status: "pending", detail: "Build muscle · Beginner" },
    { id: "reg_2", name: "Rafi Akbar", phone: "+62 811 2901 887", role: "trainer", submittedAt: "2026-07-16T07:20:00+07:00", status: "pending", detail: "Strength & conditioning · 6 years" },
    { id: "reg_3", name: "Citra Lestari", phone: "+62 878 1102 603", role: "trainee", submittedAt: "2026-07-15T17:05:00+07:00", status: "pending", detail: "Swimming performance · Intermediate" },
    { id: "reg_4", name: "Daniel Wong", phone: "+62 813 9033 421", role: "trainer", submittedAt: "2026-07-15T14:12:00+07:00", status: "pending", detail: "Combat sports · 4 years" },
  ],
  trainers: [
    { id: "trainer_maya", name: "Maya Kusuma", specialty: "Strength & mobility", activeTrainees: 4, capacity: 8 },
    { id: "trainer_bima", name: "Bima Pratama", specialty: "Football & conditioning", activeTrainees: 6, capacity: 8 },
    { id: "trainer_sari", name: "Sari Anindya", specialty: "Swimming & endurance", activeTrainees: 3, capacity: 7 },
  ],
  trainees: [
    { id: "member_demo", name: "Alex Rivera", initials: "AR", goals: ["Build strength"], completedSessions: 8, monthlyTarget: 12, weightKg: 74.8, trend: -1.6, trainerId: "trainer_maya", trainerName: "Maya Kusuma", lastSessionAt: "2026-07-15T18:00:00+07:00" },
    { id: "trainee_2", name: "Farhan Malik", initials: "FM", goals: ["Football performance", "Build strength"], completedSessions: 10, monthlyTarget: 16, weightKg: 69.4, trend: 0.5, trainerId: "trainer_maya", trainerName: "Maya Kusuma", lastSessionAt: "2026-07-14T10:00:00+07:00" },
    { id: "trainee_3", name: "Mira Tan", initials: "MT", goals: ["Lose weight"], completedSessions: 7, monthlyTarget: 12, weightKg: 62.1, trend: -2.2, trainerId: "trainer_maya", trainerName: "Maya Kusuma", lastSessionAt: "2026-07-13T09:00:00+07:00" },
    { id: "trainee_4", name: "Yusuf Hadi", initials: "YH", goals: ["Boxing", "Improve fitness"], completedSessions: 5, monthlyTarget: 16, weightKg: 78.2, trend: -0.8, trainerId: null, trainerName: null, lastSessionAt: "2026-07-10T17:00:00+07:00" },
  ],
  allocationRequests: [
    { id: "alloc_1", traineeId: "trainee_4", traineeName: "Yusuf Hadi", kind: "new", currentTrainerName: null, requestedAt: "2026-07-16T09:10:00+07:00", reason: "Wants guided boxing conditioning", status: "pending", allocatedTrainerId: null },
    { id: "alloc_2", traineeId: "trainee_2", traineeName: "Farhan Malik", kind: "change", currentTrainerName: "Maya Kusuma", requestedAt: "2026-07-15T16:30:00+07:00", reason: "Needs a football specialist", status: "pending", allocatedTrainerId: null },
    { id: "alloc_3", traineeId: "member_demo", traineeName: "Alex Rivera", kind: "change", currentTrainerName: "Maya Kusuma", requestedAt: "2026-07-14T11:00:00+07:00", reason: "Prefers morning availability", status: "pending", allocatedTrainerId: null },
  ],
  sessions: [
    { id: "session_1", traineeId: "member_demo", traineeName: "Alex Rivera", trainerId: "trainer_maya", startsAt: "2026-07-16T08:00:00+07:00", durationMinutes: 50, menuTitle: "Full Body Foundation", focus: "Squat technique & total-body strength", status: "completed" },
    { id: "session_2", traineeId: "trainee_2", traineeName: "Farhan Malik", trainerId: "trainer_maya", startsAt: "2026-07-16T10:00:00+07:00", durationMinutes: 45, menuTitle: "Football Strength & Power", focus: "Acceleration and lower-body power", status: "scheduled" },
    { id: "session_3", traineeId: "trainee_3", traineeName: "Mira Tan", trainerId: "trainer_maya", startsAt: "2026-07-16T14:30:00+07:00", durationMinutes: 45, menuTitle: "Metabolic Full Body", focus: "Sustainable conditioning", status: "scheduled" },
  ],
  availability: [
    { date: "2026-07-16", availableHours: [7,8,9,10,11,14,15,16,17,18] },
    { date: "2026-07-17", availableHours: [7,8,9,10,11,12,13,14,15] },
    { date: "2026-07-18", availableHours: [8,9,10,11,12,13,14] },
  ],
  activeCheckIn: null,
  checkInHistory: [
    { id:"checkin_seed_1", traineeId:"member_demo", sessionId:"session_seed_0", heightCm:175, weightKg:76.4, checkedInAt:"2026-06-11T08:00:00+07:00" },
    { id:"checkin_seed_2", traineeId:"member_demo", sessionId:"session_seed_1", heightCm:175, weightKg:75.9, checkedInAt:"2026-06-18T08:00:00+07:00" },
    { id:"checkin_seed_3", traineeId:"member_demo", sessionId:"session_seed_2", heightCm:175, weightKg:75.5, checkedInAt:"2026-06-25T08:00:00+07:00" },
    { id:"checkin_seed_4", traineeId:"member_demo", sessionId:"session_seed_3", heightCm:175, weightKg:75.1, checkedInAt:"2026-07-02T08:00:00+07:00" },
    { id:"checkin_seed_5", traineeId:"member_demo", sessionId:"session_seed_4", heightCm:175, weightKg:74.9, checkedInAt:"2026-07-09T08:00:00+07:00" },
    { id:"checkin_seed_6", traineeId:"member_demo", sessionId:"session_1", heightCm:175, weightKg:74.8, checkedInAt:"2026-07-16T08:00:00+07:00" },
  ],
};
