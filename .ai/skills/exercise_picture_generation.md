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
- One athlete only.
- Dark workout clothing.
- Dark / black gym equipment.
- No text, watermark, labels, UI, extra people, or decorative objects.
- Full body and relevant equipment should be visible with enough padding.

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
No text, no watermark, no extra people, no UI elements, square 1:1, generous padding.
```

## Current Exercise Assets

- Goblet Squat: `/exercises/goblet-squat.png`
- Barbell Back Squat: `/exercises/barbell-squat.png`
- Romanian Deadlift: `/exercises/romanian-deadlift.png`
- Lat Pulldown: `/exercises/lat-pulldown.png`
- Dumbbell Bench Press: `/exercises/dumbbell-bench-press.png`
- Seated Cable Row: `/exercises/seated-cable-row.png`
- Sled Push: `/exercises/sled-push.png`
- Incline Treadmill Walk: `/exercises/incline-walk.png`
- Stationary Bike Intervals: `/exercises/stationary-bike-intervals.png`
- Medicine Ball Rotational Throw: `/exercises/medicine-ball-rotational-throw.png`
- Cable Rotation: `/exercises/cable-rotation.png`
- Full Body Mobility Flow: `/exercises/full-body-mobility-flow.png`
