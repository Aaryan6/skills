# skills

A collection of agent skills, which are small, self-contained folders that teach an AI coding agent how to do one thing well. Each skill has a `SKILL.md` with the instructions an agent reads and, where needed, scripts it can run.

The format follows the open [Agent Skills](https://agentskills.io) layout. These skills work with any tool that reads `SKILL.md`, including Claude Code, Codex, Cursor, OpenCode, and others.

## Skills

| skill | what it does |
|---|---|
| [`ai-video-library`](ai-video-library/) | Search and pull 530+ live HTML/CSS/GSAP captions, animations, themes, backgrounds, cutouts, synthesized SFX, and AI music from [AI Video Library](https://video.byap.dev/) on demand (zero-clone mode). |
| [`cinema-cut`](cinema-cut/) | Turn a raw talking-head clip or voiceover into a fast, film-graded 9:16 cinema B-roll montage: finds and screens B-roll, strips letterbox bars, snaps cuts to the beat, adds tight Swiss Inter captions with amber highlights and blurred-cinema title cards, plus an optional 1-vs-1 X split. |
| [`codex-image`](codex-image/) | Generate images with the Codex CLI's built-in image tool on your ChatGPT login. Supports reference images for consistent characters and `--transparent` for real alpha cut-outs. |
| [`gemini-api`](gemini-api/) | Use Google's official `gemini-api` CLI from the shell to generate and edit images, video, speech and music, transcribe audio and video, analyze files and YouTube links, and run managed agents. |
| [`gemini-tts`](gemini-tts/) | Text to speech with Google's Gemini TTS for a single voice or multiple speakers. Style is directed in plain language, and output is written to a `.wav` file. |
| [`ig-lookup`](ig-lookup/) | Instagram reels research that ranks a creator's reels by views, captions, likes, comments, dates, and hashtag top reels. Includes mp4 downloads, contact sheets, and Whisper transcripts using headless Playwright and yt-dlp. |
| [`mannequin-3d`](mannequin-3d/) | Make 3D body videos in code: a grey faceless mannequin does any exercise, stretch or posture fix while the working muscles glow, with a muscle menu, labels, voice and sound. Uses Blender as a Python module, rendered to mp4. |
| [`omni-flow`](omni-flow/) | Drive Google Flow (`flow.google.com`) from the terminal with Playwright and a saved Google login to generate videos (Gemini Omni / Veo) and images (Nano Banana) with `@` asset chips, uploads, start/end frames, dry-run credit checks, and automatic downloads. |
| [`stickman`](stickman/) | Draw and animate stick figures for any topic, entirely in code. 56 actions, feelings, clothes, props, crowds and five looks, with original music and synced sounds, rendered to mp4. |
| [`stop-motion-explainer`](stop-motion-explainer/) | Create vertical explainer reels in a hand-made stop-motion paper look. Each voiceover line gets an animated scene, with 12fps boil, grain, taped screenshots, karaoke captions, and HyperFrames rendering. |
| [`whiteboard`](whiteboard/) | Make a whiteboard explainer on any topic: a hand with a marker writes and draws while a voice explains, with pen sounds that follow the hand, rendered to mp4. |
| [`x-lookup`](x-lookup/) | Fetch posts, text, images, and videos from X/Twitter, including trends, single posts, threads, search, and profiles, using headless Playwright. |

Each skill's folder has its own README with requirements and usage.

## Install

Install any skill in one command via [`skills.sh`](https://skills.sh):

```bash
npx skills add Aaryan6/skills --skill ai-video-library
```

Or clone the repo, then link or copy the skill folders you want into wherever your agent looks for skills:

| tool | skills directory |
|---|---|
| Claude Code | `~/.claude/skills/` (global) or `.claude/skills/` (per project) |
| Codex | `~/.codex/skills/` |
| Cursor / OpenCode / others | see that tool's docs; most accept a `skills/` folder in the project |

Linking keeps a skill up to date with `git pull`:

**macOS / Linux**

```bash
git clone https://github.com/Aaryan6/skills.git
ln -s "$(pwd)/skills/x-lookup" ~/.claude/skills/x-lookup
```

**Windows (PowerShell)**

```powershell
git clone https://github.com/Aaryan6/skills.git
New-Item -ItemType Junction -Path "$HOME\.claude\skills\x-lookup" -Target "$PWD\skills\x-lookup"
```

Swap `x-lookup` for whichever skill you want, and the target directory for your tool's.

## License

MIT. See [LICENSE](LICENSE).
