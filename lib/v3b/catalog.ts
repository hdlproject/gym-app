import type { ExerciseCatalogItem, ExperienceLevel } from "./domain.ts";

const rank: Record<ExperienceLevel, number> = { Beginner: 0, Intermediate: 1, Advanced: 2 };

export const exerciseCatalog: ExerciseCatalogItem[] = [
  { id:"goblet_squat", name:"Goblet Squat", imagePath:"/exercises/goblet-squat.png", equipmentId:"dumbbell", purposes:["Build strength","Build muscle","Football performance","Improve fitness"], minExperience:"Beginner", defaultRestSeconds:90 },
  { id:"barbell_squat", name:"Barbell Back Squat", imagePath:"/exercises/barbell-squat.png", equipmentId:"barbell", purposes:["Build strength","Build muscle","Football performance"], minExperience:"Intermediate", defaultRestSeconds:120 },
  { id:"romanian_deadlift", name:"Romanian Deadlift", imagePath:"/exercises/romanian-deadlift.png", equipmentId:"barbell", purposes:["Build strength","Build muscle","Football performance"], minExperience:"Beginner", defaultRestSeconds:90 },
  { id:"lat_pulldown", name:"Lat Pulldown", imagePath:"/exercises/lat-pulldown.png", equipmentId:"cable_machine", purposes:["Build strength","Build muscle","Improve fitness","Swimming performance"], minExperience:"Beginner", defaultRestSeconds:75 },
  { id:"dumbbell_press", name:"Dumbbell Bench Press", imagePath:"/exercises/dumbbell-bench-press.png", equipmentId:"dumbbell", purposes:["Build strength","Build muscle","Boxing","Muay Thai"], minExperience:"Beginner", defaultRestSeconds:90 },
  { id:"cable_row", name:"Seated Cable Row", imagePath:"/exercises/seated-cable-row.png", equipmentId:"cable_machine", purposes:["Build strength","Build muscle","Swimming performance","Improve fitness"], minExperience:"Beginner", defaultRestSeconds:75 },
  { id:"sled_push", name:"Sled Push", imagePath:"/exercises/sled-push.png", equipmentId:"sled", purposes:["Football performance","Improve fitness","Lose weight"], minExperience:"Intermediate", defaultRestSeconds:90 },
  { id:"incline_walk", name:"Incline Treadmill Walk", imagePath:"/exercises/incline-walk.png", equipmentId:"treadmill", purposes:["Lose weight","Improve fitness","Running & endurance","Mobility & recovery"], minExperience:"Beginner", defaultRestSeconds:45 },
  { id:"bike_intervals", name:"Stationary Bike Intervals", imagePath:"/exercises/stationary-bike-intervals.png", equipmentId:"stationary_bike", purposes:["Lose weight","Improve fitness","Running & endurance","Football performance"], minExperience:"Beginner", defaultRestSeconds:60 },
  { id:"medicine_ball_throw", name:"Medicine Ball Rotational Throw", imagePath:"/exercises/medicine-ball-rotational-throw.png", equipmentId:"medicine_ball", purposes:["Football performance","Boxing","Muay Thai","Tennis","Padel","Badminton"], minExperience:"Intermediate", defaultRestSeconds:60 },
  { id:"cable_rotation", name:"Cable Rotation", imagePath:"/exercises/cable-rotation.png", equipmentId:"cable_machine", purposes:["Tennis","Padel","Badminton","Boxing","Muay Thai","Football performance"], minExperience:"Beginner", defaultRestSeconds:60 },
  { id:"mobility_flow", name:"Full Body Mobility Flow", imagePath:"/exercises/full-body-mobility-flow.png", equipmentId:"mat", purposes:["Mobility & recovery","Improve fitness","Swimming performance","Running & endurance"], minExperience:"Beginner", defaultRestSeconds:30 },
  { id:"barbell_bench_press", name:"Barbell Bench Press", imagePath:"/exercises/barbell-bench-press.png", equipmentId:"barbell", purposes:["Build strength","Build muscle"], minExperience:"Intermediate", defaultRestSeconds:120 },
  { id:"barbell_deadlift", name:"Barbell Deadlift", imagePath:"/exercises/barbell-deadlift.png", equipmentId:"barbell", purposes:["Build strength","Build muscle","Football performance"], minExperience:"Advanced", defaultRestSeconds:150 },
  { id:"overhead_press", name:"Overhead Press", imagePath:"/exercises/overhead-press.png", equipmentId:"barbell", purposes:["Build strength","Build muscle","Boxing","Muay Thai"], minExperience:"Intermediate", defaultRestSeconds:120 },
  { id:"dumbbell_row", name:"Dumbbell Row", imagePath:"/exercises/dumbbell-row.png", equipmentId:"dumbbell", purposes:["Build strength","Build muscle","Swimming performance"], minExperience:"Beginner", defaultRestSeconds:75 },
  { id:"dumbbell_lunge", name:"Dumbbell Lunge", imagePath:"/exercises/dumbbell-lunge.png", equipmentId:"dumbbell", purposes:["Build strength","Football performance","Mobility & recovery"], minExperience:"Beginner", defaultRestSeconds:60 },
  { id:"dumbbell_shoulder_press", name:"Dumbbell Shoulder Press", imagePath:"/exercises/dumbbell-shoulder-press.png", equipmentId:"dumbbell", purposes:["Build muscle","Boxing","Muay Thai","Tennis","Padel","Badminton"], minExperience:"Beginner", defaultRestSeconds:90 },
  { id:"cable_face_pull", name:"Cable Face Pull", imagePath:"/exercises/cable-face-pull.png", equipmentId:"cable_machine", purposes:["Build muscle","Swimming performance","Mobility & recovery"], minExperience:"Beginner", defaultRestSeconds:60 },
  { id:"cable_tricep_pushdown", name:"Cable Tricep Pushdown", imagePath:"/exercises/cable-tricep-pushdown.png", equipmentId:"cable_machine", purposes:["Build muscle"], minExperience:"Beginner", defaultRestSeconds:60 },
  { id:"cable_woodchop", name:"Cable Woodchop", imagePath:"/exercises/cable-woodchop.png", equipmentId:"cable_machine", purposes:["Football performance","Tennis","Padel","Badminton"], minExperience:"Intermediate", defaultRestSeconds:60 },
  { id:"push_up", name:"Push-Up", imagePath:"/exercises/push-up.png", equipmentId:"bodyweight", purposes:["Build strength","Build muscle","Improve fitness"], minExperience:"Beginner", defaultRestSeconds:45 },
  { id:"plank", name:"Plank", imagePath:"/exercises/plank.png", equipmentId:"bodyweight", purposes:["Improve fitness","Mobility & recovery"], minExperience:"Beginner", defaultRestSeconds:30 },
  { id:"burpee", name:"Burpee", imagePath:"/exercises/burpee.png", equipmentId:"bodyweight", purposes:["Lose weight","Improve fitness","Football performance"], minExperience:"Beginner", defaultRestSeconds:45 },
  { id:"jump_rope", name:"Jump Rope", imagePath:"/exercises/jump-rope.png", equipmentId:"bodyweight", purposes:["Boxing","Muay Thai","Lose weight","Running & endurance"], minExperience:"Beginner", defaultRestSeconds:45 },
  { id:"dead_bug", name:"Dead Bug", imagePath:"/exercises/dead-bug.png", equipmentId:"mat", purposes:["Mobility & recovery","Improve fitness"], minExperience:"Beginner", defaultRestSeconds:30 },
  { id:"foam_roll_flow", name:"Foam Roll Flow", imagePath:"/exercises/foam-roll-flow.png", equipmentId:"mat", purposes:["Mobility & recovery"], minExperience:"Beginner", defaultRestSeconds:20 },
  { id:"reverse_sled_drag", name:"Reverse Sled Drag", imagePath:"/exercises/reverse-sled-drag.png", equipmentId:"sled", purposes:["Football performance","Lose weight"], minExperience:"Intermediate", defaultRestSeconds:90 },
  { id:"hill_sprints", name:"Hill Sprints", imagePath:"/exercises/hill-sprints.png", equipmentId:"treadmill", purposes:["Running & endurance","Football performance"], minExperience:"Intermediate", defaultRestSeconds:90 },
  { id:"medicine_ball_slam", name:"Medicine Ball Slam", imagePath:"/exercises/medicine-ball-slam.png", equipmentId:"medicine_ball", purposes:["Boxing","Muay Thai","Lose weight","Improve fitness"], minExperience:"Beginner", defaultRestSeconds:60 },
  { id:"leg_press", name:"Leg Press", imagePath:"/exercises/leg-press.png", equipmentId:"leg_press_machine", purposes:["Build strength","Build muscle","Football performance"], minExperience:"Beginner", defaultRestSeconds:90 },
  { id:"leg_extension", name:"Leg Extension", imagePath:"/exercises/leg-extension.png", equipmentId:"leg_extension_machine", purposes:["Build muscle","Build strength","Football performance"], minExperience:"Beginner", defaultRestSeconds:60 },
  { id:"lying_leg_curl", name:"Lying Leg Curl", imagePath:"/exercises/lying-leg-curl.png", equipmentId:"leg_curl_machine", purposes:["Build muscle","Build strength","Football performance","Running & endurance"], minExperience:"Beginner", defaultRestSeconds:60 },
  { id:"standing_calf_raise", name:"Standing Calf Raise", imagePath:"/exercises/standing-calf-raise.png", equipmentId:"calf_raise_machine", purposes:["Build muscle","Running & endurance","Football performance","Improve fitness"], minExperience:"Beginner", defaultRestSeconds:45 },
  { id:"pull_up", name:"Pull-Up", imagePath:"/exercises/pull-up.png", equipmentId:"pull_up_bar", purposes:["Build strength","Build muscle","Swimming performance"], minExperience:"Intermediate", defaultRestSeconds:90 },
  { id:"dumbbell_biceps_curl", name:"Dumbbell Biceps Curl", imagePath:"/exercises/dumbbell-biceps-curl.png", equipmentId:"dumbbell", purposes:["Build muscle","Build strength"], minExperience:"Beginner", defaultRestSeconds:60 },
  { id:"dumbbell_lateral_raise", name:"Dumbbell Lateral Raise", imagePath:"/exercises/dumbbell-lateral-raise.png", equipmentId:"dumbbell", purposes:["Build muscle","Boxing","Muay Thai","Swimming performance"], minExperience:"Beginner", defaultRestSeconds:60 },
  { id:"barbell_hip_thrust", name:"Barbell Hip Thrust", imagePath:"/exercises/barbell-hip-thrust.png", equipmentId:"barbell", purposes:["Build strength","Build muscle","Football performance"], minExperience:"Beginner", defaultRestSeconds:90 },
];

export function eligibleExercises(purposes:string[], level:ExperienceLevel) {
  return exerciseCatalog.filter((exercise)=>rank[exercise.minExperience]<=rank[level]&&exercise.purposes.some((purpose)=>purposes.includes(purpose)));
}
