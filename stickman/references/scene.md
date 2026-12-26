# scene.js, all of it

```js
film({
  size: [1080, 1920],            // or [1920, 1080], [1080, 1080]
  look: 'paper',                 // studio | paper | chalk | flat | clean
  colors: { accent: '#2563eb' }, // change any colour of the look: bg body line ink accent prop edge
  music: 'calm',                 // calm | bright | tense | none | 'path/to/track.mp3'
  fade: 0.25,                    // fade at the very end, 0 for a loop
  shots: [ { len: 4, ... }, { len: 3, ... } ],   // hard cuts between shots
});
```
The picture is 720 x 1280 units upright, 1280 x 720 wide, 720 x 720 square, whatever the output size. y grows down. Time is seconds **inside the shot**.
Any number of a prop, camera or light can be keys instead: `x: '0:100 1.5:300'` glides from 100 to 300.

## A shot
`len`, `floor` (y of the floor), `people`, `props`, `text`, `camera`, `ground`, `look`, `colors`, `light` (studio only, 0..1, can be keys), `lightX` (0..1), `sounds: [[2.1, 'thud']]` (step land thud whoosh pop tap clap ding).

- `camera: { zoom, x, y }` in picture units, `follow: 'me'` keeps someone centred (`lead: 80` looks ahead), `shake: [[2.4, 1]]`.
- `ground: [[200, 40], [300, 80], [420, 0]]` = from x 200 the ground is 40 high, and so on. Steps, ledges, pits (`-9000`). People walk up and down it by themselves.
- `text: [{ from, to, text: 'Two\nlines with *accent*', y, x, size, color }]`. In 9:16 keep y between 150 and 330, size 46 to 70. No `from` means it is there at frame 0.

## A person
```js
{ id: 'me', x: 100, size: 1.6, wears: ['glasses', 'tie:#2563eb'], color: '#e23a24', dir: 'left',
  do: [ [0, 'walk', { to: 300 }], [1.6, 'think'], [3, 'idea'] ] }
```
Also `y` (own floor line, for depth), `z` (in front of or behind others), `up` (starts this high), `face: false`, `build: 'line' | 'solid'`, `weight` (line thickness), `head`, `ink`, `says: [[1, 2.4]]` (mouth moves then), `from` / `to` (seconds he exists).

He keeps his place, height and direction from one action to the next, and blends between them.

**Options every action takes:** `dir: 'left' | 'right' | 'front' | 'back'`, `feel`, `at` (look at a person or prop id, or `[x, y]`; he turns to it), `blend` (seconds, default .3), `pose: { ... }` (change numbers), `place: true` (walk on the spot).

**Getting around** (`to`: x, `speed` px/s or `in` seconds): walk (`how: 'sad' | 'proud' | 'happy'`), run, sneak, push, pull, carry (`high: true` overhead), crawl, swim, fly, float, jump (`to`, `high`, `onto`: height to land on), fall (`to`, `drop` px, or `land: true` to stop on the ground), climb (`up` px), trip, hang, balance.
**Resting:** stand, sit (`seat` height, 54 fits the chair), sitfloor, lie, sleep, crouch, kneel, meditate (`float: true`).
**Hands:** type (`seat`, or `stand: true`), phone, read, write, drink, lift, hammer, throw, punch, kick, hold (`high`), give.
**Talking and feeling:** talk, shout, listen, whisper, think, idea, shrug, point (`at`), wave, cheer, clap, dance, panic, facepalm, sad, cry, angry, scared, tired, proud, folded, search, look (`turn` degrees, `up`, `down`), stop, bow, salute, shake, highfive, hug, back.

**Feelings:** neutral happy joy sad worried scared shocked angry tired bored smug asleep focus pain proud confused.
**Clothes** (`name` or `name:#colour`): glasses shades cap hardhat crown gradcap headphones short long bun (hair) blindfold tie cape backpack dress.

**Crowd:** `people: [ ...crowd({ n: 40, rows: 4, x0: -900, x1: 640, y0: 660, y1: 960, near: 1.3, far: .8, wears, color, do: [[0, 'walk', { by: 800 }]] }), { id: 'me', ... } ]`. Inside a crowd use `by` (distance) instead of `to`. Start `x0` far outside the picture so nobody runs out.

## A prop
```js
{ is: 'laptop', id: 'pc', x: 440, up: 126, size: 1.7 }
```
`x`, `y` (default floor), `up` (above it), `size`, `rot`, `alpha`, `color`, `from`, `to` (pops in and fades out, with a sound; `sound: false`, `pop: false`), `z`, and `value` 0..1 for "how much": `value: '1:0 2:1'` opens a door, grows a chart, lights a bulb.

**Attached:**
- `on: 'me'` floats over his head (`dx`, `dy`).
- `held: { by: 'me', hand: 'a' | 'b' | 'both', from, to }` sits in his hand and is put away at `to`. Add `x` and it is picked up from there at `from`. `throw: [vx, vy], spin, drop: landing height` throws it at `to` (vy above 0 is upward); `drop: 0` alone lets it fall.
- `pushed: { by: 'me', dx: 142, from, to }` moves along in front of him.

**Kinds:** box (`w h text`), rock (`r`), ball (`r`), desk (`w`), chair, bed, laptop, phone, book, paper, mug, bag, sign (`text w h post`, `post: 0` for a hand-held card), bulb, clock (`value` turns), door, ladder (`h`), wall (`w h`), bars / graph (`values w h`), screen (`text w h`), text (`text fs`), arrow (`l`, `rot`), coin, money, heart, star, trophy, flag, hammer, magnifier, barbell, umbrella, cloud (`rain: true`), fire, tree, gear, scribble, zzz, drops (sweat), lines (burst), bubble (`text`, `think: true`, `side: 'left'`, `fs`).

**Which hand holds:** phone `b`, drink `b`, hammer `a`, throw `a`, give `b`, read / hold / carry / lift `both`.
**Sizes that fit a person of size 1:** chair 42 high, desk 74, box to push 120 to 135 high with `dx` about 114 for a 120 wide box. Multiply everything by the person's size.
**Two people:** handshake and high five meet at about 102 x size apart, hug at 60 x size. One faces right, the other `dir: 'left'`.

## New actions

A pose is a set of numbers. A figure is 180 tall, standing at 0,0 with y down. Pose him facing us or facing **right**; left is mirrored for you. `a` is the hand and foot on the left of the screen when he faces us, and the near one when he faces right.

| numbers | meaning |
|---|---|
| `ax ay bx by` | hands, measured from the neck. Hanging: ±37, 68. On the hips: ±21, 46. On the head: ±23, -36. Straight up: ±30, -45. Arms wide: ±74, 5. To the mouth: 9, -12. Reach is 62 from the shoulder |
| `fax fay fap fbx fby fbp` | feet: x, y (0 on the floor, negative is up), pitch |
| `yaw` | 0 faces us, 76 side, 180 back |
| `lean`, `spin` | tilt of the upper body; rotation of the whole figure round the hips |
| `drop`, `up`, `hx` | hips down (0..75), whole body up, hips sideways |
| `nod`, `hy`, `sh` | head tilt, head turn, shoulders up |
| `oa ob pa pb` | open hand 0..1, pointing finger 0..1 |
| `eye arc brow lid mo mc lx ly` | the face: eye size, happy arcs, brow, lid, mouth open, mouth curve, look direction |

Start from `FRONT({...})`, `HALF({...})` (three-quarter), `SIDE({...})` or `BACK({...})` and give only what differs. `t` = seconds since it began, `d` = seconds it lasts. Helpers: `smooth(a, b, t)` 0 to 1, `bump(a, b, t)` there and back, `osc(t, hz)` -1..1, `noise(t, seed)`, `lerp`.

```js
ACT.juggle = (o, t) => FRONT({ ax: -30, ay: 26 - 12 * Math.abs(osc(t, 1)), bx: 30, by: 26 - 12 * Math.abs(osc(t, 1, 1.6)), oa: .6, ob: .6, ly: -1, ...FEEL.focus });
MOVE.skate = MOVE.walk;                                   // moves with "to" like walking
ACT.skate = (o, t) => SIDE({ lean: 14, drop: 10, fax: -20 - 10 * osc(t, .6), fbx: 16 });
SOUND.juggle = (a) => every(a.gap, .5, .1, 'tap');
PROP.pizza = (c, o, t, L) => { c.fillStyle = '#f2b84b'; poly(c, [[-26, -50], [26, -50], [0, 0]]); c.fill(); c.stroke(); };   // 0,0 = bottom centre, colours already set
WEAR.scarf = { body: ({ c, j, col }) => { c.fillStyle = col; c.beginPath(); c.roundRect(j.neck[0] - 14, j.neck[1] - 4, 28, 10, 5); c.fill(); } };
LOOK.night = { ...LOOK.chalk, bg: '#10142a', head: '#10142a', accent: '#ff8a5c' };
```
Put these above `film({...})`. Colours are written as `#rrggbb`.
