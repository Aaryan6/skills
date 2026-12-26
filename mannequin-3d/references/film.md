# film.json

```json
{"title": "Fix rounded shoulders",
 "size": [1080, 1920],
 "poses": {"deep_squat": {"from": "squat", "hips": [0, -0.32, 0.40]}},
 "shots": [
  {"name": "Squat", "note": "3 x 12", "dur": 3.2, "menu": 0,
   "keys": [[0, "squat_ready"], [1.2, "squat"], [1.5, "squat"], [2.7, "squat_ready"]],
   "muscles": ["quad"], "color": "red", "muscles2": ["glute"], "color2": "orange",
   "camera": {"az": [40, 28], "el": 4, "dist": 5.8, "look": [0, 0, 0.95]},
   "props": ["mat"],
   "callouts": [{"joint": "kneeL", "text": "Knees out", "at": [1.0, 2.2], "offset": [170, -120]}]}],
 "menu": {"items": [{"icon": "legs", "color": "red"}, {"icon": "back"}, {"icon": "arms"}]},
 "sound": {"voice": "voice.mp3", "words": "words.json", "music": "C:/.../track.mp3", "music_from": 8}}
```

## Shot

| Field | Meaning |
|---|---|
| `dur`, `keys` | Seconds. A key is `[time, pose, ease]`; ease = `smooth` (default), `linear`, `snap` (fast start), `drop` (falls). Repeat a pose to hold it |
| `muscles` / `muscles2` | Two glow groups, each with `color` / `color2`: red, orange, teal, green, purple, blue, yellow |
| `glow` / `glow2` | `[[time, 0..1], ...]`. Leave out for the normal rise and fall |
| `camera` | `az` 0 = front, + = body's left side (right in the picture), 180 = back. `el` height angle, `dist` metres, `look` [x, front, up], `lens`. Give two values to move: `"az": [40, 28]`, `"look": [[0,0,1],[0,0,1.2]]` |
| `props` | `"mat"`, `"wall"` (at his back; mat then fits in front), `"bar"` (follows both hands), `"dumbbells"`, `{"box": {"size": [w, d, h], "at": [x, front]}}`, `{"bench": ...}`, `{"ball": {"r": .3, "at": [x, front, up]}}`, `{"mat": {"size": [.9, 2.2], "at": [0, -.2]}}` |
| `grip` | 0 open hand to 1 closed. Automatic 1 with a bar or dumbbells |
| `ground` | true drops the lowest point onto the mat each frame. Set false for hanging, jumping, or a held height |
| `name`, `note` | Text under the action. `"names": false` on the film turns all off |
| `menu` | Which menu item is lit in this shot |
| `hits` | End times of moves that get a whoosh. Default: every change of pose |

Muscles: `pec serr abs oblique trap lat infra delt lowback biceps triceps forearm glute quad adductor ham calf shin`. `infra` is the rotator-cuff area on the shoulder blade, `serr` the finger shapes on the ribs.

Menu icons: `chest abs shoulders arms back glutes legs hams`.

Words file: `[{"text": "Your", "start": 0.0, "end": 0.2}, ...]`. Captions show four words at a time.

## Poses

Ready ones are in `scripts/poses.json`. Draw them all: `film.py poses out.jpg` (or `film.py poses out.jpg squat,lunge`).

Every vector is **[out, front, up]**: out = away from the middle, front = where he faces, up. Lengths in metres for points; directions need no length. He is 1.69 m tall, hips at 0.855, arm 0.57 to the wrist, leg 0.77 to the ankle.

- `hips` [side, front, up]: hip position. `pitch`: + bows forward, -90 lies on the back, 90 lies face down. `roll`, `turn` in degrees.
- `bend` [forward, sideways, twist] of the spine. `head` [nod, tilt, turn].
- `arms` for both, or `armL` / `armR`. Two ways:
  - **Directions:** `upper` and `fore`, relative to the chest, so they ride along when he bends. Add `"world": true` to keep them relative to the room (arms hanging in a hinge).
  - **Fixed point:** `hand` [out, front, up] in the room, plus `elbow` = which way the elbow points. Use for hands on the floor, a wall, a knee.
  - `palm` = where the palm faces, `fingers` = where they point.
- `legs`, or `legL` / `legR`:
  - **Fixed point:** `foot` = ankle position (0.085 up when flat), `knee` = which way the knee points.
  - **Directions:** `upper` and `lower`, relative to the hips.
  - `set`: `flat`, `tuck` (on the ball of the foot, heel up; ankle about 0.19), `point`, `relax`. Or `toe` and `top` directions.
- `{"from": "squat", ...}` changes only what you list.

Between two keys, fixed points move in a straight line and directions turn on an arc. For planted hands or feet use fixed points in both keys, or they slide.

**Contact:** `check.py squat,lunge` prints the lowest point of head, upper back, hips, feet, knees, hands and elbows above the mat in cm. `check.py fit lunge legR.foot.2,hips.2 footL=0,footR=0,kneeR=5` changes the listed numbers in poses.json until the parts sit at those heights (one to two minutes). `check.py drop lunge,plank` moves whole poses so the lowest point is at height 0.

Keep every pose at true height (lowest point at 0). Otherwise a hand or foot fixed to the floor ends up in the air.

## Why it is built this way

- **EEVEE, not Cycles:** Cycles took minutes per frame on 4 GB. EEVEE needs about 2.9 times the light power; that factor is already in `film.py`.
- **"Standard" colour, not AgX:** AgX turned the red glow pink.
- **Glow is part of the skin material:** each muscle is a distance-to-edge value per point, so the fill and the bright outline bend with the body. Bloom is added after, from the glow only.
- **Own skinning** (`rig.py`): Blender's normal deform folded the armpit and pinched twisted forearms. This one spreads the twist over five steps per arm bone and smooths the shoulder.
- **Body:** Blender Studio's CC0 male base mesh, with muscles deepened, a blank egg head and longer, leaner arms (`scripts/sculpt/`: sculpt, then arms, weights, shorts). No credit needed.
- Do not run two renders at once. A laptop GPU gets hot in long ones (86 C on an RTX 3050).

## Sound

No music is included. Set `sound.music` to a track you have the rights to. `assets/whoosh.wav` and `assets/menu.wav` are made by `scripts/sounds.py`; replace them with your own if you like.

## Example

`example-film.json` made `example-three-moves.mp4` (a half-size draft: squat, curl, bridge, menu, callout; sound removed).
Not tried yet: voice with captions, and the box, bench and ball props. Check a still first when you use them.
