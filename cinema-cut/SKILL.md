---
name: cinema-cut
description: Turn a raw talking-head, podcast clip, or voiceover into a rapid beat-snapped B-roll montage reel (1080x1920) plus an optional 1-vs-1 before/after split for X. Opens on the real speaker, actively searches and screens matching B-roll clips (stock, public-domain archive, or short movie scenes when asked), auto-crops out letterbox bars, grades everything as one film with vignette and 35mm grain, adds word-timed Swiss Inter captions with warm amber highlight boxes, and drops darkened blurred-cinema title cards on the main turns. Use for "/cinema-cut", "edit this in Cinema Cut", "cinema b-roll montage", "fast movie b-roll edit", or turning a raw clip into a high-impact motivational or storytelling montage.
---

# Cinema Cut

Turn one raw talking-head clip (or voiceover) into a fast, film-graded 9:16 montage: open on the speaker for 2 to 3 seconds, cut every 0.7 to 1.2 seconds on the beat through real B-roll matched to the exact spoken words, flash back to the speaker on conviction lines, and land the big turns on darkened blurred-cinema title cards.

`CC` below means `python <path-to-skill>/scripts/cinema_cut.py` (for example `python ~/.claude/skills/cinema-cut/scripts/cinema_cut.py`).

## The workflow

### 1. Prep the source clip and word timestamps
```bash
CC prep <raw_clip_or_audio> <project> [--start 0] [--end 45] [--cx 0.5]
```
This crops/normalizes the speaker clip to 1080x1920 at 30 fps (`source/speaker-9x16.mp4`), extracts `source/voice.wav`, and transcribes exact word-level timestamps into `work/words.json`.

Read `work/words.json` immediately and fix any misheard words or repeated phrases before building visuals.

### 2. Pick music and map the beats
Use a driving 120 to 155 BPM track (for example `liquid-dnb-drive.mp3` or `dark-electro-fashion.mp3` from [AI Video Library](https://video.byap.dev/), or a user-supplied track):
```bash
CC beats <music_file> <project>
```
This writes `work/beats.json` with BPM, beat grid, and top energy drops. Pick a continuous non-looped section of the track so its main bass drop lands directly on frame 1 of your first title card.

### 3. Explore and source real B-roll (do not use placeholder stills)
Read the transcript and write a **30 to 50 shot list** (0.7 to 1.2 s per shot). Every B-roll cut must depict the concrete verb, object, or feeling of that exact line, never generic office filler.

Check what footage the user already has first, then actively source the remaining beats:
- **Commercial / public-safe default:** Free licensed stock video (Pexels, Pixabay, Mixkit; verify each clip's license) or public-domain archive films (`archive.org`, Wikimedia Commons).
- **Personal / experimental movie edits (only when the user asks for cinema/movie B-roll):** Search short subtitle-free YouTube film scenes and download only 20 to 45 second slices:
  ```bash
  CC broll-search "Whiplash drum practice scene 4k no subtitles"
  CC broll-get "<url>" <project>/clips/wh1.mp4 --start 12 --end 50
  ```
  Always warn the user before posting copyrighted studio scenes or commercial music.
- **Inspect every single clip before cutting it:**
  ```bash
  CC broll-sheet <project>/clips/wh1.mp4 <project>/work/sheets/wh1.jpg
  ```
  Open the contact sheet visually. Reject any frame with burned-in subtitles or corner watermarks, note clean `in` timestamps, and pick the horizontal crop center `cx` (0.0 left to 1.0 right) so faces, eyes, or hands stay centered in 9:16. `broll-get` prints the auto-detected letterbox bounds `[y0, y1]` so black bars are stripped automatically.

### 4. Write `plan.json`
Write `<project>/plan.json` using the schema and worked example in [references/plan.md](references/plan.md).

Core craft rules:
- **Open on the real speaker (0.0 to ~2.8 s)** so the hook lands on a real face (and frame 0 matches in a 1-vs-1 before/after split).
- **Keep 80 to 85% B-roll, 15 to 20% speaker flashes** on the hardest conviction lines.
- **Snap cuts to the beat grid** (`50 ms` tolerance). Never hold a static shot past ~3 s; every shot moves slowly (3 to 6% alternating push-in / pull-out).
- **Captions:** Tight Swiss Inter Bold, zero neon glow, zero outlines. Sit in the middle band (`y: 0.53`) on B-roll and drop to the lower third (`y: 0.80-0.84`) on speaker close-ups so eyes and mouth stay clear. Words appear strictly on speech onset, never early.
- **Amber highlight box (`#F29727`):** Reserve for 2 to 3 key time or focus words per film (`a second`, `morning`).
- **Blurred-cinema title cards (`type: "card"`):** Place 2 to 3 on the major turns (`YOU.`, `PURPOSE.`, `BETTER\nONESELF.`). Never use flat clashing digital colors; each card blurs and darkens an adjacent caption-free cinema frame with bone white (`#F8F5F0`) and optional warm amber (`#F29727`) on the closing word.

### 5. Check stills before full render
```bash
CC render <project> --stills
```
Open `<project>/work/stills.jpg` and inspect every cut: zero letterbox bars, zero burned-in subtitles, zero text over eyes or mouth, clean blurred-cinema cards, zero leftover captions across cuts. Fix `plan.json` until the stills sheet is spotless.

### 6. Render, mix, and verify
```bash
CC render <project> --split          # writes renders/edited.mp4 and renders/before-after-x.mp4
CC mix <project>                     # mixes voice + beat-aligned BGM + subtle card hits -> -14 LUFS
CC check <project>                   # checks pacing, loudness, Whisper speech clarity + renders/final-sheet.jpg
```
Open `<project>/renders/final-sheet.jpg` and inspect every row before handing off. Report both rendered paths, the `check` numbers, and the exact timestamps to check by ear (you verified by frames, meters, and speech recognition, not by listening).
