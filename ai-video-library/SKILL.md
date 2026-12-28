---
name: ai-video-library
description: Search, inspect, use, and extend the AI Video Library (animated captions, reusable HTML/GSAP animations, visual themes, pure-code backgrounds, transparent graphic assets, synthesized SFX, and AI instrumental music). Use when planning or editing a short-form video or a 16:9 product launch video to pick matching captions, motion primitives, themes, backgrounds, and audio, or when adding new reusable pieces to the library.
---

# AI Video Library

Reusable building blocks for HTML/GSAP videos, mostly vertical (9:16) with a widescreen (16:9) product launch set: animated captions, motion components, complete visual themes, code backgrounds, transparent assets, code-synthesized SFX, and AI-generated instrumental music.

`LIB` below means `python <path-to-skill>/scripts/lib.py`.

**Zero-clone mode works out of the box.** If you installed this skill via `npx skills add Aaryan6/skills --skill ai-video-library` (without cloning the full repository), `lib.py` automatically resolves the latest `main` commit SHA, caches `catalog.json` for 1 hour in `~/.cache/ai-video-library/`, and downloads only the specific component and its referenced fonts/CSS/assets from that exact same pinned commit when you run `LIB use <id> <project>`. If a local clone exists (`~/ai-video-library`, `library-path.txt`, current directory, or `AI_VIDEO_LIBRARY`), `lib.py` reads from disk automatically.

## Quick commands

```bash
LIB find pill --in captions                    # search animated caption styles
LIB find --in captions --type kinetic-stack    # filter captions by style family
LIB find --in animations --type transition --where full
LIB find --in animations --aspect 16:9         # widescreen 1920x1080 pieces (or --aspect 9:16)
LIB find --in starters                         # whole videos to customize and render
LIB find whoosh --in sfx                       # search synthesized sound effects
LIB find cinematic --in music                  # search AI instrumental music
LIB find --in themes                           # list all visual themes
LIB show <id>                                  # full metadata + file path or URL
LIB use <id> <project-folder>                  # copy/download item + required fonts/CSS/assets (alias: add)
LIB update --preview                           # inspect incoming updates and any SKILL.md / lib.py diff (read-only)
LIB update                                     # pull latest library items or refresh remote cache (leaves installed skill untouched)
LIB update --refresh-skill                     # apply reviewed SKILL.md / lib.py updates to the installed skill
LIB check                                      # verify local repo files, posters, and zero absolute paths
LIB build                                      # rebuild catalog.json and data.js (local repo only)
```

Pass `--remote` to force fetching from the remote registry even when a local clone exists, or `--refresh` to bypass the 1h remote catalog cache.

## Using the library when building a video

1. **Read the design tips:** Open `DESIGN-TIPS.md` next to this `SKILL.md` (text, layout, colour, movement, cuts and sound for vertical video).
2. **Plan your beats:** List what each line needs (hook, caption style, numbers/charts, comparisons, scene transitions, ending) and whether a speaker is on screen (`--where speaker`) or faceless (`--where full`).
3. **Pick a theme first:** Run `LIB find --in themes` and read the chosen theme's `THEME.md` via `LIB show <theme-id>` (palette, typography, motion timing, and don'ts).
4. **Pick a caption style:** Run `LIB find --in captions` (or filter by `--type kinetic-stack|pill-box|strip-bar|word-pop` and `--where speaker|full`).
5. **Pick scene animations by job:** Run `LIB find --in animations --type <job> --where <speaker|full>` for each beat.
6. **Pick backgrounds, assets, SFX & music:** Search `--in backgrounds`, `--in assets`, `--in sfx`, and `--in music`.
7. **Copy into your project:** Run `LIB use <id> <project-folder>`. It copies or downloads only that component plus the fonts, stylesheets, scripts, and images it references (and strips the preview-only `embed.js` player).
8. **Adapt `CONFIG` and render:** Edit the `CONFIG` block at the top of each copied HTML file with the video's own words, timestamps, numbers, accent colors, and footage. Swap stand-in presenter photos for real footage. Render with HyperFrames, Remotion, or Playwright + FFmpeg (see `starters/README.md` in the repo).

### 16:9 product launch videos

For a SaaS launch, feature announcement or website hero video, start from the finished film instead of building scenes one by one:

1. `LIB use starter-saas-launch-16x9 <project>` and read `starters/README.md` for the scene table.
2. Ask the user for the product name, tagline, colours, what the screen shows, features, real numbers and real quotes. Every name, quote and number in the starter is made up, so none of them may stay in. If the user has no real numbers or quotes yet, fill those two scenes with plain facts about the product. Never invent results or customers.
3. Edit `CONFIG`, keep the scene starts on the beat, and render. For single scenes use `LIB find --in animations --aspect 16:9`, and read the `saas-launch` theme's `THEME.md`.

Do not mix 9:16 and 16:9 pieces in one video; they are laid out for their own frame.

## Staying in sync

In local clone mode, `LIB find` quietly checks GitHub at most once every 24 hours without modifying any files. In remote mode, `catalog.json` caches for 1 hour pinned to the commit SHA it came from (so component downloads always match the cached index).

1. **Ask the user first.** Never run `LIB update` automatically without user approval.
2. **Preview changes first:** Run `LIB update --preview` (read-only) and show the user the incoming changes and the exact diff of `SKILL.md` and `scripts/lib.py` if either changed.
3. **Pull library items only after approval:** Run `LIB update`. By default this updates library items/cache and does **not** overwrite the installed `SKILL.md` or `scripts/lib.py` (it prints any pending diff instead).
4. **Refresh skill instructions only with explicit approval:** If `SKILL.md` or `scripts/lib.py` changed and the user explicitly approves the diff, run `LIB update --refresh-skill`.

## Sections & filters

| Section (`--in`) | What's inside | Filter flags |
|---|---|---|
| `captions` | Animated caption styles | `--type kinetic-stack\|pill-box\|strip-bar\|word-pop`, `--where speaker\|full`, `--aspect 9:16\|16:9` |
| `animations` | Reusable HTML/GSAP moves | `--type hook\|words\|transition\|number\|list\|compare\|proof\|screen\|object\|people\|time\|ending`, `--where speaker\|full`, `--aspect 9:16\|16:9` |
| `themes` | Complete visual systems (`THEME.md`, `theme.css`, `preview.html`). Ones marked Coming soon are films to watch only, so never pick them for a build | search words, `--aspect` |
| `starters` | Whole videos with cuts, music and sound, driven by one `CONFIG` | search words, `--aspect` |
| `backgrounds` | Pure-code static & animated surfaces | search words |
| `assets` | Transparent PNG/WebP/SVG cutouts & props | search words |
| `sfx` | Original code-synthesized sound effects (`sfx/synth/make_sfx.py`) | search words / categories |
| `music` | AI-generated instrumental tracks + generation prompts | search words / moods |

## Adding new pieces to the library (local clone)

Keep the library portable and lightweight: **no video files** (`.mp4`/`.mov`/`.webm`), **100% relative paths**, and reuse shared fonts (`assets/fonts/`) and GSAP (`assets/vendor/gsap.min.js`).

- **New caption style:** Create `captions/<slug>/` with `caption.html` (1080x1920, paused timeline on `window.__timelines["<slug>"]`, top-level `CONFIG`, `../../animations/embed.js`) and `meta.json`.
- **New animation:** Add `<slug>.html` to `animations/components/<pack>/` and register it in `manifest.json` with `slug`, `title`, `file`, `type`, `where`, `duration`, `posterAt`, `whenToUse`, and `tags`.
- **Widescreen (16:9) pieces:** set `data-width="1920" data-height="1080"` on the stage. The build reads the shape from there, and posters are captured at 1920x1080.
- **New starter:** Create `starters/<slug>/` with `index.html` and `meta.json` (`id` starting `starter-`, `duration`, `posterAt`).
- **New background:** Create `backgrounds/<slug>/` with `bg.html` and `meta.json`.
- **Capture posters & rebuild:**
  ```bash
  LIB poster captions/<slug>         # or animations/components/<pack>, backgrounds/<slug>, starters/<slug>
  LIB build
  LIB check
  ```
- Open `index.html` in a browser to verify hover previews and detail drawers.
