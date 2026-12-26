"""python render.py                 -> checks, sound, then out/film.mp4
   python render.py --at all        -> check/sheet.png: one still after every drawing
   python render.py --at 1,5.5      -> stills at these seconds (--w 700 bigger, --zoom x,y,w,h close-up in board pixels)
   python render.py --check         -> timings and problems only
   python render.py --things        -> check/things.png: every ready drawing    --people: every pose, mood and piece of clothing
   python render.py --silent        -> picture only    --same-sound: do not mix the sound again"""
import argparse, base64, functools, http.server, io, json, os, pathlib, shutil, subprocess, sys, threading, time
from concurrent.futures import ProcessPoolExecutor
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).parent.resolve()
FPS = 30


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


class Server(http.server.ThreadingHTTPServer): request_queue_size = 128          # the default of 5 drops pictures when many pages load at once


def open_page(p):
    # a tiny file server inside this process: canvas may not read back images loaded from file://
    srv = Server(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    b = p.chromium.launch(channel="chrome")
    pg = b.new_page(viewport={"width": 400, "height": 700})
    errors = []; pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(f"http://127.0.0.1:{srv.server_port}/index.html?render")
    try: pg.evaluate("ready.then(() => 1)")
    except Exception as e:
        b.close(); sys.exit("board.js does not run: " + "; ".join(errors or [str(e).splitlines()[0]]))
    return b, pg


def shoot(job):
    """frames that are the same picture as the one before are copied, not drawn again"""
    a, z, width, folder = job; last = None
    with sync_playwright() as p:
        b, pg = open_page(p)
        for i in range(a, z):
            if last is None or not pg.evaluate("i => same(i)", i): last = base64.b64decode(pg.evaluate("([i, w]) => shot(i, w)", [i, width]))
            (folder / f"{i:05d}.jpg").write_bytes(last)
        b.close()


def tell(info):
    print(f"{info['w']}x{info['h']}  {info['dur']:.1f} s")
    for a, b, say in info["scenes"]: print(f"  {a:6.2f} - {b:6.2f}  {say}")
    print("\n".join("!  " + w for w in info["warn"]) or "no problems found")


def grid(cells, path, cols):
    from PIL import Image
    w, h = cells[0].size; im = Image.new("RGB", ((w + 6) * cols, (h + 6) * -(-len(cells) // cols)), "#888")
    for n, c in enumerate(cells): im.paste(c, (n % cols * (w + 6), n // cols * (h + 6)))
    path.parent.mkdir(exist_ok=True); im.save(path); print(path)


def stills(pg, info, a):
    from PIL import Image, ImageDraw
    ts = info["marks"] if a.at == "all" else [float(t) for t in a.at.split(",")]; W, H = info["w"], info["h"]; pw = a.w or (480 if W > H else 300)
    pages = [ts[i:i + 24] for i in range(0, len(ts), 24)]
    for k, part in enumerate(pages):
        cells = []
        for t in part:
            im = Image.open(io.BytesIO(base64.b64decode(pg.evaluate("([i, w]) => shot(i, w)", [min(info["frames"] - 1, round(t * FPS)), W if a.zoom else pw]))))
            if a.zoom: x, y, w, h = map(int, a.zoom.split(",")); im = im.crop((x, y, x + w, y + h)); im = im.resize((a.w or 600, round(h * (a.w or 600) / w)), Image.LANCZOS)
            ImageDraw.Draw(im).text((8, 6), f"{t:.2f}", fill="#c0209a", font_size=20); cells.append(im)
        grid(cells, ROOT / "check" / (a.out + (f"{k + 1}" if len(pages) > 1 else "") + ".png"), max(1, min(len(cells), 2000 // cells[0].width)))


CAT = """([list, cw, ch, cols]) => { const rows = Math.ceil(list.length / cols), o = new OffscreenCanvas(cols * cw, rows * ch), c = o.getContext('2d'); c.fillStyle = '#f4f4f1'; c.fillRect(0, 0, o.width, o.height); const bad = [];
  list.forEach(([label, what, opt], n) => { const x = n % cols * cw, y = Math.floor(n / cols) * ch; c.save(); try { const S = shape({ k: 'draw', what, size: Math.min(cw, ch) * .74, at: [x + cw / 2, y + ch / 2 - 10], ...opt }); if (S.some(s => s.pts.some(p => !isFinite(p[0] + p[1])))) bad.push(label + ' NaN'); ink(c, S); } catch (e) { bad.push(label + ': ' + e.message); } c.restore(); c.fillStyle = '#b0208a'; c.font = '17px Segoe UI'; c.textAlign = 'center'; c.fillText(label, x + cw / 2, y + ch - 8); });
  return o.convertToBlob({ type: 'image/png' }).then(b => new Promise(r => { const f = new FileReader(); f.onload = () => r([f.result.split(',')[1], bad]); f.readAsDataURL(b); })); }"""


def catalogue(pg, name, items, cw, ch, cols):
    png, bad = pg.evaluate(CAT, [items, cw, ch, cols]); f = ROOT / "check" / (name + ".png"); f.parent.mkdir(exist_ok=True); f.write_bytes(base64.b64decode(png)); print(f, *bad, sep="\n")


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("--at"); a.add_argument("--w", type=int); a.add_argument("--zoom"); a.add_argument("--out", default="sheet"); a.add_argument("--check", action="store_true")
    a.add_argument("--things", action="store_true"); a.add_argument("--people", action="store_true"); a.add_argument("--silent", action="store_true"); a.add_argument("--same-sound", action="store_true"); a.add_argument("--workers", type=int, default=max(2, min(8, (os.cpu_count() or 4) - 2)))
    a = a.parse_args(); t0 = time.time()
    with sync_playwright() as p:
        b, pg = open_page(p); info = pg.evaluate("info()")
        if a.things: catalogue(pg, "things", [[k, k, {}] for k in pg.evaluate("Object.keys(ART)")], 220, 220, 9)
        if a.people:
            catalogue(pg, "poses", [[k, "person", {"pose": k}] for k in pg.evaluate("Object.keys(POSES)")], 240, 270, 8)
            catalogue(pg, "faces", [[k, "person", {"mood": k}] for k in pg.evaluate("Object.keys(MOODS)")] + [[k, "person", {"wear": [k]}] for k in pg.evaluate("Object.keys(WEAR)")], 240, 300, 8)
        if a.things or a.people: return
        tell(info)
        if a.at: stills(pg, info, a)
        if a.at or a.check: return
        out = ROOT / "out"; out.mkdir(exist_ok=True); (out / "track.json").write_text(json.dumps(pg.evaluate("track()"))); b.close()
    if not a.silent and not (a.same_sound and (out / "mix.wav").exists()): subprocess.run([sys.executable, str(ROOT / "score.py")], check=True)
    tmp = out / "frames"; shutil.rmtree(tmp, ignore_errors=True); tmp.mkdir(); n, step = info["frames"], 45
    with ProcessPoolExecutor(a.workers) as ex:
        list(ex.map(shoot, [(k, min(n, k + step), info["w"], tmp) for k in range(0, n, step)]))
    film = out / "film.mp4"; sound = [] if a.silent else ["-i", str(out / "mix.wav"), "-c:a", "aac", "-b:a", "224k"]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", str(FPS), "-i", str(tmp / "%05d.jpg"), *sound, "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-vf", "scale=in_range=pc:out_range=tv:out_color_matrix=bt709", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-t", str(n / FPS), "-movflags", "+faststart", str(film)], check=True)
    shutil.rmtree(tmp); print(f"{film}  {info['w']}x{info['h']}, {n / FPS:.1f} s, made in {time.time() - t0:.0f} s")


if __name__ == "__main__": main()
