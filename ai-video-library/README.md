# ai-video-library

Search, inspect, and pull live HTML/CSS/GSAP captions, reusable animations, visual themes, pure-code backgrounds, transparent cutouts, code-synthesized SFX, and AI instrumental music from [AI Video Library](https://aaryan6.github.io/ai-video-library/) without cloning the full repository.

## Install

```bash
npx skills add Aaryan6/skills --skill ai-video-library
```

## Requirements

- Python 3.9+ (standard library only, zero pip packages required)
- Internet access in zero-clone mode (fetches `catalog.json` and only the files for the items you install)

## Usage

```bash
python scripts/lib.py find pill --in captions
python scripts/lib.py find --in animations --type transition --where full
python scripts/lib.py use cap-amber-skewed-glow ./my-video
```

Source repository: https://github.com/Aaryan6/ai-video-library
