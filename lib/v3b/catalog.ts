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
];

export function eligibleExercises(purposes:string[], level:ExperienceLevel) {
  return exerciseCatalog.filter((exercise)=>rank[exercise.minExperience]<=rank[level]&&exercise.purposes.some((purpose)=>purposes.includes(purpose)));
}
