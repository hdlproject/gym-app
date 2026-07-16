# V3 — Specialized Exercise and Training Plan Generator

## Status

Draft proposal for a future release. This document defines the recommended
architecture and safety boundaries; it does not authorize automatic publishing
of AI-generated plans until the evaluation criteria are met.

## Problem

The application currently generates personalized schedules from deterministic
templates. As the exercise catalog, supported sports, member conditions, and
combinations of 1–3 purposes grow, maintaining every possible plan manually will
become expensive and inflexible.

The application needs a specialized AI capability that can assemble a coherent
weekly plan from an approved exercise catalog. It does not need the breadth or
open-ended behavior of a general chatbot.

## Goal

Generate safe, structured, and explainable training plans that:

- Blend 1–3 ordered member purposes, treating the first as primary
- Respect experience, body condition, availability, equipment, and limitations
- Select only exercises that exist in the approved catalog
- Balance exercise order, training volume, recovery, and weekly scheduling
- Produce machine-validated output that can be reviewed or published
- Improve over time using trainer-approved plans and trainer corrections

## Non-goals

- Diagnosing injuries or medical conditions
- Replacing medical professionals, physiotherapists, or certified trainers
- Generating exercises or equipment that are not in the application database
- Allowing unrestricted conversational or general-purpose model behavior
- Letting the model define hard safety limits
- Automatically publishing plans before safety evaluation is complete

## Recommended Model

Use an open-weight, instruction-tuned small language model specialized through
LoRA or QLoRA fine-tuning.

Initial recommendation: **Gemma 4 E4B Instruct**.

Reasons:

- Small enough for efficient dedicated inference
- Designed for task-specific fine-tuning
- Supports structured agent and function-calling workflows
- Can be self-hosted, avoiding dependency on a general-purpose chat API
- Keeps the option to deploy on managed infrastructure during early adoption

Serve the fine-tuned model through **vLLM** with JSON-schema-constrained output.
The model may be replaced if another small model performs better on the product's
domain evaluation set; the generator interface must remain provider-independent.

References:

- [Gemma 4](https://deepmind.google/models/gemma/gemma-4/)
- [Gemma fine-tuning guide](https://ai.google.dev/gemma/docs/tune?hl=en)
- [vLLM structured outputs](https://docs.vllm.ai/en/v0.12.0/features/structured_outputs/)
- [ACSM position stands](https://acsm.org/education-resources/pronouncements-scientific-communications/position-stands/)

## System Architecture

```text
Member profile and selected purposes
                 │
                 ▼
Deterministic eligibility and safety filters
                 │
                 ▼
Approved candidate exercise IDs from database
                 │
                 ▼
Fine-tuned specialized planning model
                 │
                 ▼
Strict TrainingPlan JSON
                 │
                 ▼
Schema, volume, safety, and schedule validator
                 │
          ┌──────┴──────┐
          ▼             ▼
    Valid plan      Invalid plan
          │             │
          ▼             ▼
 Review/publish   Retry once, then use fallback
```

## Responsibility Boundaries

### Deterministic application code

Application code must own:

- Injury, limitation, and contraindication exclusions
- Age and health-related escalation rules
- Exercise eligibility
- Equipment and facility availability
- Minimum and maximum volume
- Maximum weekly frequency
- Required rest and recovery periods
- Scheduling conflicts
- Progression limits
- Duplicate exercise and muscle-group overload checks
- Output schema validation
- Deciding whether a plan can be published

These rules should be based on recognized exercise-prescription guidance and
reviewed by qualified trainers. The model cannot override them.

### Specialized planning model

The model may:

- Blend compatible sessions for 1–3 purposes
- Rank eligible exercises for the member
- Order warm-up, primary, accessory, conditioning, and cooldown work
- Distribute eligible training volume across a week
- Select approved alternatives based on preferences
- Produce concise explanations for plan decisions

The model must never invent an exercise, equipment item, medical fact, or catalog
identifier.

## Generation Input

The generator receives structured JSON. It must not receive unrestricted raw user
prompts as the primary plan input.

```json
{
  "member": {
    "age": 28,
    "experience": "Beginner",
    "purposes": [
      "Football performance",
      "Build strength"
    ],
    "sessionsPerWeek": 4,
    "sessionMinutes": 50,
    "limitations": [
      "Sensitive left knee"
    ]
  },
  "availableEquipmentIds": [
    "barbell",
    "cable_machine",
    "treadmill"
  ],
  "eligibleExerciseIds": [
    "goblet_squat",
    "lat_pulldown",
    "sled_push"
  ],
  "schedule": {
    "availableDays": [
      "Monday",
      "Wednesday",
      "Friday",
      "Sunday"
    ]
  }
}
```

Before this payload reaches the model, deterministic code must remove all
ineligible exercises.

## Generation Output

The model must return JSON matching a versioned schema. All exercise and equipment
references must use database identifiers.

```json
{
  "schemaVersion": "1.0",
  "primaryPurpose": "Football performance",
  "sessions": [
    {
      "day": "Monday",
      "title": "Lower-body strength and acceleration",
      "durationMinutes": 50,
      "exercises": [
        {
          "exerciseId": "goblet_squat",
          "sets": 3,
          "reps": "8",
          "restSeconds": 90,
          "intensity": "RPE 6"
        }
      ]
    }
  ],
  "explanation": "The plan prioritizes football acceleration while preserving a strength session and adequate recovery."
}
```

Free-form prose outside the schema must be rejected.

## Generation Workflow

1. Load the member profile, selected purposes, schedule, and prior progress.
2. Run medical red-flag and trainer-escalation checks.
3. Query exercises compatible with purpose, experience, equipment, and limitations.
4. Calculate hard volume, frequency, and recovery bounds.
5. Send only the structured member summary, hard bounds, and eligible IDs to the
   specialized model.
6. Generate output using the strict JSON schema.
7. Validate identifiers, schedule, volume, progression, and safety constraints.
8. If validation fails, retry once with the validation errors.
9. If the retry fails, use a deterministic fallback plan or require trainer review.
10. Store the final plan, input snapshot, model version, prompt version, validator
    version, and validation results.

## Fine-tuning Dataset

Training data should be created or approved by qualified coaches. Each example
should contain:

- Structured member condition and experience
- One to three ordered purposes
- Available schedule and equipment
- Eligible exercise identifiers
- Expected structured weekly plan
- Explanation of the main programming choices
- Failure and boundary cases with the correct refusal or escalation result

High-value training records include:

- Trainer-approved deterministic plans
- Model-generated plans accepted without edits
- Original model outputs paired with trainer corrections
- Plans rejected for safety, volume, scheduling, or equipment reasons

Maintain separate training, validation, and untouched evaluation sets. Split data
by member and plan family to reduce leakage of nearly identical plans.

## Fine-tuning Strategy

1. Start with deterministic templates and collect trainer edits.
2. Establish a base-model benchmark on the domain evaluation set.
3. Apply supervised LoRA or QLoRA fine-tuning using structured input/output pairs.
4. Train the model to return only the versioned JSON schema.
5. Include success, failure, and boundary examples.
6. Compare the fine-tuned model with the deterministic baseline and base model.
7. Promote a model only when it passes every hard safety threshold.

Full-parameter training is not required for the initial specialization.

## Validation Requirements

A generated plan is invalid if any of the following is true:

- The output does not match the current JSON schema
- An exercise or equipment ID is not in the supplied eligible set
- The number of sessions exceeds member availability or configured limits
- Volume or intensity is outside the permitted range
- Required recovery spacing is absent
- A limitation or exclusion is violated
- Progression exceeds the permitted change from the previous plan
- The plan omits the primary purpose
- The plan cannot be completed within the stated session duration

## Evaluation Metrics

Hard launch requirements:

- 100% valid JSON-schema output
- 100% valid exercise and equipment identifiers
- 100% compliance with limitation and eligibility filters
- 100% compliance with configured volume and scheduling limits
- No automatic plan publication for medical red-flag profiles

Quality metrics:

- Trainer acceptance rate
- Average trainer edits per plan
- Purpose coverage score
- Weekly balance and recovery score
- Exercise diversity without unnecessary variation
- Member plan completion and adherence
- Generation latency and cost per accepted plan

The evaluation set must include normal, failure, and boundary cases across every
supported purpose and combinations of two and three purposes.

## Safety and Escalation

The automatic generator is intended only for users who pass the application's
health and readiness screening. Users with medical red flags, acute injuries,
pregnancy-specific requirements, rehabilitation needs, or other configured risk
conditions must be directed to a qualified professional.

Medical-domain models such as MedGemma are not a replacement for this architecture.
They are not exercise-prescription systems and still require application-specific
validation and professional oversight.

## Deployment

Create a provider-independent interface such as `TrainingPlanGenerator` with:

- A vLLM adapter for the self-hosted fine-tuned model
- A deterministic fallback implementation
- Optional adapters for managed inference during evaluation

Recommended operational components:

- Dedicated model inference service
- Versioned model and LoRA artifacts
- Request timeout and retry limits
- Queue for asynchronous generation when latency is high
- Cache keyed by normalized profile, catalog, and model versions
- Metrics for validation failures, retries, latency, and trainer edits
- Audit records without unnecessary sensitive health information

## Rollout Plan

### Phase 1 — Shadow evaluation

- Generate plans without showing them to members
- Compare them with trainer-created or deterministic plans
- Record validation failures and trainer ratings

### Phase 2 — Trainer approval

- Show generated plans only to trainers or managers
- Require explicit approval before member publication
- Capture every edit as potential training data

### Phase 3 — Limited automatic publishing

- Enable only for low-risk, healthy adult profiles
- Use purposes and combinations that pass evaluation thresholds
- Continue sampling plans for trainer review

### Phase 4 — Broader availability

- Expand only after quality and safety metrics remain stable
- Keep deterministic fallback and escalation paths permanently available

## Acceptance Criteria

- The generator accepts only structured application input
- Users can generate plans from 1–3 ordered purposes
- Only approved exercise IDs can appear in generated plans
- Output conforms to the versioned JSON schema
- Every plan passes deterministic validation before publication
- Invalid generation is retried no more than once
- A deterministic fallback or trainer review path always exists
- Model, prompt, catalog, input, output, and validator versions are auditable
- Trainer edits can be stored as curated fine-tuning feedback
- The feature meets all hard evaluation requirements before automatic publishing
