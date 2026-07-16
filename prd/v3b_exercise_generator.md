# V3B — Cloud Exercise Generator

## Status

Draft proposal for generating a structured exercise menu for one training
session by using a cloud AI model.

## Goal

Generate a personalized exercise menu that:

- Supports the trainee's 1–3 ordered training purposes
- Fits the session duration entered by the trainee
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

- Current height
- Current weight
- One to three ordered training purposes; the first purpose is primary
- Experience level assigned by the trainer

The trainee cannot assign or change their own experience level. Supported levels
for the initial version are:

- Beginner
- Intermediate
- Advanced

### Session request

- Session duration in minutes, entered by the trainee
- Optional training menu selected from the trainee's plan

The application must configure an accepted duration range. The initial
recommended range is 20–120 minutes.

### Previous workout performance

After each trainer-led training session, the trainer records performance for
every exercise:

- Exercise identifier
- Sets completed
- Repetitions completed per set
- Load used in kilograms, where applicable
- Whether the prescribed work was completed
- Optional trainer note

The generator receives the most relevant recent performance records. It should
prefer recent records for the same exercise and may also use records for closely
related exercises defined by the exercise catalog.

### Example input

```json
{
  "schemaVersion": "1.0",
  "trainee": {
    "heightCm": 175,
    "weightKg": 74.8,
    "experienceLevel": "Intermediate",
    "purposes": [
      "Build strength",
      "Football performance"
    ]
  },
  "session": {
    "durationMinutes": 50,
    "selectedMenuTitle": "Lower Body Strength"
  },
  "previousPerformance": [
    {
      "exerciseId": "goblet_squat",
      "setsCompleted": 3,
      "repsCompleted": [10, 10, 9],
      "loadKg": 24,
      "completedPrescription": false,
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

1. The trainee selects a training menu and enters the session duration.
2. The application loads the trainee's purposes and trainer-assigned experience
   level.
3. The application loads recent performance entered by the trainer.
4. The application queries the approved exercise catalog and calculates hard
   volume, load, progression, and duration limits.
5. The server sends structured input, eligible exercise identifiers, and hard
   limits to the cloud model.
6. The model returns schema-constrained JSON.
7. The application validates identifiers, volume, load progression, purpose
   coverage, and estimated duration.
8. If validation fails, the application retries once with the validation errors.
9. If the retry fails, the application uses a deterministic fallback menu or
   requires the trainer to create the menu manually.
10. A valid generated menu is stored with its input snapshot and generation
    metadata.

## Review and Publication

During the initial release, a generated menu must be reviewed and approved by a
trainer before it becomes available to the trainee.

The trainer can:

- Approve the generated menu without changes
- Edit exercises, sets, repetitions, load, rest, or notes
- Reject the menu and provide a reason

Trainer changes must be stored so they can be used to evaluate and improve the
generator later.

## Stored Generation Metadata

Store:

- Input snapshot
- Generated output
- Final trainer-approved output
- Model provider and model version
- Prompt version
- Input/output schema version
- Validator version and validation results
- Generation latency
- Estimated generation cost
- Creation, review, and approval timestamps

## Failure Handling

- Reject requests with missing or invalid trainer-assigned experience
- Reject session durations outside the configured range
- Reject model responses that are not valid JSON
- Reject unknown exercise or equipment identifiers
- Reject loads or volume outside application limits
- Retry a validation failure at most once
- Use a deterministic fallback or trainer-created menu when the provider is
  unavailable or the retry fails
- Show a clear non-technical error to the trainee

## Acceptance Criteria

Hard requirements:

- 100% schema-valid published output
- 100% valid exercise and equipment identifiers
- 100% compliance with configured volume, duration, and progression limits
- No exact load generated without sufficient performance history
- No generated menu published without trainer approval during the initial release
- Pay no more than the configured cost limit per accepted generation

Quality metrics:

- Trainer approval rate
- Average number of trainer edits per menu
- Percentage of menus completed by trainees
- Purpose coverage
- Difference between prescribed and completed sets, repetitions, and load
- Generation latency
- Cost per trainer-approved menu

## Future Scope

- Injury- and limitation-aware generation
- Fatigue, soreness, and readiness input
- Equipment availability per gym branch
- Automatic progression after the generator meets safety and quality thresholds
- Fine-tuning using trainer-approved menus and trainer corrections
