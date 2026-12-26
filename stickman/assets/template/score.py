"""node checks.js && python score.py -> out/score.wav. Effects are made here and placed from events.json (steps, landings, pops, taps...).
Music: MOVIE.music in scene.js is 'calm' | 'bright' | 'tense' | 'none' (made here, original) or a path to a track (it is trimmed and faded, never looped)."""
import json, pathlib, subprocess, sys, wave
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

ROOT = pathlib.Path(__file__).parent; EV = json.loads((ROOT / "events.json").read_text()); DUR = EV["duration"]
SR = 48000; N = int(SR * DUR); T = np.arange(N) / SR; R = np.random.default_rng(4)
hz = lambda m: 440 * 2 ** ((m - 69) / 12); filt = lambda x, f, kind="low", o=2: sosfilt(butter(o, np.array(f) / (SR / 2), kind, output="sos"), x)
ax = lambda s: np.arange(int(SR * s)) / SR; hiss = lambda t: R.standard_normal(len(t))
music, fx = np.zeros((2, N)), np.zeros((2, N))


def put(bus, x, t, g=1., pan=0.):
    i = int(t * SR)
    if i < 0: x, i = x[-i:], 0
    if i < N: x = x[:N - i]; bus[0, i:i + len(x)] += x * g * np.cos((pan + 1) * np.pi / 4); bus[1, i:i + len(x)] += x * g * np.sin((pan + 1) * np.pi / 4)


# --- effects, quiet and dry
def step(): t = ax(.14); f = R.uniform(78, 104); return np.sin(2 * np.pi * (f + 55 * np.exp(-t * 70)) * t) * np.exp(-t * 40) * .8 + filt(hiss(t), [400, 2600], "band") * np.exp(-t * 80) * .5
def land(): t = ax(.3); return np.sin(2 * np.pi * (58 + 70 * np.exp(-t * 40)) * t) * np.exp(-t * 17) + filt(hiss(t), [200, 1800], "band") * np.exp(-t * 40) * .5
def thud(): t = ax(.45); return np.sin(2 * np.pi * (46 + 80 * np.exp(-t * 34)) * t) * np.exp(-t * 11) + filt(hiss(t), [120, 1200], "band") * np.exp(-t * 26) * .8
def whoosh(): t = ax(.42); u = t / .42; return (filt(hiss(t), [500, 1500], "band") * (1 - u) + filt(hiss(t), [1200, 3800], "band") * u) * np.sin(np.pi * u ** .7) ** 2 * .9
def pop(): t = ax(.12); return np.sin(2 * np.pi * (420 * t + 1300 * t * t * 2)) * np.exp(-t * 34) * np.clip(t / .002, 0, 1)
def tap(): t = ax(.05); return filt(hiss(t), [1500, 5200], "band") * np.exp(-t * 170) + np.sin(2 * np.pi * R.uniform(280, 360) * t) * np.exp(-t * 120) * .3
def clap(): t = ax(.16); return filt(hiss(t), [800, 3600], "band") * (np.exp(-t * 45) + .6 * np.exp(-np.abs(t - .012) * 300))
def ding(): t = ax(1.3); return sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, a, d in ((1318, .6, 4), (1976, .4, 5), (2637, .15, 8)))
FX = dict(step=(step, .075), land=(land, .34), thud=(thud, .5), whoosh=(whoosh, .16), pop=(pop, .2), tap=(tap, .09), clap=(clap, .22), ding=(ding, .13))
for e in EV["events"]:
    if e["k"] not in FX: sys.exit(f"no sound called {e['k']}. Known: {', '.join(FX)}")
    fn, g = FX[e["k"]]; put(fx, fn(), e["t"], g * e["g"] * R.uniform(.88, 1.1), float(np.clip(e["x"] * 2 - 1, -1, 1)) * .5)

# --- music
MOOD = dict(calm=([[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 59, 62], [45, 52, 57, 64]], 84, 1700), bright=([[48, 55, 64, 67], [43, 55, 59, 62], [45, 52, 60, 64], [41, 53, 57, 60]], 108, 3000), tense=([[45, 52, 57, 60], [41, 48, 56, 60], [45, 51, 57, 60], [44, 50, 56, 59]], 72, 900))
want = EV["music"]
if want in MOOD:
    chords, bpm, bright = MOOD[want]; beat = 60 / bpm; bar = beat * 4; n = 0
    while n * bar < DUR:
        ch = chords[n % 4]; t = ax(bar + 1.2); env = np.clip(t / .6, 0, 1) * np.clip((bar + 1.2 - t) / 1.2, 0, 1)
        for k, m in enumerate(ch):
            for d in (-.06, .06): put(music, filt(sum(np.sin(2 * np.pi * hz(m + d) * h * t + R.random() * 6) / h ** 1.5 for h in range(1, 7)) * env, bright * .5), n * bar - .1, .03, d * 9)
        for i, k in enumerate([0, 2, 1, 3, 2, 1, 3, 2] if want != "tense" else [0, None, None, 1, None, 0, None, None]):      # soft plucked line on eighths
            if k is None: continue
            u = ax(1.1); f = hz(ch[k] + 12); put(music, filt(sum(a * np.sin(2 * np.pi * f * h * u) * np.exp(-u * (3 + 2 * h)) for h, a in ((1, 1), (2, .35), (3, .12))) * np.clip(u / .004, 0, 1), bright), n * bar + i * beat / 2, .055 * (1.25 if i % 4 == 0 else .85), (-1) ** i * .25)
        u = ax(beat * 1.9); put(music, np.sin(2 * np.pi * hz(ch[0] - 12) * u) * np.exp(-u * 1.8) * np.clip(u / .01, 0, 1), n * bar, .1)
        n += 1
elif want and want != "none":
    p = pathlib.Path(want); p = p if p.is_absolute() else ROOT / p
    if not p.exists(): sys.exit(f"music not found: {p}")
    raw = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), "-t", str(DUR), "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).T.astype(float)
    raw = raw / (np.sqrt((raw ** 2).mean()) + 1e-9) * .05; music[:, :raw.shape[1]] += raw[:, :N]
    if raw.shape[1] < N - SR // 2: print(f"NOTE: the track is only {raw.shape[1] / SR:.1f}s of {DUR:.1f}s; pick a longer one, it is not looped")
music *= np.clip((DUR - T) / .8, 0, 1) * np.clip(T / .05, 0, 1)

# --- a small room, then the master (render.py sets the final loudness)
L = int(SR * 1.3); tt = np.arange(L) / SR; ir = np.stack([filt(R.standard_normal(L) * np.exp(-tt * 5), 4200) for _ in range(2)]); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
wet = lambda b, g: np.stack([fftconvolve(b[c], ir[c])[:N] for c in range(2)]) * g
mix = music + wet(music, .22) + fx + wet(fx, .16); mix = np.stack([filt(c, 28, "high") for c in mix]) * np.clip((DUR - T) / .12, 0, 1)
mix = np.tanh(mix / (np.abs(mix).max() + 1e-9) * 1.1) * .8 if np.abs(mix).max() > 0 else mix
(ROOT / "out").mkdir(exist_ok=True)
with wave.open(str(ROOT / "out/score.wav"), "wb") as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((mix.T * 32767).astype("<i2").tobytes())
db = lambda b: 20 * np.log10(np.sqrt((b ** 2).mean()) + 1e-9); print(f"sound: music {db(music):.0f} dB, effects {db(fx):.0f} dB")
