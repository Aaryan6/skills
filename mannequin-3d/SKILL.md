---
name: mannequin-3d
description: Make a 3D body video in code - a grey faceless mannequin in a dark studio doing any movement, with the muscles that work glowing red, teal, orange or any colour, an optional muscle menu on top, exercise names, callouts, voice, music and sound - rendered to mp4 with Blender as a Python module (no Blender app, no AI video credits). Use for "/mannequin-3d <topic>", "muscle activation video", "gym form video", "exercise animation", "3D body / anatomy animation", "show which muscles work in X", "workout tutorial with the grey 3D man", stretches, posture fixes, desk-pain and rehab moves, yoga, physio, warm-ups, "5 best moves for X", right form vs wrong form, or matching a 3D gym mannequin reference video. Not for flat cartoons, stick figures (use stickman), footage of a real person, or organs, skeletons and cut-open anatomy (this body has skin and surface muscles only).
---

# 3D mannequin videos

Any topic about how a body moves: lifting, stretching, posture, pain relief, sport, yoga, daily habits. One `film.json` describes the shots; the scripts do the rest.

`S` = this skill's `scripts/` folder. `PY` = a Python 3.11 that has bpy 4.5, numpy 1.x and scipy. If there is none yet, make one (about 350 MB):

```bash
uv venv --python 3.11 ~/.cache/bpy-env/.venv
uv pip install --python ~/.cache/bpy-env/.venv "bpy==4.5.*" "numpy<2" scipy --extra-index-url https://download.blender.org/pypi/
```

Then `PY` is `~/.cache/bpy-env/.venv/bin/python` (Windows: `~/.cache/bpy-env/.venv/Scripts/python`). Also needed: ffmpeg, Node 18+ and Chrome for the overlay step (HyperFrames, fetched by `npx`).

## Steps

1. **Pick the moves and say why they work.** Check each exercise: which muscles lead, where the feet, knees and elbows go, what people get wrong. The film teaches form, so a wrong joint angle is a wrong film. Search if unsure. No medical promises.
2. **Plan the shots.** 2.5 to 5 s per move, one full rep each, 20 to 50 s in total. Open on the most striking move already glowing, not on a man standing still. Change something with every shot: camera side, distance, colour, standing or on the floor. For voice, write the script first and set shot lengths from the word times.
3. **Write `film.json`** in a new folder under `videos/`. Fields and all pose, muscle, camera and prop names: `references/film.md`.
4. **Sheet:** `PY S/film.py sheet film.json` gives `out/sheet.jpg`, one small picture per half second. Look at it. Fix poses before anything else.
5. **Stills:** `SC=.5 SPP=12 PY S/film.py still film.json 1.2,4.5` at the hardest moment of each shot. Look at joints, floor contact, muscle shapes. Show the user the sheet and two or three stills before a long render.
6. **Menu pictures** (only if the film has a menu): `PY S/film.py icons film.json`.
7. **Draft with sound:** `SC=.5 SPP=8 PY S/film.py render film.json`, then `python S/compose.py film.json`. Watch the timing on frames from the mp4.
8. **Final:** `PY S/film.py render film.json`, then compose again. Run it in the background. Full size took about 11 minutes per second of video on a laptop RTX 3050, so a 30 s film can need a night. Time one still first. Frames are kept: a stopped render continues, and changing one shot redraws only that shot.
9. Check the final file: a contact sheet, length, loudness, and hands and feet at full size.

## What makes it look good

- **Lean body.** Thick, short arms look heavy, not strong. Do not widen the body. To reshape it, see `scripts/sculpt/`.
- **Slow, with holds.** About 1 s down, 0.2 to 0.3 s hold, 1 s up. The hold is where the viewer sees the muscle.
- **One main colour per shot.** A second colour only for helper muscles. Glow comes up just after the shot starts and drops before the cut.
- **The camera drifts, it does not swing.** 5 to 15 degrees over a shot. Pick the side where the working muscle faces the lens: back moves from behind, glutes from behind or the side, squat depth from 40 to 80 degrees.
- **Keep hands and head out of the menu** (it covers y 198 to 468 of 1920). Raise `look` or `dist` if they touch it. The exercise name sits at y 1500 to 1600, so frame the feet above it: a full standing body needs `dist` 6.8 and `look` height 0.95.
- **Contact must be true.** Feet, hands or back sit on the mat. `PY S/check.py squat` prints the height of each part in cm; `check.py fit` solves it.
- Dark studio, no logos. When matching a reference, take the format, never its brand, app screens or music.

## Known limits

- Fingers only open or close together (`grip`). No face, no hair, one body (male build, shorts).
- Elbow or knee bent past about 150 degrees starts to pinch. Check a still.
- Two people, machines and cables are not built in. Add simple props in `Set` in `film.py` (`lib.box`, `lib.lathe`, `lib.link`).

Reuse poses you add: put good new ones in `scripts/poses.json` with a plain name.
