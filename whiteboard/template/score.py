"""python score.py -> out/mix.wav: the voice, pen and eraser sounds made from the hand's real speed, small pops, quiet music if board.js names one. render.py runs it."""
import json, pathlib, re, subprocess
import numpy as np
from scipy.signal import butter, sosfilt
from scipy.ndimage import gaussian_filter1d

R = pathlib.Path(__file__).parent; KIT = R / "engine/assets"; TR = json.loads((R / "out/track.json").read_text()); SR, DUR = 48000, TR["dur"]; N = int(SR * DUR); rng = np.random.default_rng(3)
db = lambda v: 10 ** (v / 20)
def load(p, *af): return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), *(["-af", ",".join(af)] if af else []), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).copy()
def band(x, a, b, o=2): return sosfilt(butter(o, [a, b], "band", fs=SR, output="sos"), x)
def put(bus, x, t, g=1.0):
    i = int(max(0, t) * SR); x = x[:max(0, N - i)]; bus[i:i + len(x)] += x * g

def level(x, sec):                                               # smooth loudness, worked out 1000 times a second and stretched back
    h = SR // 1000; e = (x[:len(x) // h * h].reshape(-1, h) ** 2).mean(1); return np.interp(np.arange(len(x)), np.arange(len(e)) * h + h / 2, np.sqrt(gaussian_filter1d(e, sec * 1000) + 1e-9))

# ---- voice: each line of the take goes to its place in the film
voice = np.zeros(N); say = TR["say"]
for k, s in enumerate(say):
    pre = min(.06, s["at"], (s["from"] - say[k - 1]["to"]) / 2 if k else s["from"]); nxt = say[k + 1]["from"] if k + 1 < len(say) else 1e9; pre = max(.01, pre); post = max(.05, min(.28, nxt - s["to"] - .04))   # keep the breath in and the last consonant
    x = load(R / "audio/vo.wav", f"atrim={s['from'] - pre}:{s['to'] + post}", "asetpts=PTS-STARTPTS", "highpass=f=75", "equalizer=f=3200:t=q:w=1:g=1.5")
    n = int(min(.03, pre) * SR); x[:n] *= np.linspace(0, 1, n); m = int(.04 * SR); x[-m:] *= np.linspace(1, 0, m); put(voice, x, s["at"] - pre)
env = level(voice, .02)
if say:
    voice *= np.minimum(1, (env / db(-18)) ** -.35); voice /= np.sqrt(np.mean(voice[env > env.max() * .05] ** 2)) / db(-17.5); env = level(voice, .02)

# ---- pen: hiss whose loudness and brightness follow the hand; every new stroke starts with a tiny tap
T = TR["hand"]; hand = np.array([x[0] for x in T]); P = np.array([[x[1], x[2]] for x in T], float); D = np.array([x[3] for x in T], float)
v = np.r_[0, np.hypot(*np.diff(P, axis=0).T)] * 100; v[np.r_[True, hand[1:] != hand[:-1]]] = 0; v = np.clip(v, 0, 9000)
up = lambda x, s=.6: np.interp(np.arange(N) / SR * 100, np.arange(len(x)), gaussian_filter1d(x, s))
noise, slow = rng.standard_normal(N), 1 + .35 * np.interp(np.arange(N), np.arange(0, N, 400), rng.standard_normal(-(-N // 400)))
is_pen, sfx = np.isin(hand, ["pen", "red", "blue", "green", "hl"]).astype(float), np.zeros(N)
loud = up(D * is_pen * (v / 2600).clip(0, 1.25) ** .6); tone = up((v / 5000).clip(0, 1), 3)
sfx += loud * slow * (band(noise, 900, 2600) * (1 - .5 * tone) + band(noise, 2400, 6200) * (.35 + .5 * tone)) * .06
sfx += up(D * (hand == "metal") * (v / 2600).clip(0, 1.2) ** .6) * slow * band(noise, 2800, 8000) * .035
sfx += up(D * (hand == "erase") * (v / 4000).clip(0, 1.2) ** .7, 1.5) * slow * (band(noise, 250, 1100) * .16 + band(noise, 1100, 3400) * .05)
tap = band(rng.standard_normal(int(.018 * SR)), 700, 3200) * np.exp(-np.linspace(0, 6, int(.018 * SR))); last = -1
for i in np.flatnonzero((D[1:] > 0) & (D[:-1] == 0) & (is_pen[1:] > 0)):
    if i / 100 - last > .07: put(sfx, tap, i / 100, .10 * rng.uniform(.6, 1)); last = i / 100

# ---- things that pop up, are changed or pushed in
def one(name, peak, *af): x = load(KIT / name, "highpass=f=90", *af); s = np.flatnonzero(np.abs(x) > np.abs(x).max() * .05)[0]; x = x[max(0, s - 60):]; return x / np.abs(x).max() * db(peak)
kit = dict(pop=one("pop.mp3", -21), soft=one("pop.mp3", -24, "lowpass=f=1400"), slide=one("paper-slide.mp3", -25)); x = kit["slide"][:int(.35 * SR)]; kit["slide"] = x * np.linspace(1, 0, len(x)) ** .5; seen = {}
for t, k in TR["events"]:
    if t - seen.get(k, -1) < .05: continue
    seen[k] = t; put(sfx, kit[k], t - (.14 if k == "slide" else 0))
    if k == "slide": put(sfx, tap, t, .22)

# ---- quiet bed under everything, musicDb below the voice
bed = np.zeros(N)
if TR["music"]:
    m = TR["music"] if isinstance(TR["music"], dict) else dict(file=TR["music"]); x = load(R / m["file"], f"atrim=start={m.get('from', 0)}", "asetpts=PTS-STARTPTS", "highpass=f=45")[:N]
    if len(x) < N: print(f"!  the music is {len(x) / SR:.0f} s, the film {DUR:.0f} s: it ends early")
    x = x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * db(-17.5 + TR["musicDb"]); k = min(len(x), int(1.6 * SR)); x[-k:] *= np.linspace(1, 0, k) ** 1.5; x[:int(.05 * SR)] *= np.linspace(0, 1, int(.05 * SR)); bed[:len(x)] = x

air = band(rng.standard_normal(N), 150, 4000, 1) * db(-66); duck = 1 - .35 * np.clip(level((env > db(-34)).astype(float), .05) ** 2, 0, 1) if say else 1.6
st = np.stack([voice + sfx * duck + bed + air, voice + np.roll(sfx, 9) * duck * .96 + bed + np.roll(air, 700)], 1); m = int(.3 * SR); st[-m:] *= np.linspace(1, 0, m)[:, None]
def lufs(p): t = subprocess.run(["ffmpeg", "-i", str(p), "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr; s = t[t.rindex("Summary"):]; return float(re.search(r"I:\s+(-?[\d.]+)", s)[1]), float(re.search(r"Peak:\s+(-?[\d.]+)", s)[1])
def save(x, p, gain=0): subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af", f"volume={gain}dB,alimiter=limit=0.68:level=0:attack=2:release=60", "-ar", str(SR), "-c:a", "pcm_s24le", str(p)], input=x.astype(np.float32).tobytes(), check=True)
out = R / "out/mix.wav"; save(st, out); save(st, out, (-15.5 if say else -20) - lufs(out)[0]); a, b = lufs(out); print(f"sound: {a:.1f} LUFS, peak {b:.1f} dB" + ("" if say else "  (no voice yet: python voice.py)"))
