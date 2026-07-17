import assert from "node:assert/strict";
import test from "node:test";
import { dashboardSeed } from "../lib/data/seed.ts";
import { getTrainingGoal, personalizeDashboard, TRAINING_GOALS } from "../lib/training/catalog.ts";

test("offers a broad mix of outcomes and sports", () => {
  assert.equal(TRAINING_GOALS.length, 13);
  for (const goal of ["Football performance", "Swimming performance", "Boxing", "Muay Thai", "Badminton", "Tennis", "Padel"]) {
    assert.ok(TRAINING_GOALS.some((item) => item.value === goal), `${goal} is missing`);
  }
});

test("personalizes frequency and sessions for the selected purpose", () => {
  const football = personalizeDashboard(dashboardSeed, ["Football performance"]);
  const swimming = personalizeDashboard(dashboardSeed, ["Swimming performance"]);

  assert.equal(football.weeklyTarget, getTrainingGoal("Football performance").weeklyTarget);
  assert.equal(football.workout.title, "Football Strength & Power");
  assert.match(football.weeklyPlan[0].title, /Acceleration/);
  assert.equal(swimming.workout.title, "Swimmer Dryland Strength");
  assert.match(swimming.weeklyPlan[0].title, /Technique/);
  assert.notDeepEqual(football.weeklyPlan, swimming.weeklyPlan);
});

test("blends one to three ordered purposes into a bounded weekly plan", () => {
  const single = personalizeDashboard(dashboardSeed, ["Swimming performance"]);
  const double = personalizeDashboard(dashboardSeed, ["Football performance", "Build strength"]);
  const triple = personalizeDashboard(dashboardSeed, ["Boxing", "Running & endurance", "Mobility & recovery"]);

  assert.deepEqual(single.member.goals, ["Swimming performance"]);
  assert.equal(double.weeklyPlan.length, 4);
  assert.deepEqual(double.member.goals, ["Football performance", "Build strength"]);
  assert.equal(double.workout.title, "Football Strength & Power");
  assert.equal(triple.weeklyPlan.length, 5);
  assert.deepEqual(triple.member.goals, ["Boxing", "Running & endurance", "Mobility & recovery"]);
});

test("every purpose supplies one session per weekly target", () => {
  for (const goal of TRAINING_GOALS) {
    assert.equal(goal.sessions.length, goal.weeklyTarget, goal.value);
  }
});

test("uses trainee-entered weekly target and session duration when building a plan", () => {
  const dashboard=personalizeDashboard(dashboardSeed,["Build strength"],{targetSessionsPerWeek:5,sessionDurationMinutes:60});
  assert.equal(dashboard.weeklyTarget,5);
  assert.equal(dashboard.weeklyPlan.length,5);
  assert.ok(dashboard.weeklyPlan.every((session)=>session.durationMinutes===60));
  assert.equal(dashboard.workout.durationMinutes,60);
});
