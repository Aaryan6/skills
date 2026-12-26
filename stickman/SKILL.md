---
name: stickman
description: Draw and animate stickmen for any topic, entirely in code (Canvas 2D, no AI video) - you describe who does what and when, and the figures walk, run, sit, type, think, talk, push, climb, fall, shrug, cheer, fight, sleep and more (56 ready actions plus any pose by hand), with faces, clothes, props, speech bubbles, crowds, camera, words, original music and synced sounds, in five looks (black studio, paper line drawing, chalk, flat colour, clean white), upright or wide, rendered to mp4 in a minute or two. Use for "/stickman <topic>", "stickman video about X", "stick figure animation", "animate a stickman doing X", "explain this with stickmen", a stick-figure scene or b-roll for another reel, a crowd or "everyone vs one" metaphor, or changing any film made with it. Not for real footage or talking characters with recorded voices.
---

# Stickman

You write a small scene file: who is there, what each one does and when, which props, which look. The engine draws it. Everything in the scene is free to change per topic; nothing is tied to one film.

## Make one

1. **Turn the topic into something a body can do.** Before any code, write the story in 3 to 6 beats: *who, does what, what changes*. If a beat has no visible action ("he understands the market") find the action (he looks up, drops the papers, walks the other way). How to do this, with worked topics: [references/directing.md](references/directing.md).
2. `python <this-skill>/scripts/new_film.py <project>/<name>` copies the starter. Add `--example <name>` to begin from one of the examples below.
3. **Write `scene.js`.** Every field, action, prop, item of clothing, feeling and look: [references/scene.md](references/scene.md). To see the poses, look at `python render.py --actions paper` (a picture) or open `actions.html` (all of them moving).
4. `node checks.js` catches wrong names, limbs that jump, people out of frame and movement too fast to look right.
5. `python render.py --at all` gives a still every half second. **Look at it.** Then `--at 1.2,1.3,1.4 --who me` for a close look at one person around anything that touches: hand on prop, foot on step, two people meeting.
6. If the story is new, show the user that sheet before rendering.
7. `python render.py` writes `out/film.mp4` with music and effects in it. You cannot hear it: say so and ask the user to listen once.

If they only asked for a drawing, one still from `--at` is the deliverable. If it is b-roll for another reel, keep the same look and accent colour as that reel and set `music: 'none'`.

## Any pose, any action

Three levels, use the lowest that works:
- an action with options: `[2, 'walk', { to: 400, how: 'sad' }]`, `[3, 'point', { at: 'chart' }]`
- an action with some numbers changed: `[3, 'stand', { pose: { ax: -60, ay: -20, lean: 8 } }]`; numbers can be keyed over time: `{ by: '0:60 .4:-30 .8:60' }`
- a new action written at the top of `scene.js`. The pose numbers and a worked example are in [references/scene.md](references/scene.md#new-actions). New props and clothes work the same way: a few canvas lines.

Do not say the figure cannot do something. Write the action. If it turns out well and is general, add it to `engine.js` in this skill so the next film has it.

## What makes it good

- **Big and readable.** One person: `size` 1.6 to 2.4, about a third to half of the picture's height. Two: 1.3 to 1.7.
- **One action at a time**, held long enough to read: 0.8 s at least, 1.2 to 2 s for a feeling. Then a clear change.
- **The face changes a beat before the body does something about it.** Notice, then react, then act.
- **Props tell the topic.** One or two that matter, in the accent colour; the rest stay quiet or go.
- **Frame 0 already shows the situation.** Start mid-action, words already on.
- **Few words.** One line per beat, 2 to 6 words, never describing what is already visible.
- A cut to a closer shot is better than a slow zoom when the feeling matters.
- End on a held picture or a clean loop.

## Examples (copy with `--example`)

| name | shows |
|---|---|
| starter (default) | one person, desk, idea, steps; studio look |
| harder-vs-smarter | two rows, pushing, wheels, a prop drawn for the film; paper look |
| the-one-who-turned | crowd with depth, one coloured person, camera; flat look |
| throw-and-climb | pick up, carry, throw, ladder, heights; chalk look |
| meeting-wide | 16:9, two people talking, pointing at a growing chart, handshake, clothes; clean look |

A reference clip to match: `scripts/measure_reference.py` follows coloured bands or shapes in it and prints positions and speeds; compare with stills at the same times. It also needs `opencv-python` and `matplotlib`.

Needs Python 3 with `playwright`, `numpy`, `scipy` and `pillow`, Google Chrome, Node and ffmpeg.

How the engine works, for changing `engine.js`: [references/engine.md](references/engine.md).
