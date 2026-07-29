export function audienceIncludes(role: "trainer" | "trainee", audience: "all" | "trainers" | "trainees"): boolean {
  if (audience === "all") return true;
  return audience === (role === "trainer" ? "trainers" : "trainees");
}
