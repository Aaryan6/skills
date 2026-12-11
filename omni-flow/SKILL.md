---
name: omni-flow
description: Generate videos (Gemini Omni / Veo) and images (Nano Banana) on Google Flow (flow.google.com) from the terminal using Playwright and a saved Google login. Fills the prompt with @character/@image chips, sets model, aspect, length and count, uploads local images, sets Start/End frames, shows the credit cost on a dry run, then sends, waits and downloads the mp4/png. Use for "/omni-flow", "generate this on Flow", "make the clip on Omni Flow", "use Flow to make an image", "run these Flow prompts", or any request to make a Flow video or image from the terminal.
---

# Omni Flow

Script: `node scripts/flow.js` inside this skill directory (Node.js + Playwright + installed Google Chrome). Install Playwright once if missing: `npm i -g playwright-core`. The Google login lives in `.profile/` inside the skill directory (gitignored). One run at a time: Chrome locks the profile, so never start two runs in parallel.

## Login

First time, or if a run says "signed out", run `node scripts/flow.js --login` in the background and tell the user to click "Create with Google Flow" and sign in in the browser window that opens. To switch Google accounts, delete `.profile/` first.

## The loop

1. **Write the prompt to a file** (`prompt.txt`). Every `@Name` that should be a Flow ingredient needs a `--tag Name=<asset name exactly as Flow lists it>` (e.g. `--tag Hero=hero`, `--tag ref=studio-close.png`). `@words` without a `--tag` stay plain text.
2. **Pick the project**: `--project latest` (default, the newest), `--project new --project-name "<title>"`, or a project URL. `node scripts/flow.js --list` prints every project's title and URL.
3. **Dry run** (no `--go`): opens the project, uploads files, sets everything and types the prompt, then prints JSON with the model and **credit cost** and saves `OUT/settings.png`, `OUT/ready.png`, `OUT/typed-prompt.txt`. Read `ready.png` and diff `typed-prompt.txt` against the prompt (chips render as the asset name plus a space).
4. **Tell the user the cost** for anything that spends credits and send only once they approve. Nano Banana 2.1 images at x1 cost 0 credits, so those can go straight away.
5. **Send**: run the same command plus `--go` in the background and wait on it. It logs progress every 15 s (5 s for images), then downloads into `OUT`.
6. **Check and show the raw result** before any editing: inspect the output (e.g. a contact sheet via `ffmpeg ... tile=5x2` for video, or a transcript check for spoken clips) and share the downloaded file.

## Commands

Video (Omni, Ingredients mode, with a character and a reference image):
```
node scripts/flow.js --generate --kind video --project <URL> --prompt-file prompt.txt --out DIR \
  --tag Hero=hero --tag ref=studio-close.png \
  --model "Omni 1.2 Flash" --length 10 --aspect 9:16 --res 720p --count 1 --name shot01 [--go]
```
Video from a start (and end) frame: add `--start <asset>` / `--end <asset>` (switches to Frames mode).
Local start frame: `--upload path/to/frame.png --start frame.png`.

Image (Nano Banana):
```
node scripts/flow.js --generate --kind image --project <URL> --prompt-file prompt.txt --out DIR \
  --upload ref.png --tag ref=ref.png --model "Nano Banana 2.1" --thinking High --aspect 9:16 --count 1 \
  --size 1K --name look01 [--go]
```

Options: `--model` video `Omni 1.2 Flash` (default) | `Omni 1.1 Flash` | `Veo 3.1 - Lite` | `Veo 3.1 - Fast` | `Veo 3.1 - Quality`; image `Nano Banana 2.1` (default) | `Nano Banana Pro` | `Nano Banana 2 Lite`.
`--aspect` video 9:16 | 16:9; image 9:16 | 3:4 | 1:1 | 4:3 | 16:9. `--count` 1-4. `--res` 720p | 360p.
`--size` image download 1K (original) | 2K | 4K (upscaled). `--timeout` seconds (default 900).
Output: `OUT/<name>.mp4|.jpg`, `<name>-2...` for count > 1.

## Costs and timings (reference)

- Omni 1.2 Flash 720p: 8 s x1 = 24 credits, 10 s x1 = 30, 13 s x1 = 48 (x2 doubles). A 10 s clip takes ~60 s.
- Nano Banana 2.1 x1 = 0 credits, ~30 s, downloads 768x1376 at 1K for 9:16.
- Always check the dry-run JSON for live credit cost and model availability.
- Omni pacing: the spoken line has to fit the length; ~3 words/s (~30 words fits 10 s).

## Flow UI notes (for fixing the script when Flow changes)

Use `--explore [URL] --out DIR` with `--click SEL`, `--hover SEL`, `--type TEXT`, `--press KEY` steps and `--eval JS`; it saves `step-N.png` per step, `page.png` and `page.json` (every visible control). Known selectors:
- Prompt `div.ProseMirror`; send `[aria-label="Start generation"]`; `[aria-label="Clear prompt"]` (also clears frames and ingredients); settings `[aria-label="Settings trigger"]` -> `div.settings-content` with `button[role=radio]` (Image/Video, Frames/Ingredients, aspect, 360p/720p, Low/Medium/High, x1-x4), `[aria-label="Select model family"]`, `input[type=range][aria-label="Length"]`, cost in `a.credit-cost-link`.
- Typing `@` opens the asset picker (`button[role=option]`, "Add to prompt"); Frames mode slots are `flow-ingredient-bar div.frame-trigger` (nth 0 Start, 1 End) and open the same picker ("Select a frame image").
- Upload: `[aria-label="Add media menu"]` -> menuitem "Upload" -> file chooser; the asset keeps its file name.
- Results: `flow-video-tile` (id = `img.thumbnail` src, none while generating, shows "N%") and `flow-image-tile` (`img.image[data-media-id]`). Hover -> `div.hotbar-inner button.mat-mdc-menu-trigger` -> Download (video submenu by resolution, image submenu 1K/2K/4K). Image tiles also have "Animate" (image to video).
- Gotchas: icon ligatures sit in textContent with no space ("videocamVideo", "heroCharacter"), so match the end of the text; the Length slider's input value is not seconds, step it by the "N Sec" label; prompt text goes in as a synthetic paste (keeps paragraphs, never presses Enter); the open settings panel blocks clicks until Escape; settings persist on the account.
