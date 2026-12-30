# `plan.json` specification

Every Cinema Cut edit is driven by one `<project>/plan.json`. All file paths inside `plan.json` are relative to `<project>`.

## Top-level structure

```json
{
  "fps": 30,
  "duration": 46.6,
  "speaker": "source/speaker-9x16.mp4",
  "voice": "source/voice.wav",
  "words": "work/words.json",
  "music": {
    "file": "audio/track.mp3",
    "offset": 156.203,
    "drop_at": 16.97,
    "bpm": 144.2,
    "db_under_voice": 9.5,
    "pullouts": [
      { "start": 16.25, "end": 16.94, "db": -16 }
    ],
    "fade_out": 0.35
  },
  "crops": {
    "br3": [2, 1064],
    "fc4": [140, 940],
    "cr3b": [142, 948]
  },
  "shots": [
    { "t": 0.0, "src": "SPEAKER", "cx": 0.5, "amp": 0.05 },
    { "t": 2.83, "src": "clips/br3.mp4", "in": 6.95, "cx": 0.49 },
    { "t": 3.63, "src": "clips/fc4.mp4", "in": 33.9, "cx": 0.36, "gamma": 1.15 },
    {
      "t": 16.97,
      "type": "card",
      "lock": true,
      "bg_src": "clips/cr3b.mp4",
      "bg_in": 14.3,
      "bg_cx": 0.48,
      "lines": [
        { "text": "YOU.", "size": 320 }
      ]
    },
    {
      "t": 45.53,
      "type": "card",
      "lock": true,
      "bg_src": "clips/cr3b.mp4",
      "bg_in": 42.3,
      "bg_cx": 0.71,
      "lines": [
        { "text": "BETTER", "size": 206 },
        { "text": "ONESELF.", "size": 206, "amber": true }
      ]
    }
  ],
  "captions": [
    {
      "end": 1.45,
      "y": 0.83,
      "lines": [
        { "text": "it's this", "words": [0, 1], "size": 84, "dx": -140 },
        { "text": "magical thing", "words": [2, 3], "size": 138, "dx": 0 }
      ]
    },
    {
      "end": 9.8,
      "y": 0.53,
      "lines": [
        { "text": "a second", "words": [28, 29], "size": 128, "dx": 0, "hi": true }
      ]
    }
  ]
}
```

## Field notes

- **`music.offset`**: Second inside the music file that aligns with `t = 0.0` of the video. Pick `offset` so the track's own drop lands on `music.drop_at` with zero looping or splicing.
- **`crops`**: Optional `[y0, y1]` usable row bounds per clip stem (printed by `broll-get`) to crop out letterbox bars cleanly before scaling to 1080x1920.
- **`shots[]`**:
  - `t`: Start time in seconds (auto-snapped to nearest beat/half-beat within `0.14 s` unless `"lock": true`).
  - `src`: `"SPEAKER"` (plays `source/speaker-9x16.mp4` synced to video time) or path to a B-roll file (`clips/...`).
  - `in`: Source start time in seconds for B-roll clips.
  - `cx`: Horizontal crop center (`0.0` left edge, `0.5` center, `1.0` right edge). Always set per shot from the contact sheet so faces/hands stay centered.
  - `z` / `cy`: Optional extra zoom (`>1.0`) and vertical center (`0.33` for upper torso/headroom).
  - `gamma`: Optional brightness lift (`1.1–1.4`) for very dark night shots.
  - `speed`: Optional speed factor (`0.7–1.2`) to stretch or tighten a short shot.
  - `type: "card"`: Option D darkened, heavily blurred cinema title card (`bg_src`, `bg_in`, `bg_cx`, `lines: [{ text, size, amber }]`).
- **`captions[]`**:
  - `y`: Normalized vertical anchor (`0.53` middle band on B-roll, `0.80–0.85` lower third on speaker close-ups).
  - `end`: Exact second when the caption clears (set right on or 1 frame before the next cut so no ghost text lingers).
  - `lines[].words`: Word indices into `work/words.json`. Words appear strictly on speech onset, never early.
  - `lines[].hi`: Set `true` for the warm amber (`#F29727`) highlight box with dark ink text (use 2 to 3 times per video max).
