"""python voice.py                   -> audio/vo.wav (the whole script in one Gemini take) and voice.js (when every word is said)
   python voice.py --voice Charon    -> another voice than the one in board.js
   python voice.py --file my.wav     -> your own recording of the same words
   python voice.py --keep            -> listen again to the audio that is there, make no new take
Run it again whenever the spoken words in board.js change. New takes need a Gemini API key in GEMINI_API_KEY; --file needs none."""
import argparse, base64, difflib, json, os, pathlib, re, shutil, subprocess, sys, unicodedata, urllib.error, urllib.request, wave
import numpy as np
from playwright.sync_api import sync_playwright
from render import open_page, ROOT

AUDIO = ROOT / "audio"; WAV = AUDIO / "vo.wav"
NUM = dict(zip("0 1 2 3 4 5 6 7 8 9 10".split(), "zero one two three four five six seven eight nine ten".split()))
norm = lambda w: NUM.get(k := "".join(c for c in unicodedata.normalize("NFKC", w.lower()) if c.isalnum() or unicodedata.category(c)[0] == "M"), k)


HEAR = """
import json, sys
from faster_whisper import WhisperModel
name, kw = "base" if sys.argv[2] == "en" else "small", dict(device="cpu", compute_type="int8", cpu_threads=2)      # few threads: many of them wait for each other on a busy computer
try: m = WhisperModel(name, local_files_only=True, **kw)
except Exception: m = WhisperModel(name, **kw)
seg, _ = m.transcribe(sys.argv[1], language=sys.argv[2], word_timestamps=True, condition_on_previous_text=False)
open(sys.argv[3], "w", encoding="utf8").write(json.dumps([(w.word.strip(), w.start, w.end) for s in seg for w in s.words]))
"""


def speak(text, voice, to):
    """one take with Gemini text to speech"""
    key = os.environ.get("GEMINI_API_KEY") or sys.exit("GEMINI_API_KEY is not set. Get a key at https://aistudio.google.com/apikey, or use your own recording: python voice.py --file my.wav")
    model = os.environ.get("GEMINI_TTS_MODEL", "gemini-3.1-flash-tts-preview")
    body = {"contents": [{"parts": [{"text": text}]}], "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}}}
    req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent", json.dumps(body).encode(), {"Content-Type": "application/json", "x-goog-api-key": key})
    try: d = json.loads(urllib.request.urlopen(req, timeout=180).read())
    except urllib.error.HTTPError as e: sys.exit(f"Gemini answered {e.code}: {e.read().decode('utf8', 'replace')[:600]}")
    part = next((p["inlineData"] for c in d.get("candidates", []) for p in c.get("content", {}).get("parts", []) if "inlineData" in p), None) or sys.exit("no sound in the answer from Gemini: run it again")
    rate = re.search(r"rate=(\d+)", part.get("mimeType", ""))
    with wave.open(str(to), "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(int(rate[1]) if rate else 24000); w.writeframes(base64.b64decode(part["data"]))


def hear(lang):                                                  # in its own process, a little ahead of other work
    out = AUDIO / "words.json"; subprocess.run([sys.executable, "-c", HEAR, str(WAV), lang, str(out)], check=True, timeout=900, creationflags=getattr(subprocess, "ABOVE_NORMAL_PRIORITY_CLASS", 0))
    return [w for w in json.loads(out.read_text(encoding="utf8")) if norm(w[0])]


def match(script, heard):
    """time of every script word: words heard the same way are fixed points, the ones between them share the time that is left"""
    a, b = [norm(w) for w in script], [norm(w[0]) for w in heard]; T = [None] * len(a)
    for i, j, n in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(n): T[i + k] = (heard[j + k][1], heard[j + k][2])
    for i in range(len(a)):                                      # near misses: "whiteboard" heard as "white board", "AI" as "A.I."
        if T[i] is None:
            for h in heard:
                if difflib.SequenceMatcher(None, a[i], norm(h[0])).ratio() > .75 and all(t is None or (t[1] <= h[1] + .05 if k < i else t[0] >= h[2] - .05) for k, t in enumerate(T)): T[i] = (h[1], h[2]); break
    good = sum(t is not None for t in T) / len(T); i = 0
    while i < len(T):
        if T[i] is not None: i += 1; continue
        j = i
        while j < len(T) and T[j] is None: j += 1
        size = [len(x) + 2 for x in a[i:j]]
        lo = T[i - 1][1] if i else max(0, (T[j][0] if j < len(T) else 0) - .07 * sum(size)); hi = T[j][0] if j < len(T) else (lo + .07 * sum(size)); t = lo
        for k in range(i, j): d = (hi - lo) * size[k - i] / sum(size); T[k] = (t, t + d); t += d
        i = j
    return T, good


def loudness():
    """is there a voice, for every 1/100 s"""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(WAV), "-ac", "1", "-ar", "8000", "-f", "f32le", "-"], capture_output=True, check=True).stdout; x = np.frombuffer(raw, np.float32); n = 80
    e = np.sqrt((x[:len(x) // n * n].reshape(-1, n) ** 2).mean(1)); return e > np.percentile(e, 95) * .05


def by_pauses(lines):
    """when Whisper writes the language another way: share the time by length and move the line ends to the nearest pause"""
    loud = loudness(); on = np.flatnonzero(loud); lo, hi = on[0] / 100, on[-1] / 100
    gaps, k = [], on[0]
    for i in on[1:]:
        if i - k > 14: gaps.append((k / 100, i / 100))
        k = i
    size = [sum(len(w) + 1 for w in l) for l in lines]; cuts, acc = [], 0
    for s in size[:-1]: acc += s; t = lo + (hi - lo) * acc / sum(size); cuts.append(min(gaps, key=lambda g: abs((g[0] + g[1]) / 2 - t) - (g[1] - g[0])) if gaps else (t, t))
    T = []
    for l, a, b in zip(lines, [lo] + [c[1] for c in cuts], [c[0] for c in cuts] + [hi]):
        t, tot = a, sum(len(w) + 1 for w in l)
        for w in l: d = (b - a) * (len(w) + 1) / tot; T.append((t, t + d)); t += d
    return T


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument("--voice"); p.add_argument("--file"); p.add_argument("--keep", action="store_true"); p.add_argument("--tries", type=int, default=3); a = p.parse_args()
    with sync_playwright() as pw: b, pg = open_page(pw); info = pg.evaluate("info()"); says = [s[2] for s in info["scenes"]]; b.close()
    lines = [s.split() for s in says]; script = [w for l in lines for w in l if norm(w)]; AUDIO.mkdir(exist_ok=True)
    if not script: sys.exit("no scene has spoken words: this film needs no voice")
    if a.file: subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.file, "-ac", "1", "-ar", "48000", str(AUDIO / "new.wav")], check=True); shutil.move(AUDIO / "new.wav", WAV)
    best = None
    for n in range(1 if a.file or a.keep else a.tries):
        if not a.file and not a.keep:
            text = f"Read this aloud. Voice: {info['tone']}. A short pause between paragraphs. Say only the words after the line, nothing else.\n---\n" + "\n\n".join(s for s in says if s)
            speak(text, a.voice or info["voice"], WAV)
        heard = hear(info["lang"]); T, good = match(script, heard); print(f"take {n + 1}: {good:.0%} of the words recognised")
        if best is None or good > best[1]: best = (T, good); shutil.copy(WAV, AUDIO / "best.wav")
        if good > .9: break
    T, good = best; shutil.move(AUDIO / "best.wav", WAV)
    if good < .55: T = by_pauses([[w for w in l if norm(w)] for l in lines if any(map(norm, l))]); print("!  few words matched (another alphabet?): lines are timed by the pauses. Check the stills against the sound")
    loud, i = loudness(), 0                                      # Whisper is a little loose at pauses: a line starts and ends where the voice really does
    for l in lines[:-1]:
        i += len([w for w in l if norm(w)])
        if not 0 < i < len(T): continue
        lo, hi = int((T[i - 1][0] + .08) * 100), int((T[i][1] - .04) * 100); best, k = (0, 0), None
        for q in range(lo, hi + 1):
            if q < hi and q < len(loud) and not loud[q]: k = q if k is None else k
            elif k is not None: best = max(best, (q - k, k)); k = None
        if best[0] > 12: T[i - 1] = (T[i - 1][0], best[1] / 100 + .02); T[i] = ((best[1] + best[0]) / 100 - .02, T[i][1])
    out, i = [], 0
    for say, l in zip(says, lines):
        k = [w for w in l if norm(w)]; t = T[i:i + len(k)]; i += len(k)
        if not k: out.append(dict(say=say, a=0, b=0, words=[])); continue
        s = t[0][0]; it = iter(t); words, last = [], (s, s)
        for w in l: last = next(it) if norm(w) else last; words.append([w, round(last[0] - s, 3), round(last[1] - s, 3)])
        out.append(dict(say=say, a=round(s, 3), b=round(t[-1][1], 3), words=words))
    for x, y in zip(out, out[1:]):
        if y["b"] and x["b"] > y["a"]: x["b"] = y["a"]
    (ROOT / "voice.js").write_text("// made by voice.py\nconst VOICE = " + json.dumps(out, ensure_ascii=False, indent=0).replace("\n", " ") + ";\n", encoding="utf-8")
    for o in out: print(f"  {o['a']:6.2f} - {o['b']:6.2f}  {o['say']}")


if __name__ == "__main__": main()
