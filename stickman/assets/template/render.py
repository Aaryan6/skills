"""python render.py                   -> out/film.mp4 (30 fps, with sound: runs checks.js and score.py first)
   python render.py --at 0,1.5,3      -> check/sheet.png, stills in a row        (--at all = one still every half second)
   python render.py --at 1,1.2,1.4 --who me   -> close crops of one person, nobody else drawn (for pose work)
   python render.py --actions paper   -> check/actions.png, every action as a still in that look"""
import argparse, base64, io, pathlib, shutil, subprocess, sys, time
from concurrent.futures import ProcessPoolExecutor
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).parent.resolve()


def page(p, name="index.html?render"):
    pg = p.chromium.launch(channel="chrome").new_page()      # the installed Chrome
    pg.on("pageerror", lambda e: (print("SCENE ERROR:", e, file=sys.stderr)))
    pg.goto((ROOT / name.split("?")[0]).as_uri() + "?" + name.split("?")[1]); pg.evaluate("window.ready")
    return pg


def shoot(job):
    k, step, folder = job
    with sync_playwright() as p:
        pg = page(p)
        for i in range(k, pg.evaluate("FRAMES"), step): (folder / f"{i:05d}.png").write_bytes(base64.b64decode(pg.evaluate(f"frame({i})")))


def sheet(at, who):
    from PIL import Image, ImageDraw
    with sync_playwright() as p:
        pg = page(p); n = pg.evaluate("FRAMES"); W, H = pg.evaluate("MOVIE.px"); times = [i / 2 for i in range(int(n / 15) + 1)] if at == "all" else [float(t) for t in at.split(",")]
        w, h = (300, 330) if who else (round(560 * W / max(W, H)), round(560 * H / max(W, H))); per = min(len(times), 1900 // w); S = Image.new("RGB", (w * per, h * ((len(times) + per - 1) // per)))
        for i, t in enumerate(times):
            f = min(n - 1, round(t * 30)); im = Image.open(io.BytesIO(base64.b64decode(pg.evaluate(f"frame({f}, .6667, {who!r})" if who else f"frame({f}, .6667)")))).convert("RGB")
            if who:
                x, y = pg.evaluate(f"""(() => {{ const T = {f} / FPS, S = shotAt(T), t = T - S.t0, p = S.people[0]; if (!p) return [0, 330]; const z = S.zoom(t); return [S.W / 2 + (p.x(t) - S.cx(t)) * z, S.H / 2 + (p.y(t) - p.e(t) - S.cy(t)) * z]; }})()"""); im = im.crop((int(x) - 150, int(y) - 290, int(x) + 150, int(y) + 40))
            else: im = im.resize((w, h), Image.LANCZOS)
            ImageDraw.Draw(im).text((6, 5), f"{t:g}", fill=(255, 90, 60)); S.paste(im, (i % per * w, i // per * h))
    save(S, "sheet.png")


def actions(look):
    from PIL import Image
    with sync_playwright() as p:
        pg = page(p); S = Image.open(io.BytesIO(base64.b64decode(pg.evaluate("""(look) => { const N = Object.keys(ACT), k = 10, c = document.createElement('canvas'); c.width = 190 * k; c.height = 214 * Math.ceil(N.length / k); const x = c.getContext('2d');
          N.forEach((n, i) => { x.setTransform(.79, 0, 0, .79, i % k * 190, Math.floor(i / k) * 214); x.save(); x.beginPath(); x.rect(0, 0, 240, 270); x.clip(); actionCell(x, n, { fall: .5, jump: .5, trip: 1, throw: .5, kick: .4, bow: .8, highfive: .5, idea: .25, hammer: .45, punch: .15, drink: .9, lift: 1.7 }[n] ?? 1.13, look); x.restore(); }); return c.toDataURL().slice(22); }""", look))))
    save(S.convert("RGB"), "actions.png")


def save(im, name): (ROOT / "check").mkdir(exist_ok=True); im.save(ROOT / "check" / name); print(ROOT / "check" / name)


def main():
    a = argparse.ArgumentParser(); a.add_argument("--at"); a.add_argument("--who"); a.add_argument("--actions", nargs="?", const="studio"); a.add_argument("--workers", type=int, default=6); a = a.parse_args()
    if a.actions: return actions(a.actions)
    if a.at: return sheet(a.at, a.who)
    subprocess.run(["node", str(ROOT / "checks.js")], check=True); subprocess.run([sys.executable, str(ROOT / "score.py")], check=True)
    tmp = ROOT / "out/frames"; shutil.rmtree(tmp, ignore_errors=True); tmp.mkdir(parents=True); t0 = time.time()
    with ProcessPoolExecutor(a.workers) as ex: list(ex.map(shoot, [(k, a.workers, tmp) for k in range(a.workers)]))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", str(tmp / "%05d.png"), "-i", str(ROOT / "out/score.wav"), "-af", "loudnorm=I=-15:TP=-1.5:LRA=9,aresample=48000", "-c:a", "aac", "-b:a", "224k", "-shortest",
                    "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-x264-params", "aq-mode=3:aq-strength=1.1", "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", str(ROOT / "out/film.mp4")], check=True)
    shutil.rmtree(tmp); print(ROOT / "out/film.mp4", f"in {time.time() - t0:.0f}s")


if __name__ == "__main__": main()
