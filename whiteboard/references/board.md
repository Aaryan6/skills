# board.js

```js
film({ size: "9:16", board: "stucco", voice: "Sulafat", tone: "a warm, quick explainer" });

scene("Most people save what is left. Do it the other way round.", [
  draw("wallet", { id: "wallet", at: [330, 800], size: 480 }),
  write("Save what's left", { id: "old", at: [540, 420], size: 110, on: "save" }),
  strike("old", { on: "other" }),
  write("*Save first*", { at: [540, 1300], size: 160, on: "round" }),
]);
```

`at` is the centre in board pixels: 9:16 is 1080 x 1920, 16:9 is 1920 x 1080. For Instagram keep everything between y 200 and 1580 and x 60 to 1020.

## film({...})

| | |
|---|---|
| `size` | `9:16` `16:9` `1:1` `4:5` `3:4` or `[w, h]` |
| `board` | `stucco` `clean` `grid`, or your own `engine/assets/board-NAME.jpg` (1080 x 1920) |
| `voice`, `tone`, `lang` | Gemini voice (Sulafat, Aoede, Kore warm; Charon, Puck, Orus deeper), how it should sound, language code |
| `music`, `musicDb` | `"music.mp3"` or `{ file, from: 27.2 }` (start inside the track); level against the voice, default -22 |
| `pace` | drawing speed, 1 is normal, 1.3 faster |
| `hold`, `end` | silence after each line (.45 s), extra time at the very end (1 s) |
| `hand: false` | drawings appear by themselves, no hand |
| `handSize` | 1, or .82 on wide boards |

## scene("spoken line", [items], {...})

`keep: true` stays on the same board. `hold` seconds after the line, `len` shortest length, `lead` silence before the line, `board` another look. An empty line `""` is a scene without voice.

## Items

| | |
|---|---|
| `write("Two\nlines", {...})` | pen handwriting. `size` = height of a capital, `max` = widest line before it breaks, `align: "left"` / `"right"` (then `at` is that edge), `slant`, `*stars*` = `accent` colour (red). The hand keeps the black marker for a red word in the middle; for a whole red line use a second `write`, then it takes the red one |
| `draw("bulb", {...})` | a ready drawing. `size` = longer side. `flip`, `rot`, `line` (px), `fill: false`, and the drawing's own options below |
| `draw("person", { pose, mood, wear: ["hair", "glasses"], holding: "phone" })` | someone. `size` = their height |
| `draw("M0,0 S50,-40 100,0")`, `draw(o => [...])` | your own lines: [drawing.md](drawing.md) |
| `lettering("नमस्ते")` | any script or font (`font`, `weight`), revealed under the pen |
| `picture("logo.png", { size, border: true, round: 18 })` | an image, revealed under a scribbling pen, or `how: "push"` |
| `arrow(from, to, { bend, fat, color })` | between ids or `[x, y]` points. `fat: 40` is a filled arrow. `gap` = distance from the drawings |
| `underline(id)` `circle(id)` `strike(id)` `highlight(id)` | on a whole item, on some of its words `"title:make things up"`, or on `[x, y, w, h]` |
| `erase(id)`, `erase("all")`, `erase(["a", "b"])` | the eraser hand rubs it out |
| `change(id, { mood: "sad" })` | the same drawing with other options. Same person or robot: it moves into the new pose. Text or another drawing: it fades over. Short forms: `change("ana", "cheer")`, `change("title", "New words")` |
| `move(id, [x, y])` | a hand slides it to a new place |
| `out(id)`, `pulse(id)` | fades away; swells once |

Common options: `id` (how other items refer to it; default is the text or the drawing's name), `color` (`black red blue green orange purple grey`, or a hex; the hand takes the matching marker), `for` (seconds it takes), `behind: true` (overlap is intended).

**How it arrives** (`how:`): `draw` (default), `push` (a hand slides it up from below), `place` (it appears under a hand that taps it, good for stamps), `pop`, `fade`, `still` (there from the first frame of the board).

## When

- no `on`: right after the item before it, starting with the scene
- `on: "word"`: when that word of the line is said. `"two words"`, `"money#2"` (second time), `"end"` (when the line is over), or seconds into the scene (`on: 1.2`). A word may be cut short: `"guess"` finds "guessing".
- `late: .3` / `late: -.3` shifts it

The hand does one thing at a time, in the order of the list. If the next cue comes soon, the drawings before it are made up to 45 % faster. If that is not enough you get a `!` line: give the item another word, draw less, or use `push` / `pop`. A title of 20 letters takes about 1.4 s, a simple object 0.8 s, a person 1.1 s, a detailed drawing 2 s.

## Drawings and their options

See them: `python render.py --things`. Options beyond the name:

- text inside: `speech` `thought` `label` `sign` `document` `browser` `phone` `laptop` (`text`, `textSize`). `speech` has its tail at the bottom left, `tail: "right"` for the other side. `thought` also takes `inside: "house"`, any drawing
- charts: `bars` `line` (`values: [2, 3, 8]`, `max`, `colors`), `chartUp`, `chartDown`, `pie` (`percent: 70`), `battery` (`level: 20`), `clock` (`hour`, `minute`), `steps` (`count`)
- `list` (`done: 2`), `robot` (`mood: "happy" | "flat" | "sad"`), `worker` (someone at a desk: every person option, `on: "monitor"`), `bed` (asleep; `mood: "worried"` awake; `empty: true`)

## People

Poses: stand think wave point pointUp idea cheer shrug hips present thumb facepalm headache phone hold carry give push walk run jump slump sit sleep doze. `sleep` lies on the back with a pillow (give it a width as `size`); `doze` has the head on the arms and needs a table: `draw("worker", { pose: "doze" })`.
Moods: neutral happy delighted sad worried angry surprised thinking unsure tired asleep smirk.
Wear: glasses hair longhair bun curls spikes cap gradcap beard tie dress, `colors: { hair: "brown" }`.
`flip: true` faces left. `look: [-1, 0]` turns the eyes (left/right, up/down). `skin: "brown"`. `holding: { d: "sign", text: "SALE", size: 260, dy: -100 }`. Any joint by hand: `joints: { aR: [[elbow x, y], [wrist x, y]] }`; a person is 1000 high with the feet on 0.

## Commands

```
python render.py --at all            a still after every drawing
python render.py --at 3.2,3.4 --w 700     exact moments, bigger
python render.py --at 3.2 --zoom 100,300,600,600   close-up
python render.py --check             timings and problems only
python voice.py                      new voice, --voice Charon, --file mine.wav, --keep (only listen again)
python render.py                     the film, --silent without sound
```

Opening `index.html` through a local server plays the film live with sound (click = play, arrow keys = one frame).
