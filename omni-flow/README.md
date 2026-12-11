# omni-flow

Generate videos (Gemini Omni / Veo) and images (Nano Banana) on Google Flow (`flow.google.com`) from the terminal. Uses Playwright with your installed Google Chrome and a saved Google login, supports `@` asset chips, local uploads, Start/End frames, dry-run credit checks, and automatic downloads.

## Requirements

- **Node 18+**
- **Google Chrome** installed locally (Google sign-in blocks Playwright's bundled Chromium, so the script launches Chrome via `channel: "chrome"`)
- **Playwright**:
  ```bash
  npm i -g playwright-core
  ```
  If you already have `@playwright/mcp` installed globally, the script reuses its bundled `playwright-core`.

## Usage

Sign in once in a headed browser window:

```bash
node ~/.claude/skills/omni-flow/scripts/flow.js --login
```

List your projects:

```bash
node ~/.claude/skills/omni-flow/scripts/flow.js --list
```

Dry run a video (sets options, uploads files, types the prompt with `@` chips, prints the credit cost, and saves `ready.png` without sending):

```bash
node ~/.claude/skills/omni-flow/scripts/flow.js --generate --kind video --project latest \
  --prompt-file prompt.txt --out out \
  --tag Hero=hero --tag ref=studio-close.png \
  --model "Omni 1.2 Flash" --length 10 --aspect 9:16 --res 720p --count 1 --name shot01
```

Add `--go` to send, wait for completion, and download the `.mp4` or `.png` into `out/`.

Generate an image with Nano Banana:

```bash
node ~/.claude/skills/omni-flow/scripts/flow.js --generate --kind image --project latest \
  --prompt-file prompt.txt --out out \
  --upload ref.png --tag ref=ref.png \
  --model "Nano Banana 2.1" --thinking High --aspect 9:16 --count 1 --size 1K --name look01 --go
```

| flag | what it does |
|---|---|
| `--login` | one-time interactive sign-in; saves Chrome profile to `.profile/` |
| `--list` | print project titles and URLs as JSON |
| `--generate` | run a video or image generation (`--kind video\|image`) |
| `--go` | actually submit the generation (omit for a dry run) |
| `--project` | `latest` (default), `new` (with `--project-name`), or a project URL |
| `--upload FILE` | upload local media to the project before filling the prompt (repeatable) |
| `--tag Name=asset` | turn `@Name` in the prompt into an inline chip for that Flow asset (repeatable) |
| `--start` / `--end` | set start/end frame assets (switches video mode to Frames) |
| `--model` | video: `Omni 1.2 Flash` (default), `Veo 3.1 - Lite/Fast/Quality`; image: `Nano Banana 2.1` (default), `Nano Banana Pro`, `Nano Banana 2 Lite` |
| `--aspect` | video: `9:16`, `16:9`; image: `9:16`, `3:4`, `1:1`, `4:3`, `16:9` |
| `--length` / `--res` | video duration in seconds and resolution (`720p` or `360p`) |
| `--thinking` / `--size` | image thinking level (`Low`, `Medium`, `High`) and download size (`1K`, `2K`, `4K`) |
| `--count` / `--name` | number of outputs (`1`-`4`) and base output filename |
| `--explore [URL]` | inspect Flow DOM and save screenshots + `page.json` for debugging selector changes |

See [`SKILL.md`](SKILL.md) for the full workflow and Flow UI selector notes.

## Login profile

`--login` stores a full Chrome user-data directory (your Google session cookies) in `.profile/`. It is gitignored; do not commit or share it. Delete `.profile/` to switch accounts. Run only one job at a time because Chrome locks the profile folder.
