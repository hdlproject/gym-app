import type { V3bState } from "./domain.ts";

export const v3bSeed:V3bState={
  planAssignments:[
    {traineeId:"member_demo",source:"static",assignedBy:"trainer_maya",assignedAt:"2026-07-10T09:00:00+07:00"},
    {traineeId:"trainee_2",source:"static",assignedBy:"trainer_maya",assignedAt:"2026-07-10T09:05:00+07:00"},
    {traineeId:"trainee_3",source:"static",assignedBy:"trainer_maya",assignedAt:"2026-07-10T09:10:00+07:00"},
  ],
  experienceAssignments:[
    {traineeId:"member_demo",level:"Intermediate",assignedBy:"trainer_maya",assignedAt:"2026-07-10T09:00:00+07:00"},
    {traineeId:"trainee_2",level:"Advanced",assignedBy:"trainer_maya",assignedAt:"2026-07-10T09:05:00+07:00"},
    {traineeId:"trainee_3",level:"Beginner",assignedBy:"trainer_maya",assignedAt:"2026-07-10T09:10:00+07:00"},
  ],
  menus:[{
    id:"menu_seed_1",traineeId:"member_demo",traineeName:"Alex Rivera",requestedDurationMinutes:50,selectedMenuTitle:"Full Body Foundation",status:"approved",createdAt:"2026-07-12T09:00:00+07:00",reviewedAt:"2026-07-12T10:00:00+07:00",reviewedBy:"trainer_maya",rejectionReason:null,
    schemaVersion:"1.0",title:"Full Body Foundation",primaryPurpose:"Build strength",secondaryPurposes:[],estimatedDurationMinutes:48,
    exercises:[
      {order:1,exerciseId:"goblet_squat",sets:3,reps:[10,10,10],load:{method:"kilograms",valueKg:24,targetRpe:7},restSeconds:90,note:"Maintain stable depth and bracing"},
      {order:2,exerciseId:"lat_pulldown",sets:3,reps:[10,10,10],load:{method:"rpe",valueKg:null,targetRpe:7},restSeconds:75,note:"Control the return"},
      {order:3,exerciseId:"incline_walk",sets:2,reps:[10,10],load:{method:"bodyweight",valueKg:null,targetRpe:null},restSeconds:45,note:"Steady pace"},
    ],metadata:{source:"fallback",provider:"deterministic",model:"fallback-v1",promptVersion:"1.0",validatorVersion:"1.0",latencyMs:0,attempts:0,estimatedCostUsd:0},
  }],
  performanceRecords:[{
    id:"performance_seed_1",sessionId:"session_1",traineeId:"member_demo",recordedBy:"trainer_maya",recordedAt:"2026-07-16T09:00:00+07:00",experienceLevel:"Intermediate",performanceScore:7,exercises:[
      {exerciseId:"goblet_squat",setsCompleted:3,repsCompleted:[10,10,9],loadKg:24,completedPrescription:false,trainerNote:"Repeat this load before progressing"},
      {exerciseId:"lat_pulldown",setsCompleted:3,repsCompleted:[10,10,10],loadKg:32,completedPrescription:true,trainerNote:"Ready for a small progression"},
    ],
  }],
};
