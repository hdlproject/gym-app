# Exercise Picture Generation

This document defines the visual standard for exercise assets used in the gym application.

## Purpose

Exercise pictures must help the trainee understand:

- the exercise motion;
- the main equipment and body position;
- which muscles are affected;
- the stress level of each affected muscle group.

The picture should not look like a normal fitness photo. The visual focus must be the movement and muscle stress map.

## Visual Style

- Square image, 1:1 ratio.
- Realistic 3D / medical fitness illustration.
- Plain warm beige studio background.
- Background should be consistent across every asset: flat or very softly lit beige, minimal gradient only, no visible gym room, floor texture, scenery, props, or dramatic lighting.
- One athlete only.
- Dark workout clothing.
- Dark / black gym equipment.
- No text, watermark, labels, UI, extra people, or decorative objects.
- Full body and relevant equipment should be visible with enough padding.

## Accuracy Rules

- Prioritize correct exercise form over dramatic pose.
- Show the exercise at the most recognizable point of the movement.
- Equipment must match the exercise exactly. Do not replace a barbell with dumbbells, cable rope with straight bar, treadmill with outdoor hill, or sled with another machine.
- Keep the athlete fully visible unless the exercise is naturally floor-based and long horizontally.
- Avoid impossible joint angles, floating equipment, missing hands/feet, duplicated limbs, or asymmetrical equipment.
- For unilateral exercises, make the braced limb, working limb, and equipment position clear.
- For cable exercises, show a clear cable line from machine pulley to handle and the correct pull direction.
- For floor exercises, show enough ground contact to make the body position understandable.
- Muscle colors must follow the requested primary, secondary, and stabilizer muscles. Do not color unrelated muscles only because they are visually prominent.
- If the prompt conflicts with visual clarity, choose the clearer exercise-identifying pose while keeping the same muscle stress mapping.

## Body and Skin Rendering

- Skin/body must be desaturated grey anatomical rendering.
- Avoid warm natural skin color.
- The body should act as a neutral base layer so the colored muscle overlay becomes the main focus.

## Muscle Stress Color Rule

Use color to represent stress level for the specific exercise:

- Deep red: highest stress / primary working muscles.
- Orange: moderate stress / secondary working muscles.
- Yellow or gold: light stress / stabilizer or supporting muscles.
- Grey: non-highlighted body parts.

The colored muscles must be specific to the exercise. Do not color unrelated muscle groups only for decoration.

## Prompt Template

```text
Create a square <exercise name> exercise asset for a gym app, realistic 3D medical fitness illustration on a plain warm beige studio background.
A single athletic adult <describe exact exercise position and equipment>, full body and equipment visible.
Skin/body must be desaturated grey anatomical rendering; dark workout clothing and black/dark equipment.
Muscle stress overlay only: deep red highest stress on <primary muscles>, orange moderate stress on <secondary muscles>, yellow/gold lighter stabilizer stress on <stabilizers>.
Exercise form and equipment must be anatomically accurate and instantly recognizable; no impossible joints, missing hands/feet, floating equipment, duplicated limbs, or wrong equipment.
Background must stay consistent with the asset set: plain warm beige studio backdrop, no gym room, scenery, floor texture, decorative props, or dramatic lighting.
No text, no watermark, no extra people, no UI elements, square 1:1, generous padding.
```

## Asset Workflow

- Store generated app assets in `public/exercises`.
- Use kebab-case filenames that match the catalog image path, for example `/exercises/barbell-squat.png`.
- Keep the exact exercise catalog outside this skill. The current exercise list should come from the app data, such as `lib/v3b/catalog.ts`, not from hardcoded prompts in this document.
- When adding a new exercise to the catalog, create one matching image using the prompt template above and save it before exposing the exercise in UI.
- Do not overwrite existing exercise assets unless the user explicitly asks to regenerate or replace them.
