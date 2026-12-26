---
name: whiteboard
description: Make a whiteboard animation video about any topic, entirely in code - a real-looking hand with a marker writes the words and draws the pictures on a board while a voice explains, slides things in, highlights, crosses out, erases and changes drawings, with pen sounds that follow the hand, a voice-over timed word by word, optional quiet music, upright, wide or square, rendered to mp4. Comes with about 80 ready drawings, people in 25 poses, a pen handwriting font and any drawing you add as a few lines. Use for "/whiteboard <topic>", "whiteboard video", "whiteboard animation about X", "hand drawing video", "doodle explainer", "explain this on a whiteboard", "sketch explainer", "VideoScribe / Doodly style", or changing any film made with it. Not for stick figures acting out a story without a hand (/stickman), talking cartoon characters, or real footage.
---

# Whiteboard

You write `board.js`: one scene per spoken line, and in each scene what the hand writes and draws while that line is said. The engine places every stroke in time, moves the hand, and makes the sound. Nothing is tied to one topic, brand or film.

## Make one

1. **Write the script first**, 80 to 130 words for 35 to 55 seconds. Say it the way you would explain it to a friend at a real whiteboard. Facts and numbers need a source.
2. **Find the picture for every line** before any code: what could a hand draw in two seconds that *is* this line? Method, layouts and worked topics: [references/directing.md](references/directing.md).
3. `python <this-skill>/scripts/new_film.py <project>/<name>` copies the starter (`--example <name>` to begin from a finished film).
4. **Write `board.js`.** Every command, option and timing word: [references/board.md](references/board.md). See what is ready: `python render.py --things` and `--people` make pictures of all drawings, poses, faces and clothes. Anything else: draw it in a few lines, [references/drawing.md](references/drawing.md).
5. `python render.py --at all` gives a still after every drawing. It works before there is a voice (timing is then a guess). **Look at it**, fix every line that starts with `!`, and look again.
6. New story: show the user that sheet and the script before going on.
7. `python voice.py` records the whole script in one Gemini take (it needs `GEMINI_API_KEY`) and finds when each word is said. For the user's own recording: `--file my.wav`. Run `--at all` once more, the drawings now follow the real words.
8. `python render.py` writes `out/film.mp4` with sound. You cannot hear it: say so and ask the user to listen once.

Checks after rendering: length and size with ffprobe, and three or four frames taken while the hand is moving (`--at 3.1,3.2,3.3`).

## What makes it good

- **The hand is never idle for long and never late.** Something is drawn on the word that names it. More than 4.5 s without anything new is reported.
- **One idea per board**, three to five things on it, then a clean cut to an empty board. Stay on one board (`keep: true`) only when the next line adds to the same picture.
- **Big.** Titles 110 to 180, normal words 80 to 120, main drawing 450 to 700 px. A phone is small.
- **Black lines, one accent.** Red is for the word that matters, for crossing out and circling. Colour fills belong to things (bulb yellow, plant green), not to decoration.
- **Change what is already there.** Cross it out, circle it, make the face sad, erase it and write the better word. That tells the story better than another icon.
- **Mix the ways things arrive.** Most are drawn. Slide in the ones that take long to draw, pop the small extras. Never the same way five times in a row.
- **Few words on the board**: the two or three that must be remembered, never the whole sentence.
- **Second 0 already shows something**: one drawing with `how: "still"` and the hand already writing the hook.
- The ending answers the opening, or returns to the first drawing with one thing changed.

## Look

| `board:` | |
|---|---|
| `stucco` | off-white wall with grain and specks, warm, the default |
| `clean` | smooth glossy white board, for business and slides |
| `grid` | squared notebook paper, for school, maths, planning |

Sizes: `9:16`, `16:9`, `1:1`, `4:5`, `3:4`. A `scene(..., { board: "grid" })` can use another board than the rest. Music is off unless `board.js` names a file; keep it 20 dB or more under the voice.

Brand or channel: change the accent (`accent:` on a word, `color:`), put the logo in with `picture("logo.png", { how: "push" })`. Never copy another creator's logo, script or voice from a reference video.

## Examples (`--example`)

| name | shows |
|---|---|
| starter (default) | three boards: title, two people, a highlight |
| ai-makes-things-up | 9:16 explainer with a voice, 12 boards: robot, speech bubbles, crossing out, sliding in, a fat arrow, face change, checklist, an ending that returns to the start |
| compound-interest-wide | 16:9, grid board: growing chart, erase and rewrite, numbers, person who changes pose |

## Needs

Python 3 with `playwright`, `numpy`, `scipy`, `pillow` and `faster-whisper` (for the word times), Google Chrome and ffmpeg. The hands are generated pictures, not photos of a person. The sounds are made in code.

## Limits, said plainly

- The pen font covers English, European accents, digits and ₹ $ € £. Hindi and other scripts: `lettering("नमस्ते")`, a normal font revealed under the moving pen.
- Real photos cannot be "drawn". `picture()` reveals them under a scribbling pen or slides them in.
- Portraits of real people do not work in this style. Use a figure with their hair, glasses and an object they are known for, and a name.

If you add a drawing, pose or command that others can use, put it into `template/engine/` in this skill, not only into the film.
