#!/usr/bin/env python3
"""Cinema Cut CLI: prep, beat-map, B-roll fetch/screen, film-graded 9:16 render, mix, and QA.

Portable, zero-hardcoded-path engine for the cinema-cut agent skill.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import shutil
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parent.parent
DEFAULT_FONT = SKILL_DIR / "assets" / "Inter-Bold.ttf"
WD, HT = 1080, 1920
AMB = (242, 151, 39)
BONE = (248, 245, 240)
DARK_INK = (17, 16, 14)


def run(cmd: list[str], capture: bool = False, check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=capture, text=capture, check=check)


def probe(path: Path) -> dict:
    r = run([
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration:stream=codec_type,width,height,r_frame_rate",
        "-of", "json", str(path),
    ], capture=True)
    data = json.loads(r.stdout)
    out = {"duration": float(data.get("format", {}).get("duration", 0.0)), "width": 0, "height": 0, "fps": 30.0}
    for s in data.get("streams", []):
        if s.get("codec_type") == "video":
            out["width"] = int(s.get("width", 0))
            out["height"] = int(s.get("height", 0))
            num, _, den = str(s.get("r_frame_rate", "30/1")).partition("/")
            out["fps"] = float(num) / float(den or 1)
            break
    return out


def detect_letterbox(video: Path) -> tuple[int, int]:
    """Detect non-black vertical bounds (y0, y1) across 5 sampled frames."""
    import numpy as np
    info = probe(video)
    w, h, dur = info["width"], info["height"], max(info["duration"], 1.0)
    if w == 0 or h == 0:
        return (0, h)
    samples = [min(dur * f, max(0.0, dur - 0.2)) for f in (0.15, 0.35, 0.55, 0.75, 0.88)]
    row_max = np.zeros(h, dtype=np.float32)
    for t in samples:
        p = subprocess.run([
            "ffmpeg", "-v", "error", "-ss", f"{t:.2f}", "-i", str(video),
            "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "gray", "-",
        ], capture_output=True)
        if len(p.stdout) == w * h:
            arr = np.frombuffer(p.stdout, np.uint8).reshape(h, w)
            row_max = np.maximum(row_max, arr.mean(axis=1))
    valid = np.where(row_max > 14.0)[0]
    if len(valid) < h * 0.3:
        return (0, h)
    y0 = max(0, int(valid[0]) + 2)
    y1 = min(h, int(valid[-1]) - 2)
    y0 = (y0 // 2) * 2
    y1 = (y1 // 2) * 2
    return (y0, y1) if (y1 - y0) >= 200 else (0, h)


# ---------- 1. prep ----------
def cmd_prep(args: argparse.Namespace) -> None:
    src = Path(args.input).resolve()
    proj = Path(args.project).resolve()
    (proj / "source").mkdir(parents=True, exist_ok=True)
    (proj / "clips").mkdir(parents=True, exist_ok=True)
    (proj / "work" / "sheets").mkdir(parents=True, exist_ok=True)
    (proj / "renders").mkdir(parents=True, exist_ok=True)

    info = probe(src)
    trim = []
    if args.start is not None:
        trim += ["-ss", str(args.start)]
    if args.end is not None:
        trim += ["-to", str(args.end)]

    voice_wav = proj / "source" / "voice.wav"
    run(["ffmpeg", "-v", "error", "-y", *trim, "-i", str(src), "-vn", "-ac", "1", "-ar", "48000", str(voice_wav)])

    if info["width"] > 0 and info["height"] > 0:
        sw, sh = info["width"], info["height"]
        y0, y1 = detect_letterbox(src)
        ch = y1 - y0
        cw = min(sw, int(round(ch * 9 / 16)) // 2 * 2)
        if cw >= sw:
            cw = (sw // 2) * 2
            ch = min(sh, int(round(cw * 16 / 9)) // 2 * 2)
            x0 = 0
            y0 = max(0, (sh - ch) // 2 // 2 * 2)
        else:
            x0 = int(round(min(max(args.cx * sw - cw / 2, 0), sw - cw))) // 2 * 2
        spk_out = proj / "source" / "speaker-9x16.mp4"
        vf = f"fps=30,crop={cw}:{ch}:{x0}:{y0},scale={WD}:{HT}:flags=lanczos,format=yuv420p"
        run([
            "ffmpeg", "-v", "error", "-y", *trim, "-i", str(src),
            "-vf", vf, "-c:v", "libx264", "-crf", "18", "-preset", "fast",
            "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(spk_out),
        ])
        print(f"speaker: {spk_out} (crop {cw}x{ch} at {x0},{y0})")

    # Whisper word-level timestamps
    from faster_whisper import WhisperModel
    w16 = proj / "work" / "_voice16k.wav"
    run(["ffmpeg", "-v", "error", "-y", "-i", str(voice_wav), "-ac", "1", "-ar", "16000", str(w16)])
    model = WhisperModel(args.model, device="cpu", compute_type="int8")
    segs, _ = model.transcribe(str(w16), word_timestamps=True, beam_size=2)
    words = []
    for s in segs:
        for w in (s.words or []):
            words.append([w.word.strip(), round(float(w.start), 3), round(float(w.end), 3)])
    w16.unlink(missing_ok=True)
    wpath = proj / "work" / "words.json"
    wpath.write_text(json.dumps(words, indent=2), encoding="utf-8")
    print(f"words:   {wpath} ({len(words)} words)")
    for i, (txt, a, b) in enumerate(words):
        print(f"  {i:3d}  {a:6.2f}-{b:6.2f}  {txt}")


# ---------- 2. beats ----------
def cmd_beats(args: argparse.Namespace) -> None:
    import numpy as np
    music = Path(args.music).resolve()
    proj = Path(args.project).resolve()
    (proj / "work").mkdir(parents=True, exist_ok=True)
    out = Path(args.out) if args.out else (proj / "work" / "beats.json")

    wav = proj / "work" / "_beats_tmp.wav"
    run(["ffmpeg", "-v", "error", "-y", "-i", str(music), "-ac", "1", "-ar", "22050", str(wav)])
    try:
        import librosa
        y, sr = librosa.load(str(wav), sr=22050, mono=True)
        tempo, beat_frames = librosa.beat.beat_track(y=y, sr=sr)
        bpm = float(np.atleast_1d(tempo)[0])
        beats = [round(float(t), 4) for t in librosa.frames_to_time(beat_frames, sr=sr)]
        rms = librosa.feature.rms(y=y, hop_length=512)[0]
        times = librosa.frames_to_time(np.arange(len(rms)), sr=sr, hop_length=512)
        # Find big energy jumps (candidate drops)
        win = max(1, int(round(1.0 * sr / 512)))
        drops = []
        for idx in range(win, len(rms) - win, win // 2):
            before = float(rms[idx - win:idx].mean()) + 1e-6
            after = float(rms[idx:idx + win].mean())
            ratio = after / before
            if ratio > 1.35 and after > float(np.percentile(rms, 60)):
                drops.append({"t": round(float(times[idx]), 2), "ratio": round(ratio, 2)})
        drops = sorted(drops, key=lambda d: -d["ratio"])[:8]
    except ImportError:
        # Lightweight fallback without librosa
        raw = subprocess.run([
            "ffmpeg", "-v", "error", "-i", str(wav), "-f", "f32le", "-ac", "1", "-ar", "22050", "-",
        ], capture_output=True, check=True).stdout
        y = np.frombuffer(raw, np.float32)
        dur = len(y) / 22050.0
        bpm = 128.0
        step = 60.0 / bpm
        beats = [round(i * step, 4) for i in range(int(dur / step))]
        drops = []
    finally:
        wav.unlink(missing_ok=True)

    half = []
    for a, b in zip(beats, beats[1:]):
        half.extend([a, round((a + b) / 2, 4)])
    if beats:
        half.append(beats[-1])
    res = {"source": str(music.name), "bpm": round(bpm, 2), "beats": beats, "half_beats": half, "drops": drops}
    out.write_text(json.dumps(res, indent=2), encoding="utf-8")
    print(f"beats: {out} | BPM={res['bpm']} | {len(beats)} beats | top drops: {drops[:5]}")


# ---------- 3. b-roll helpers ----------
def cmd_broll_search(args: argparse.Namespace) -> None:
    q = f"ytsearch{args.count}:{args.query}"
    r = run([
        "yt-dlp", "--flat-playlist",
        "--print", "%(id)s | %(duration)s | %(view_count)s | %(channel)s | %(title)s",
        q,
    ], capture=True)
    print(r.stdout.strip())


def cmd_broll_get(args: argparse.Namespace) -> None:
    out = Path(args.out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    cmd = ["yt-dlp", "-q", "--no-warnings", "-f", "bv*[height<=1080][protocol^=m3u8]/bv*[height<=1080][ext=mp4]/bv*[height<=1080]/best"]
    if args.start is not None or args.end is not None:
        s = args.start or 0
        e = args.end or (s + 35)
        cmd += ["--download-sections", f"*{s}-{e}"]
    cmd += ["--merge-output-format", "mp4", "-o", str(out), args.url]
    run(cmd)
    if not out.exists():
        matches = list(out.parent.glob(out.stem + ".*"))
        if matches:
            out = matches[0]
    info = probe(out)
    y0, y1 = detect_letterbox(out)
    print(f"saved: {out} | {info['width']}x{info['height']} @ {info['fps']:.1f}fps | {info['duration']:.1f}s | crop_y=[{y0}, {y1}]")


def cmd_broll_sheet(args: argparse.Namespace) -> None:
    from PIL import Image, ImageDraw
    vid = Path(args.video).resolve()
    out = Path(args.out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    info = probe(vid)
    dur = max(info["duration"], 1.0)
    fps = args.fps or min(1.0, max(0.25, 16.0 / dur))
    ts = [round(i / fps, 2) for i in range(int(dur * fps) + 1) if i / fps < dur - 0.05][:24]
    tw, th = 320, 180
    cols = 4
    rows = max(1, math.ceil(len(ts) / cols))
    canvas = Image.new("RGB", (cols * tw, rows * th), (14, 14, 16))
    draw = ImageDraw.Draw(canvas)
    for i, t in enumerate(ts):
        raw = subprocess.run([
            "ffmpeg", "-v", "error", "-ss", f"{t:.2f}", "-i", str(vid),
            "-vf", f"scale={tw}:{th}:force_original_aspect_ratio=decrease,pad={tw}:{th}:(ow-iw)/2:(oh-ih)/2",
            "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
        ], capture_output=True).stdout
        if len(raw) == tw * th * 3:
            im = Image.frombytes("RGB", (tw, th), raw)
            x, y = (i % cols) * tw, (i // cols) * th
            canvas.paste(im, (x, y))
            draw.rectangle([x + 4, y + 4, x + 76, y + 24], fill=(0, 0, 0))
            draw.text((x + 8, y + 7), f"{t:5.2f}s", fill=(255, 220, 80))
    canvas.save(out, quality=88)
    print(f"sheet: {out} ({len(ts)} frames)")


# ---------- 4. render ----------
def _film_lut(gamma: float = 1.0, speaker: bool = False):
    import numpy as np
    x = np.linspace(0, 1, 256) ** (1.0 / max(gamma, 0.2))
    s = x + 0.10 * (x - 0.5) * 4 * x * (1 - x)
    s = 0.018 + s * 0.955
    r = s + 0.022 * (x ** 1.5) - 0.012 * ((1 - x) ** 2) * x * 4
    g = s
    b = s - 0.028 * (x ** 1.5) + 0.02 * ((1 - x) ** 2)
    if speaker:
        r, g, b = [c * 0.93 - 0.012 for c in (r, g, b)]
    return np.stack([np.clip(c * 255, 0, 255) for c in (r, g, b)], -1).astype(np.uint8).reshape(256, 1, 3)


def _load_plan(proj: Path) -> tuple[dict, list, list[dict], list[dict]]:
    plan = json.loads((proj / "plan.json").read_text(encoding="utf-8"))
    fps = int(plan.get("fps", 30))
    dur = float(plan["duration"])
    nf = int(round(dur * fps))
    words_raw = json.loads((proj / plan.get("words", "work/words.json")).read_text(encoding="utf-8"))
    W = [float(w[1]) for w in words_raw]

    music = plan.get("music", {})
    drop = float(music.get("drop_at", 0.0))
    bpm = float(music.get("bpm", 128.0))
    beat = 60.0 / bpm
    grid = [drop + n * beat / 2 for n in range(-400, 400) if 0 <= drop + n * beat / 2 <= dur]

    def snap(t: float) -> float:
        if t <= 0 or not grid:
            return max(0.0, t)
        g = min(grid, key=lambda x: abs(x - t))
        return g if abs(g - t) <= 0.14 else t

    shots = []
    for s in plan["shots"]:
        t = float(s["t"]) if s.get("lock") else snap(float(s["t"]))
        f = math.ceil(t * fps - 1e-6) if s.get("lock") else round(t * fps)
        shots.append({**s, "f": max(0, min(nf - 1, f)), "t_snapped": t})
    for a, b in zip(shots, shots[1:] + [None]):
        a["e"] = b["f"] if b else nf

    caps = plan.get("captions", [])
    return plan, W, shots, caps


class _Renderer:
    def __init__(self, proj: Path, plan: dict, W: list[float], caps: list[dict]):
        import cv2, numpy as np
        from PIL import ImageFont
        self.proj = proj
        self.plan = plan
        self.fps = int(plan.get("fps", 30))
        self.W = W
        self.caps = caps
        self.crops = plan.get("crops", {})
        font_path = plan.get("font")
        self.font_path = str((proj / font_path) if font_path else DEFAULT_FONT)
        self._fonts = {}
        yy, xx = np.mgrid[0:HT, 0:WD].astype(np.float32)
        self.vig = (1.0 - 0.24 * np.clip((((xx - WD / 2) / (WD * 0.75)) ** 2 + ((yy - HT / 2) / (HT * 0.68)) ** 2), 0, 1.3) ** 1.3)[..., None]
        rng = np.random.default_rng(4)
        self.grain = [cv2.GaussianBlur(rng.normal(0, 1, (HT + 64, WD + 64)).astype(np.float32), (0, 0), 0.9) * 8.5 for _ in range(4)]

        # Precompute vertical stack offsets for multi-line caption groups
        for c in self.caps:
            lines = c["lines"]
            bases = [0.0]
            for p_ln, q_ln in zip(lines, lines[1:]):
                fq = ImageFont.truetype(self.font_path, int(q_ln["size"]))
                fp = ImageFont.truetype(self.font_path, int(p_ln["size"]))
                top = -fq.getbbox(q_ln["text"], anchor="ls")[1]
                desc = fp.getbbox(p_ln["text"], anchor="ls")[3]
                bases.append(bases[-1] + top + max(10.0, desc * 0.45) + (24.0 if q_ln.get("hi") else 0.0))
            f0 = ImageFont.truetype(self.font_path, int(lines[0]["size"]))
            t0 = -f0.getbbox(lines[0]["text"], anchor="ls")[1]
            off = (bases[-1] - t0) / 2.0
            for ln, by in zip(lines, bases):
                ln["_dy"] = by - off

    def font(self, sz: int):
        from PIL import ImageFont
        if sz not in self._fonts:
            self._fonts[sz] = ImageFont.truetype(self.font_path, sz)
        return self._fonts[sz]

    def layout(self, txt: str, sz: int, tr: float = -0.045):
        f = self.font(sz)
        xs, x = [], 0.0
        for i, ch in enumerate(txt):
            xs.append(x)
            k = f.getlength(txt[i:i + 2]) - f.getlength(txt[i + 1:i + 2]) if i + 1 < len(txt) else f.getlength(ch)
            x += k + (tr * sz if i + 1 < len(txt) else 0.0)
        return xs, x

    def draw_captions(self, img, fr: int):
        import cv2, numpy as np
        from PIL import Image, ImageDraw
        for c in self.caps:
            first_idx = c["lines"][0]["words"][0]
            f0 = math.ceil(self.W[first_idx] * self.fps - 1e-6)
            f1 = math.ceil(float(c["end"]) * self.fps - 1e-6)
            if not (f0 <= fr < f1):
                continue
            cy = float(c.get("y", 0.53)) * HT
            mask = Image.new("L", (WD, HT), 0)
            draw = ImageDraw.Draw(mask)
            any_drawn = False
            hi_boxes = []
            for ln in c["lines"]:
                txt = ln["text"]
                sz = int(ln["size"])
                dx = float(ln.get("dx", 0))
                dy = float(ln["_dy"])
                xs, w = self.layout(txt, sz)
                x0 = min(max(WD / 2 + dx - w / 2, 64), WD - 64 - w)
                ws = txt.split(" ")
                idxs = ln["words"]
                pos = 0
                line_vis = False
                for wi, word in enumerate(ws):
                    widx = idxs[min(wi, len(idxs) - 1)]
                    wf0 = math.ceil(self.W[widx] * self.fps - 1e-6)
                    if fr >= wf0:
                        alpha = 175 if fr == wf0 else 255
                        for j, ch in enumerate(word):
                            draw.text((x0 + xs[pos + j], cy + dy), ch, font=self.font(sz), fill=alpha, anchor="ls")
                        any_drawn = True
                        line_vis = True
                    pos += len(word) + 1
                if ln.get("hi") and line_vis:
                    hi_boxes.append((int(x0 - 26), int(cy + dy - 0.76 * sz - 6), int(x0 + w + 26), int(cy + dy + 0.24 * sz + 10)))
            if not any_drawn:
                return img
            m = np.asarray(mask, np.float32) / 255.0
            sm = cv2.resize(m, (WD // 4, HT // 4), interpolation=cv2.INTER_AREA)
            sh = cv2.resize(np.clip(cv2.GaussianBlur(sm, (0, 0), 5) * 0.75, 0, 0.42), (WD, HT))
            out = img.astype(np.float32)
            col = np.broadcast_to(np.array(BONE, np.float32), (HT, WD, 3)).copy()
            if hi_boxes:
                out *= (1.0 - sh[..., None])
                out_u8 = np.clip(out, 0, 255).astype(np.uint8)
                for bx0, by0, bx1, by1 in hi_boxes:
                    cv2.rectangle(out_u8, (bx0, by0), (bx1, by1), AMB, -1)
                    col[max(0, by0):min(HT, by1), max(0, bx0):min(WD, bx1)] = np.array(DARK_INK, np.float32)
                out = out_u8.astype(np.float32)
            else:
                out *= (1.0 - sh[..., None])
            out = out * (1.0 - m[..., None]) + col * m[..., None]
            return np.clip(out, 0, 255).astype(np.uint8)
        return img

    def _grade(self, frame, fr_idx: int, lt):
        import numpy as np, cv2
        im = cv2.LUT(frame, lt)
        gy = im @ np.float32([0.299, 0.587, 0.114])
        im = gy[..., None] + (im - gy[..., None]) * 0.90
        im = im * self.vig
        r = np.random.default_rng(fr_idx)
        a, b = r.integers(0, 64, 2)
        im += (self.grain[fr_idx % 4][a:a + HT, b:b + WD] * (1.0 - 0.45 * np.abs(gy / 255.0 - 0.4)))[..., None]
        return np.clip(im, 0, 255).astype(np.uint8)

    def _grab_cropped(self, src_path: Path, ss: float, cx: float, z0: float = 1.0, cy: float = 0.5, n_frames: int = 1, sp: float = 1.0, speaker: bool = False):
        info = probe(src_path)
        sw, sh = info["width"], info["height"]
        if speaker and sw == WD and sh == HT:
            y0, y1 = 0, HT
        else:
            stem = src_path.stem
            y0, y1 = self.crops.get(stem, detect_letterbox(src_path))
        H = y1 - y0
        cw = min(sw, int(H * 9 / 16 / z0) // 2 * 2)
        ch = int(H / z0) // 2 * 2
        x = int(min(max(cx * sw - cw / 2, 0), sw - cw)) // 2 * 2
        y = int(y0 + min(max(cy * H - ch / 2, 0), H - ch)) // 2 * 2
        sharp = "unsharp=5:5:0.5:5:5:0" if (not speaker or z0 > 1.0) else "null"
        vf = f"setpts=(PTS-STARTPTS)/{sp},fps={self.fps},crop={cw}:{ch}:{x}:{y},scale={WD}:{HT}:flags=lanczos,{sharp},format=rgb24"
        return subprocess.Popen([
            "ffmpeg", "-v", "error", "-ss", f"{ss:.4f}", "-i", str(src_path),
            "-vf", vf, "-frames:v", str(n_frames + 1), "-f", "rawvideo", "-",
        ], stdout=subprocess.PIPE)

    def render_shot_frames(self, k: int, s: dict, only: set[int] | None = None):
        import cv2, numpy as np
        from PIL import Image, ImageDraw
        n = max(1, s["e"] - s["f"])
        if s.get("type") == "card":
            bg_src = self.proj / s["bg_src"]
            pr = self._grab_cropped(bg_src, float(s.get("bg_in", 0.0)), float(s.get("bg_cx", 0.5)), n_frames=1)
            raw = pr.stdout.read(WD * HT * 3)
            pr.stdout.close(); pr.kill()
            base = np.frombuffer(raw, np.uint8).reshape(HT, WD, 3) if len(raw) == WD * HT * 3 else np.full((HT, WD, 3), 16, np.uint8)
            base = cv2.LUT(base, _film_lut(1.0, False))
            blurred = cv2.GaussianBlur(base.astype(np.float32), (0, 0), 44) * 0.32 * self.vig
            lines = s["lines"]
            for j in range(n):
                fr = s["f"] + j
                if only is not None and fr not in only:
                    continue
                z = 1.0 + 0.035 * j / max(n, 1)
                bg = cv2.warpAffine(blurred, np.float32([[z, 0, WD / 2 * (1 - z)], [0, z, HT / 2 * (1 - z)]]), (WD, HT), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
                r = np.random.default_rng(fr)
                a, b = r.integers(0, 64, 2)
                bg = np.clip(bg + self.grain[fr % 4][a:a + HT, b:b + WD][..., None], 0, 255).astype(np.uint8)
                im = Image.fromarray(bg)
                draw = ImageDraw.Draw(im)
                total_h = sum(int(ln["size"] * z) * 0.92 for ln in lines)
                yc = HT / 2 - total_h / 2
                for ln in lines:
                    sz = int(ln["size"] * z)
                    xs, w = self.layout(ln["text"], sz, -0.05)
                    col = AMB if ln.get("amber") else BONE
                    yb = yc + sz * 0.78
                    for ch, x in zip(ln["text"], xs):
                        draw.text((WD / 2 - w / 2 + x, yb), ch, font=self.font(sz), fill=col, anchor="ls")
                    yc += sz * 0.92
                yield fr, np.asarray(im)
            return

        is_spk = s["src"] == "SPEAKER"
        src_path = (self.proj / self.plan["speaker"]) if is_spk else (self.proj / s["src"])
        ss = (s["f"] / self.fps) if is_spk else float(s.get("in", 0.0))
        sp = 1.0 if is_spk else float(s.get("speed", 1.0))
        pr = self._grab_cropped(src_path, ss, float(s.get("cx", 0.5)), float(s.get("z", 1.0)), float(s.get("cy", 0.5)), n_frames=n, sp=sp, speaker=is_spk)
        lt = _film_lut(float(s.get("gamma", 1.0)), is_spk)
        pin = 1 if k % 2 == 0 else -1
        amp = float(s.get("amp", 0.035 if is_spk else 0.055))
        last = None
        for j in range(n):
            b = pr.stdout.read(WD * HT * 3)
            if len(b) == WD * HT * 3:
                last = np.frombuffer(b, np.uint8).reshape(HT, WD, 3)
            elif last is None:
                last = np.zeros((HT, WD, 3), np.uint8)
            fr = s["f"] + j
            if only is not None and fr not in only:
                continue
            u = j / max(n - 1, 1)
            z = 1.006 + amp * (u if pin > 0 else 1.0 - u)
            im = cv2.warpAffine(last, np.float32([[z, 0, WD / 2 * (1 - z)], [0, z, HT * 0.45 * (1 - z)]]), (WD, HT), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            im = self._grade(im, fr, lt)
            yield fr, self.draw_captions(im, fr)
        pr.stdout.close(); pr.kill()


def cmd_render(args: argparse.Namespace) -> None:
    import cv2
    from PIL import Image, ImageDraw
    proj = Path(args.project).resolve()
    plan, W, shots, caps = _load_plan(proj)
    fps = int(plan.get("fps", 30))
    rend = _Renderer(proj, plan, W, caps)

    if args.stills:
        tiles = []
        for k, s in enumerate(shots):
            mid = s["f"] + (s["e"] - s["f"]) // 2
            for fr, im in rend.render_shot_frames(k, s, {mid}):
                tiles.append((k, fr, cv2.resize(im, (216, 384), interpolation=cv2.INTER_AREA)))
        cols = 8
        rows = max(1, math.ceil(len(tiles) / cols))
        sheet = Image.new("RGB", (cols * 220, rows * 388), (12, 12, 14))
        draw = ImageDraw.Draw(sheet)
        for i, (k, fr, im) in enumerate(tiles):
            x, y = (i % cols) * 220, (i // cols) * 388
            sheet.paste(Image.fromarray(im), (x, y))
            draw.text((x + 4, y + 4), f"#{k} {fr/fps:.2f}s", fill=(0, 255, 100), stroke_width=2, stroke_fill=(0, 0, 0))
        out = proj / "work" / "stills.jpg"
        sheet.save(out, quality=88)
        print(f"stills: {out} ({len(tiles)} shots)")
        return

    seg_dir = proj / "work" / "seg"
    seg_dir.mkdir(parents=True, exist_ok=True)
    for k, s in enumerate(shots):
        seg_out = seg_dir / f"{k:03d}.mp4"
        p = subprocess.Popen([
            "ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
            "-s", f"{WD}x{HT}", "-r", str(fps), "-i", "-",
            "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
            "-c:v", "libx264", "-preset", "fast", "-crf", "14", str(seg_out),
        ], stdin=subprocess.PIPE)
        for _, im in rend.render_shot_frames(k, s):
            p.stdin.write(im.tobytes())
        p.stdin.close(); p.wait()
        print(f"seg {k+1}/{len(shots)}", end="\r", flush=True)
    print()

    lst = proj / "work" / "seg_list.txt"
    lst.write_text("".join(f"file 'seg/{k:03d}.mp4'\n" for k in range(len(shots))), encoding="utf-8")
    pic = proj / "work" / "picture.mp4"
    run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(pic)])
    print(f"picture: {pic}")

    if args.split:
        spk = proj / plan["speaker"]
        split_pic = proj / "work" / "picture-split.mp4"
        fc = "[0:v]scale=607:1080:flags=lanczos[l];[1:v]scale=607:1080:flags=lanczos[r];[l]pad=609:1080:0:0:color=0x2a2a2d[lp];[lp][r]hstack=inputs=2,format=yuv420p[v]"
        run([
            "ffmpeg", "-y", "-v", "error", "-i", str(spk), "-i", str(pic),
            "-filter_complex", fc, "-map", "[v]", "-c:v", "libx264", "-crf", "18", "-preset", "fast",
            "-shortest", str(split_pic),
        ])
        print(f"split picture: {split_pic}")


# ---------- 5. mix ----------
def cmd_mix(args: argparse.Namespace) -> None:
    import numpy as np
    proj = Path(args.project).resolve()
    plan, _, shots, _ = _load_plan(proj)
    dur = float(plan["duration"])
    sr = 48000
    n_samples = int(round(dur * sr))

    def read_f32(path: Path, ss: float = 0.0) -> np.ndarray:
        raw = subprocess.run([
            "ffmpeg", "-v", "error", "-ss", f"{ss:.4f}", "-t", f"{dur:.4f}", "-i", str(path),
            "-f", "f32le", "-ac", "2", "-ar", str(sr), "-",
        ], capture_output=True, check=True).stdout
        arr = np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
        if len(arr) < n_samples:
            arr = np.pad(arr, ((0, n_samples - len(arr)), (0, 0)))
        return arr[:n_samples]

    voice = read_f32(proj / plan["voice"], 0.0)
    mix = voice.copy()

    music = plan.get("music")
    if music and music.get("file"):
        bed = read_f32(proj / music["file"], float(music.get("offset", 0.0)))
        v_rms = float(np.sqrt(np.mean(voice ** 2)) + 1e-8)
        b_rms = float(np.sqrt(np.mean(bed ** 2)) + 1e-8)
        db_under = float(music.get("db_under_voice", 9.5))
        bed *= (v_rms / b_rms) * (10.0 ** (-db_under / 20.0))

        # Apply pullouts / dips smoothly
        env = np.ones(n_samples, dtype=np.float32)
        for po in music.get("pullouts", []):
            a = max(0, int(float(po["start"]) * sr))
            b = min(n_samples, int(float(po["end"]) * sr))
            gain = 10.0 ** (float(po.get("db", -14.0)) / 20.0)
            ramp = min(int(0.08 * sr), (b - a) // 2)
            if b > a:
                env[a:b] = np.minimum(env[a:b], gain)
                if ramp > 0:
                    env[a:a + ramp] = np.linspace(1.0, gain, ramp)
                    env[b - ramp:b] = np.linspace(gain, 1.0, ramp)
        fade_s = float(music.get("fade_out", 0.35))
        fn = min(n_samples, int(fade_s * sr))
        if fn > 0:
            env[-fn:] *= np.linspace(1.0, 0.0, fn)
        mix += bed * env[:, None]

    # Subtle synthesized low-cut impact on each title card
    for s in shots:
        if s.get("type") == "card":
            idx = int(s["t_snapped"] * sr)
            hl = int(0.28 * sr)
            t = np.arange(hl, dtype=np.float32) / sr
            hit = (np.sin(2 * np.pi * (110 * np.exp(-t * 9) + 42) * t) * np.exp(-t * 14) * 0.22)[:, None]
            end = min(n_samples, idx + hl)
            if end > idx >= 0:
                mix[idx:end] += hit[:end - idx]

    # Write raw wav then loudnorm to -14 LUFS / -1.5 dBTP
    raw_wav = proj / "work" / "_mix_raw.wav"
    mix_wav = proj / "work" / "mix.wav"
    p = subprocess.Popen([
        "ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ac", "2", "-ar", str(sr), "-i", "-",
        str(raw_wav),
    ], stdin=subprocess.PIPE)
    p.stdin.write(np.clip(mix, -1.0, 1.0).astype(np.float32).tobytes())
    p.stdin.close(); p.wait()

    run([
        "ffmpeg", "-y", "-v", "error", "-i", str(raw_wav),
        "-af", "loudnorm=I=-14.0:TP=-1.5:LRA=7", "-ar", str(sr), "-ac", "2", str(mix_wav),
    ])
    raw_wav.unlink(missing_ok=True)

    pic = proj / "work" / "picture.mp4"
    out = Path(args.out) if args.out else (proj / "renders" / "edited.mp4")
    out.parent.mkdir(parents=True, exist_ok=True)
    if pic.exists():
        run([
            "ffmpeg", "-y", "-v", "error", "-i", str(pic), "-i", str(mix_wav),
            "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k",
            "-movflags", "+faststart", "-shortest", str(out),
        ])
        print(f"rendered: {out}")

    split_pic = proj / "work" / "picture-split.mp4"
    if split_pic.exists():
        split_out = proj / "renders" / "before-after-x.mp4"
        run([
            "ffmpeg", "-y", "-v", "error", "-i", str(split_pic), "-i", str(mix_wav),
            "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k",
            "-movflags", "+faststart", "-shortest", str(split_out),
        ])
        print(f"split:    {split_out}")


# ---------- 6. check ----------
def cmd_check(args: argparse.Namespace) -> None:
    proj = Path(args.project).resolve()
    vid = Path(args.video) if args.video else (proj / "renders" / "edited.mp4")
    info = probe(vid)
    print(f"video: {vid} | {info['width']}x{info['height']} @ {info['fps']:.1f}fps | {info['duration']:.2f}s")

    # Loudness check
    r = subprocess.run([
        "ffmpeg", "-i", str(vid), "-af", "loudnorm=I=-14:TP=-1.5:LRA=7:print_format=summary", "-f", "null", "-",
    ], capture_output=True, text=True)
    for line in r.stderr.splitlines():
        if any(k in line for k in ("Input Integrated:", "Input True Peak:", "Input LRA:")):
            print(" ", line.strip())

    # 2fps contact sheet
    sheet = proj / "renders" / "final-sheet.jpg"
    run([
        "ffmpeg", "-v", "error", "-y", "-i", str(vid),
        "-vf", "fps=2,scale=216:-1,tile=6x16", "-frames:v", "1", str(sheet),
    ])
    print(f"sheet: {sheet}")


def main() -> None:
    ap = argparse.ArgumentParser(prog="cinema_cut.py", description="Cinema Cut video montage CLI")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("prep")
    p.add_argument("input"); p.add_argument("project")
    p.add_argument("--start", type=float); p.add_argument("--end", type=float)
    p.add_argument("--cx", type=float, default=0.5); p.add_argument("--model", default="base.en")
    p.set_defaults(fn=cmd_prep)

    p = sub.add_parser("beats")
    p.add_argument("music"); p.add_argument("project"); p.add_argument("--out")
    p.set_defaults(fn=cmd_beats)

    p = sub.add_parser("broll-search")
    p.add_argument("query"); p.add_argument("--count", type=int, default=6)
    p.set_defaults(fn=cmd_broll_search)

    p = sub.add_parser("broll-get")
    p.add_argument("url"); p.add_argument("out")
    p.add_argument("--start", type=float); p.add_argument("--end", type=float)
    p.set_defaults(fn=cmd_broll_get)

    p = sub.add_parser("broll-sheet")
    p.add_argument("video"); p.add_argument("out"); p.add_argument("--fps", type=float)
    p.set_defaults(fn=cmd_broll_sheet)

    p = sub.add_parser("render")
    p.add_argument("project"); p.add_argument("--stills", action="store_true")
    p.add_argument("--split", action="store_true"); p.add_argument("--out")
    p.set_defaults(fn=cmd_render)

    p = sub.add_parser("mix")
    p.add_argument("project"); p.add_argument("--out")
    p.set_defaults(fn=cmd_mix)

    p = sub.add_parser("check")
    p.add_argument("project"); p.add_argument("--video")
    p.set_defaults(fn=cmd_check)

    args = ap.parse_args()
    args.fn(args)


if __name__ == "__main__":
    main()
