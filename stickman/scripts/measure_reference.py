"""python measure_reference.py ref.mp4 outdir   (only for matching a reference clip)
Follows every accent-coloured band, links them into walkers and prints ready crowd entries [t0, speed, y, slope],
plus tracks.png: x against time (each slanted line is one walker, its slope is the speed)."""
import subprocess, sys, pathlib, numpy as np, cv2
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
src, out = sys.argv[1], pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-vf", "scale=720:1280,fps=30", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
V = np.frombuffer(raw, np.uint8).reshape(-1, 1280, 720, 3); P = []
for i, f in enumerate(V):
    f = f.astype(int); m = ((f[..., 0] > 110) & (f[..., 0] > 2.2 * f[..., 1])).astype(np.uint8)   # red; change the test for another accent
    n, _, s, c = cv2.connectedComponentsWithStats(m); P += [(i, *c[k]) for k in range(1, n) if s[k, 4] > 60]
P = np.array(P); tr = []
for f in range(len(V)):
    B = P[P[:, 0] == f][:, 1:]; cand = []
    for ti, T in enumerate(tr):
        lf, lx, ly = T[-1]; d = f - lf
        if d > 22: continue          # hidden behind someone for up to 0.7 s is still the same walker
        a = T[max(0, len(T) - 20)]; v = (lx - a[1]) / max(1, lf - a[0]) if len(T) > 8 else 2.3
        cand += [(e + d * .5, ti, bi) for bi, b in enumerate(B) if (e := abs(b[0] - lx - v * d) + 3 * abs(b[1] - ly)) < 16 + d * .8]
    ut, ub = set(), set()
    for e, ti, bi in sorted(cand):
        if ti in ut or bi in ub: continue
        ut.add(ti); ub.add(bi); tr[ti].append((f, *B[bi]))
    tr += [[(f, *b)] for bi, b in enumerate(B) if bi not in ub]
rows = []
for T in map(np.array, tr):
    if len(T) < 18 or T[-1, 1] - T[0, 1] < 30: continue
    v, c = np.polyfit(T[:, 0] / 30, T[:, 1], 1); m, y0 = np.polyfit(T[:, 1], T[:, 2], 1); rows.append((y0, -c / v, v, m, len(T)))
for y0, t0, v, m, n in sorted(rows): print(f"y {y0:4.0f}  [{t0:.2f}, {v:.0f}, {y0:.0f}, {m:.3f}]   seen in {n} frames")
plt.figure(figsize=(9, 11)); plt.scatter(P[:, 1], P[:, 0] / 30, c=P[:, 2], s=4, cmap="turbo"); plt.colorbar(label="y"); plt.gca().invert_yaxis(); plt.xlabel("x"); plt.ylabel("s"); plt.savefig(out / "tracks.png")
