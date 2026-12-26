# Drawing something new

A drawing is a list of strokes in the order a hand would draw them. Use any unit you like (a 200 x 200 square is handy); the engine scales it to `size` and centres it on `at`.

```js
const kettle = [
  ["M40,80 L160,80 L176,180 L24,180 Z", { fill: "blue" }],   // body first
  "M60,80 S70,56 100,54 130,56 140,80",                       // lid
  O(100, 46, 8, 8, { fill: "dark" }),                         // knob
  "M172,110 S204,100 206,70",                                 // spout
  "M36,100 S-6,110 30,160",                                   // handle
  ["M120,30 S112,16 122,4", { w: .7 }],                       // steam, thinner
];
scene("Put the kettle on.", [draw(() => kettle, { id: "kettle", at: [540, 900], size: 560 })]);
```

`draw()` takes a name, one path string, or a function `o => strokes` where `o` holds the options of that item, so one drawing can have versions (`o.open ? ... : ...`).

**Paths:** `M x,y` start, `L x,y ...` straight, `S x,y ...` one smooth line *through* all the points (not control points), `Z` close. A new `S` starts a corner. Helpers: `O(cx, cy, rx, ry, { a0, a1, rot })` circle, ellipse or arc in degrees; `box(x, y, w, h, r)`; `rays(cx, cy, r0, r1, n)`; `word("SALE", x, y, size)` small lettering; `place(strokes, x, y, k, rot, flip)` puts one drawing in another; `...thing("bulb")` any ready drawing (200 x 200); `...person({ pose: "sit" })` (1000 high, feet on 0); `svg("M10 10h80v80z")` any SVG path data.

**Options of a stroke:** `w` thickness (1 = normal, .7 for details, 1.5 to 2.5 heavy), `color`, `fill` (yellow red green blue grey orange brown pink purple dark white, or a hex). A filled shape hides what was drawn before it, so go from back to front. White things need `fill: "#fbfbf9"`, otherwise the board shows through.

**Good drawings here:** 4 to 12 strokes, thick outline, one or two flat colours, slightly simple, recognisable as a silhouette. Leave out shading, perspective and texture. Close outlines, let details be thinner. Over about 25 strokes, slide it in with `how: "push"`.

**From an icon or logo:** take the `d` of an SVG with a licence that allows it (Lucide, Tabler, Phosphor are fine) and use `svg(d)`; outline icons work, filled ones become an outline.

Look at it alone: put it in a scene and `python render.py --at 1.5 --w 700`. A general one belongs in `engine/things.js` of this skill as `ART.kettle = o => [...]`; then it shows up in `--things` and every film can use it. New poses go into `POSES` in `engine/people.js`, new clothes into `WEAR`.

# How the engine is put together

`core.js` paths, handwriting, timing inside a drawing (`plan`), the pen tip, the scribble that reveals pictures. `people.js`, `things.js` the drawings. `stage.js` the commands, the timetable (`schedule`), the hand (`handAt`), one frame (`render(c, t)`, always from scratch, so any moment can be drawn alone), the problem list (`review`). `voice.py` one take + Whisper word times into `voice.js`. `score.py` voice, pen noise from the speed of the hand, pops, music, loudness (-15.5 LUFS). `render.py` stills, checks, film; frames that do not change are copied.

Hands are cut-out pictures in `engine/assets`, their nib position in `engine/hands.js`. Another hand: a photo or generated picture of a hand with a marker on plain green, tip at the upper left, wrist leaving at the bottom right, cut out, same size as `pen.webp`, new numbers in `hands.js`.
