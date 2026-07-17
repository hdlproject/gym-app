import type { DashboardData } from "@/lib/domain";

export const dashboardSeed: DashboardData = {
  member: {
    id: "member_demo",
    name: "Alex Rivera",
    phone: "+62 812 3456 7890",
    age: 28,
    weightKg: 74.8,
    heightCm: 175,
    experience: "Beginner",
    goals: ["Build strength"],
    targetSessionsPerWeek: 3,
    sessionDurationMinutes: 50,
  },
  completedSessions: 2,
  weeklyTarget: 3,
  programWeek: 3,
  programLength: 12,
  weeklyPlan: [
    { title: "Upper Body Strength", focus: "Chest, back & shoulders", durationMinutes: 42 },
    { title: "Lower Body Strength", focus: "Squat, hinge & core", durationMinutes: 45 },
    { title: "Full Body Foundation", focus: "Strength & technique", durationMinutes: 48 },
  ],
  workout: {
    id: "workout_foundation",
    title: "Full Body Foundation",
    durationMinutes: 48,
    scheduledAt: "2026-07-18T10:00:00+07:00",
    exercises: [
      { id: "squat", name: "Barbell Squat", type: "STRENGTH", description: "Brace your core, sit your hips back, and keep your knees tracking over your toes. Drive through your whole foot to stand.", sets: 3, reps: "8", rest: "90s", equipment: "Barbell · Squat rack", image: "/exercises/barbell-squat.png", primaryMuscles: ["Quadriceps", "Glutes"], secondaryMuscles: ["Hamstrings", "Core"] },
      { id: "pulldown", name: "Lat Pulldown", type: "STRENGTH", description: "Sit tall and draw your shoulders down. Pull the bar toward your upper chest, leading with your elbows, then return with control.", sets: 3, reps: "10", rest: "75s", equipment: "Cable machine · Wide-grip bar", image: "/exercises/lat-pulldown.png", primaryMuscles: ["Latissimus dorsi"], secondaryMuscles: ["Biceps", "Rear deltoids"] },
      { id: "walk", name: "Incline Walk", type: "CARDIO FINISHER", description: "Walk tall with a light grip and steady breathing. Keep your stride natural as the incline raises your heart rate.", sets: 1, reps: "12 min", rest: "—", equipment: "Treadmill · 6% incline", image: "/exercises/incline-walk.png", primaryMuscles: ["Calves", "Glutes"], secondaryMuscles: ["Quadriceps", "Core"] },
    ],
  },
};
