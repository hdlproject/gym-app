# V3B — Cloud Exercise Generator

## Status

Draft proposal for generating a structured exercise menu for one training
session by using a cloud AI model.

## Goal

Generate a personalized exercise menu that:

- Supports the trainee's 1–3 ordered training purposes
- Fits the session duration already stored in the trainee profile or booking
- Matches the trainee's experience level assigned by their trainer
- Uses the trainee's previous workout performance when prescribing progression
- Selects only exercises from the application's approved exercise catalog
- Returns structured output that can be validated by the application

## Scope

The generator creates the exercise menu for a single training session. It does
not decide which day the trainee should train or create the trainer booking
schedule.

All gym equipment is considered available. Equipment availability is therefore
not included in each generation request, but generated exercises must still
reference equipment and exercises that exist in the approved catalog.

## Non-goals

- Selecting training days or booking trainer slots
- Diagnosing injuries or medical conditions
- Personalizing around injuries, fatigue, or soreness in this version
- Generating exercises that do not exist in the approved catalog
- Allowing the AI model to define application safety limits
- Providing a general-purpose AI chat experience

Because injury information is outside the scope of this version, the generator
must only be used for trainees whom a trainer has cleared for regular training.
If a trainer knows that a trainee requires injury-specific or rehabilitation
programming, the trainer must create or adjust the menu manually.

## AI Model Integration

Use a cloud AI model through a configured API URL and API key.

- The API URL, API key, and model name must be configured on the server
- The API key must never be exposed to the browser
- The application must access the model through a provider-independent adapter
- The adapter must define request timeout, retry, and rate-limit behavior
- A provider or model can be replaced without changing the generator input and
  output contracts
- Requests and responses must not be logged with unnecessary personal data

## Generation Input

### Trainee profile

- Age
- Current height
- Current weight
- One to three ordered training purposes; the first purpose is primary
- Target sessions per week
- Experience level assigned by the trainer

The trainee cannot assign or change their own experience level. Supported levels
for the initial version are:

- Beginner
- Intermediate
- Advanced

The trainer can set an initial experience level before the trainee has any
submitted session assessment. After at least one assessment exists, the initial
assessment card becomes read-only and the trainee's current experience level can
only be updated through future saved session assessments.

### Session request

- Saved session duration from the trainee profile or next scheduled booking
- Current weekly plan
- Scheduled sessions and the next applicable training menu
- Assigned trainer, when available

The trainee does not complete a separate AI prompt, generation form, or plan
source control. The assigned trainer previews Manual or AI construction from
that trainee's management detail, then explicitly applies the plan source that
the trainee should see. The server assembles all relevant stored data when the
trainer generates an AI menu. The application must still enforce the accepted
duration range of 20–120 minutes.

### Previous workout performance

At the end of each trainer-led training session, the trainer can update the
trainee's current experience level and scores every prescribed exercise from
1–10. For each exercise, the trainer records only:

- Exercise identifier
- Exercise score
- Trainer note

The prescribed sets and repetitions are shown read-only from the saved plan and
cannot be changed from the scoring page. After submission, the complete
assessment card is read-only and cannot be edited or submitted again.

The trainee cannot check out the session. Finishing the workout marks it as
awaiting assessment. The trainer's successful Save assessment action is the
authoritative session completion event: it stores the assessment, completes the
session, and clears the trainee's active check-in in both portals.

Saved assessment results are displayed from the same record in both the
trainer's trainee-progress management page and the trainee's Progress page.

The generator receives the most relevant recent performance records when they
exist. For the first AI-generated plan, previous performance may be empty and
the generator must avoid prescribing exact loads without history. It should
prefer recent records for the same exercise and may also use records for closely
related exercises defined by the exercise catalog.

### Example input

```json
{
  "schemaVersion": "1.0",
  "trainee": {
    "age": 29,
    "heightCm": 175,
    "weightKg": 74.8,
    "experienceLevel": "Intermediate",
    "targetSessionsPerWeek": 3,
    "purposes": [
      "Build strength",
      "Football performance"
    ]
  },
  "session": {
    "durationMinutes": 50,
    "selectedMenuTitle": "Lower Body Strength",
    "weeklyPlan": ["Upper Body Strength", "Lower Body Strength"],
    "scheduledSessions": ["2026-07-18T09:00:00+07:00"]
  },
  "trainer": {
    "id": "trainer_maya",
    "name": "Maya Chen"
  },
  "previousPerformance": [
    {
      "exerciseId": "goblet_squat",
      "prescribedSets": 3,
      "prescribedReps": [10, 10, 10],
      "prescribedLoadKg": 24,
      "score": 7,
      "trainerNote": "Form remained stable; repeat before increasing load"
    }
  ]
}
```

## Generation Output

The model must return JSON matching a versioned schema. Free-form text outside
the schema must be rejected.

The generated session must contain:

- Session title and purpose coverage
- Estimated total duration
- Ordered exercise list
- Number of sets
- Repetitions for each set
- Load prescription
- Rest duration
- Short execution or trainer note when relevant

Every exercise and equipment reference must use an identifier from the approved
exercise catalog.

### Load prescription

The generator must not invent an exact load when there is insufficient
performance history.

- If reliable history exists, it may prescribe an exact load in kilograms within
  the application's permitted progression limit
- If history is insufficient, it must prescribe effort using RPE or repetitions
  in reserve and leave the final kilogram selection to the trainee and trainer
- Body weight may be used as the load method for body-weight exercises
- The model cannot override maximum progression rules defined by the application

### Example output

```json
{
  "schemaVersion": "1.0",
  "title": "Lower Body Strength",
  "primaryPurpose": "Build strength",
  "secondaryPurposes": [
    "Football performance"
  ],
  "estimatedDurationMinutes": 50,
  "exercises": [
    {
      "order": 1,
      "exerciseId": "goblet_squat",
      "sets": 3,
      "reps": [10, 10, 10],
      "load": {
        "method": "kilograms",
        "value": 24,
        "targetRpe": 7
      },
      "restSeconds": 90,
      "note": "Keep the same load until all repetitions are completed with stable form"
    }
  ]
}
```

## Responsibility Boundaries

### Application code

Application code owns:

- Exercise catalog eligibility
- Valid experience-level values
- Session-duration limits
- Minimum and maximum sets and repetitions
- Load and volume progression limits
- Duplicate exercise checks
- Purpose coverage checks
- Estimated-duration validation
- Input and output schema validation
- Deciding whether a generated menu can be published

The AI model cannot override these rules.

### AI model

The model may:

- Select and order eligible exercises
- Blend up to three ordered training purposes
- Select sets and repetitions within supplied limits
- Suggest load based on validated previous performance
- Allocate exercises within the requested session duration
- Provide concise execution and progression notes

The model must not invent exercise identifiers, equipment identifiers, trainee
performance, or medical information.

## Generation Workflow

1. The trainer opens a trainee in Trainee Management, opens the Plan tab, and
   chooses AI plan construction. There is no separate AI exercise-menu page.
2. The application automatically loads the selected trainee's profile, purposes,
   weekly plan, session duration, schedule, assigned trainer, and experience
   level from the trainer's initial assessment or latest session assessment.
3. The application loads recent performance entered by the trainer when it
   exists. No extra
   trainee input is requested.
4. The application queries the approved exercise catalog and calculates hard
   volume, load, progression, and duration limits.
5. The server sends structured input, eligible exercise identifiers, and hard
   limits to the cloud model.
6. The model returns schema-constrained JSON.
7. The application validates identifiers, volume, load progression, purpose
   coverage, and estimated duration.
8. If validation fails, the application retries once with the validation errors.
9. If the retry fails, generation fails and the trainer must retry later or
   create the menu manually.
10. A valid generated menu is stored with its input snapshot and generation
    metadata.

## Save and Publication

During the initial release, a generated AI menu is saved immediately after it
passes application validation. No separate AI Save plan button is required.

The trainer can:

- Regenerate the AI menu if the result is not acceptable

AI-generated plans are read-only in this version. Trainer-authored changes
belong in the manual plan path, while AI regeneration replaces only the saved AI
plan for that trainee.

## Stored Generation Metadata

Store:

- Input snapshot
- Generated output
- Final trainer-saved output
- Model provider and model version
- Prompt version
- Input/output schema version
- Validator version and validation results
- Generation latency
- Estimated generation cost
- Creation and trainer-save timestamps

## Failure Handling

- Reject requests with missing or invalid trainer-assigned experience
- Reject session durations outside the configured range
- Reject model responses that are not valid JSON
- Reject unknown exercise or equipment identifiers
- Reject loads or volume outside application limits
- Retry a validation failure at most once
- Show an error when the provider is unavailable, out of credit, rate-limited,
  or the retry fails
- Show a clear non-technical error to the trainee

## Acceptance Criteria

Hard requirements:

- 100% schema-valid published output
- 100% valid exercise and equipment identifiers
- 100% compliance with configured volume, duration, and progression limits
- No exact load generated without sufficient performance history
- No generated menu published unless it passes application validation
- Pay no more than the configured cost limit per accepted generation

Quality metrics:

- Trainer regeneration rate
- Percentage of menus completed by trainees
- Purpose coverage
- Difference between prescribed and completed sets, repetitions, and load
- Generation latency
- Cost per generated menu

## Future Scope

- Injury- and limitation-aware generation
- Fatigue, soreness, and readiness input
- Equipment availability per gym branch
- Automatic progression after the generator meets safety and quality thresholds
- Fine-tuning using trainer-saved menus and trainer corrections

## Extra UI
Some UI improvements are necessary to provide the input data for the AI
### Trainer
- In the trainee Plan tab, the trainer can set or update the trainee's initial
  experience level before any submitted session assessment exists. This enables
  first-plan AI generation while previous performance is still empty. Once a
  session assessment exists, the initial assessment card is read-only.
- Trainee items show in-progress or awaiting-assessment training. The trainer can
  set experience and one score and note per exercise. Prescribed sets and
  repetitions are read-only. Saving the assessment completes the trainee
  check-in, and the submitted card becomes read-only.
- Manual Plan management has one page-level mode at a time. In read-only mode,
  all saved plan items are shown as read-only cards and the primary action is
  Edit plan. In edit mode, every plan item becomes editable together, including
  the plan item title. New plan appends a blank editable plan item without
  replacing existing items, Add exercise adds a blank exercise row to a plan
  item, and one Save plan button publishes the whole manual plan before returning
  the page to read-only mode. Completely blank new plan items or exercise rows
  are discarded on save. Partially filled plan items or exercise rows must show a
  validation error and remain editable.
- Each trainee detail contains Plan management in its Plan tab for manual or AI
  construction; AI menus are not centralized in separate navigation.
- AI Plan management is read-only after generation. The trainer cannot edit
  generated exercises. Generated AI plans are saved immediately after successful
  validation. Regenerating clears the existing saved AI plan for that trainee
  first, then creates a replacement saved AI plan.
- The trainer can toggle Manual or AI in the Plan tab to preview that
  construction area without changing the trainee-facing plan source. A separate
  Apply plan source button persists the selected source. If AI is applied before
  a saved AI plan exists, the trainee sees no AI-generated plan until generation
  succeeds.
- Trainee detail is separated into Overview, Plan, and Performance tabs within
  the same page.
### Trainee
- Trainee can input target number of sessions per week and its training duration in the build plan pop up
- The trainee Plan page shows only the source assigned by the trainer and does
  not provide Manual/AI controls.
