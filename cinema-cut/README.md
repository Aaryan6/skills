# cinema-cut

An agent skill that turns a raw talking-head clip, podcast segment, or voiceover into a fast, film-graded 9:16 cinema B-roll montage (plus an optional 1-vs-1 raw-vs-edited split for X).

Matches the **Cinema Cut** theme in [AI Video Library](https://video.byap.dev/):
- Opens on the real speaker (2 to 3 s) with lower-third Swiss Inter captions clear of eyes and mouth
- Cuts every 0.7 to 1.2 s on the beat through matching real B-roll (with auto letterbox trimming and per-shot 9:16 framing)
- Applies one cohesive warm/cool film LUT, soft vignette, animated 35mm grain, and alternating slow camera push/pull
- Stacks tight Swiss captions in the middle band with occasional warm amber (`#F29727`) highlight boxes
- Lands major turns on darkened, heavily blurred cinema title cards (zero flat color clash)
- Aligns the music drop onto the first title card, ducks ~9 dB under speech, normalizes to `-14 LUFS`, and runs a Whisper intelligibility check

## Install

```bash
npx skills add Aaryan6/skills --skill cinema-cut
```

## Requirements

- Python 3.10+
- `ffmpeg` and `ffprobe` on PATH
- `yt-dlp` (for B-roll search/download)
- Python packages: `pip install faster-whisper pillow opencv-python numpy`
- Optional (for higher-precision beat & loudness analysis): `pip install librosa pyloudnorm soundfile`

## Try it

```
/cinema-cut edit my 40-second podcast clip with moody cinema b-roll and give me a 1-vs-1 split for X
```

## CLI reference

```bash
python scripts/cinema_cut.py prep clip.mp4 ./my-edit
python scripts/cinema_cut.py beats track.mp3 ./my-edit
python scripts/cinema_cut.py broll-search "runner dawn misty steps 4k"
python scripts/cinema_cut.py broll-get "<url>" ./my-edit/clips/run1.mp4 --start 10 --end 40
python scripts/cinema_cut.py broll-sheet ./my-edit/clips/run1.mp4 ./my-edit/work/sheets/run1.jpg
python scripts/cinema_cut.py render ./my-edit --stills
python scripts/cinema_cut.py render ./my-edit --split
python scripts/cinema_cut.py mix ./my-edit
python scripts/cinema_cut.py check ./my-edit
```

## License

MIT. Bundled `assets/Inter-Bold.ttf` is licensed under the SIL Open Font License (OFL). Replace any experimental movie clips or commercial tracks with licensed footage and audio before publishing commercially.
