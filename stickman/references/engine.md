# How the engine works

`render(ctx, t)` draws any moment from nothing. Frames render in any order and in parallel, and the browser preview equals the film. Nothing is simulated live, so keep new code a pure function of `t` (use `noise` and `rng`, never `Math.random` or a running total).

| part | how |
|---|---|
| Pose | One flat set of numbers (`REST`). Because every action returns the same numbers, any action blends into any other. Hands and feet are targets; two-bone solving (`ik`) finds elbows and knees |
| Turning | `yaw` narrows shoulders and hips, slides the face round the head and swaps the near arm. Left is `mirror()` of right, which also swaps `a` and `b` |
| Walking | Feet are placed from the distance travelled, not from time, so they do not slide at any speed. On steps each foot takes the height of the ground where it lands |
| Position | Each person's actions are chained once at load: every action starts at the x and height where the last one ended |
| Bodies | Solid: one hull for the torso, soft hoses for limbs, arms drawn over it, then a small patch hides the seam at the shoulders. Line: strokes, with a small wobble eight times a second |
| Motion blur | Only things that move more than 15 px in a frame: 10 sub-frames added together |
| Black studio | Light is a gradient with fine grain on top, otherwise the dark ramp shows bands after compression |

**Mistakes already made**
- Hands closer than about 25 to the shoulder fold the elbow into a lump. Move the hand away or pass quickly.
- On a solid white figure, arms in front of the body only show through their outline: prefer poses that break the silhouette.
- Lying poses need `fay` / `fby` near 74, or the legs fold (the whole body turns round the hips by `spin`).
- Thin figures need their face kept inside the ring of the head.
- A colour other than `#rrggbb` breaks the shading helpers.
- `render.py` uses the installed Google Chrome, not Playwright's own Chromium.
- Colours can look wrong in ffmpeg preview pictures while the file is right (bt709 tags); compare the PNG.
