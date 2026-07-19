# Exercise Video Generation

This document defines the standard for exercise motion videos used in the gym application.

## Purpose

Exercise videos should add motion and energy without competing with the UI. They are primarily decorative in the login page background, and may later be reused as instructional motion assets.

## Source Style

Videos must match the existing exercise illustration style in `public/exercises`:

- realistic 3D / medical fitness illustration;
- desaturated grey anatomical body rendering;
- dark workout clothing and dark gym equipment;
- warm neutral studio background;
- visible muscle stress overlay;
- no text, watermark, labels, UI, extra people, or decorative objects.

## Looping Rule

The first and last frame must be visually continuous so the video can repeat endlessly.

Preferred approaches:

1. Use true cyclic motion where the athlete returns to the exact starting pose.
2. Use a ping-pong movement: start pose → end pose → start pose.
3. For ambient decorative loops, use periodic camera motion with matching first and final frame.

Avoid:

- hard cuts;
- fade-to-black endings;
- different camera angle at loop end;
- changes in lighting or background between start and end.

## Login Background Rules

- Use WebM where possible.
- Keep the file lightweight.
- No audio.
- Use muted autoplay loop playback.
- Display as a transparent-feeling overlay through CSS opacity and blend mode.
- The video must sit behind the login card and must not reduce form readability.

Current login background asset:

- Preferred true video target: `/exercises/login-exercise-loop.webm`
- Current reliable fallback: CSS slideshow using existing `/exercises/*.png` illustrations.

## Slideshow Fallback

If generated video quality is poor, use the existing exercise illustrations as a login background slideshow instead.

Rules:

- Use only images already available in `public/exercises`.
- Keep the slideshow behind the login card.
- Use opacity, blend mode, and a dark overlay so form readability remains strong.
- Use slow crossfade timing.
- Use `object-fit: cover` so each square exercise image fills the screen without letterboxing.
- Avoid adding text or captions to the background images.

Current slideshow source set:

- `/exercises/goblet-squat.png`
- `/exercises/barbell-squat.png`
- `/exercises/lat-pulldown.png`
- `/exercises/dumbbell-bench-press.png`
- `/exercises/romanian-deadlift.png`
- `/exercises/seated-cable-row.png`
- `/exercises/sled-push.png`
- `/exercises/stationary-bike-intervals.png`
- `/exercises/medicine-ball-rotational-throw.png`
- `/exercises/cable-rotation.png`
- `/exercises/full-body-mobility-flow.png`
- `/exercises/incline-walk.png`

## Local FFmpeg Recipe

Use this recipe to create a seamless decorative loop from an existing square exercise illustration:

```bash
ffmpeg -y \
  -loop 1 \
  -i public/exercises/goblet-squat.png \
  -t 12 \
  -vf "scale=1080:1080,zoompan=z='1+0.035*sin(2*PI*on/359)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=360:s=1080x1080:fps=30,format=yuv420p" \
  -an \
  -c:v libvpx-vp9 \
  -crf 34 \
  -b:v 0 \
  public/exercises/login-exercise-loop.webm
```

Why this works:

- `-loop 1` turns the source illustration into a video source.
- `sin(2*PI*on/359)` creates periodic motion across 360 frames.
- The first and final frame return to the same zoom state.
- VP9 WebM keeps the background asset compact.

## Prompt Template for True AI Video

When a dedicated video generation model is available, use this prompt:

```text
Create a seamless looping exercise video for a gym app login background.
Style must match realistic 3D medical fitness illustrations: desaturated grey anatomical body, dark workout clothing, dark gym equipment, warm neutral studio background, visible muscle stress overlay.
One athlete only, no text, no watermark, no UI, no extra people.
Show <exercise name> with controlled movement from start pose to end pose and back to the exact start pose.
The first and final frames must match so the video loops endlessly without a cut.
No audio. Keep motion smooth, calm, and suitable as a subtle transparent UI background.
```

## ChatGPT Web Video Request

Use this exact request when generating the first real login background video in ChatGPT Web or another image-to-video product:

```text
Create a seamless looping exercise video for a gym app login background.

Style must match realistic 3D medical fitness exercise illustrations:
- desaturated grey anatomical body
- dark workout clothing
- dark gym equipment
- warm neutral studio background
- visible muscle stress overlay
- no text, no watermark, no UI, no extra people

Exercise: goblet squat or barbell squat.
Show controlled movement from start pose to squat position and back to the exact start pose.
The first and final frames must match so the video loops endlessly without a visible cut.

Format:
- vertical or square video
- 8–12 seconds
- no audio
- smooth, calm motion
- suitable as a subtle transparent login page background
```

If the product supports reference images, upload:

- `public/exercises/goblet-squat.png`

After download, place the generated video in:

- `public/exercises/login-exercise-loop.webm`

If the download is MP4 or MOV, convert it to WebM before use.
