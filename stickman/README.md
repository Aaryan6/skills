# stickman

Draw and animate stick figures for any topic, entirely in code (Canvas 2D, no AI video). You say who does what and when; the skill writes a small scene file and renders an mp4 with original music and synced sounds.

56 ready actions plus any pose by hand, 15 feelings, clothes, about 40 props, crowds, speech bubbles, a moving camera, and five looks: black studio, paper line drawing, chalk, flat colour and clean white. Upright or wide.

## Requirements

- **Python 3** with `pip install playwright numpy scipy pillow`
- **Google Chrome**, **Node** and **ffmpeg**

No API key is needed.

## Install

```bash
git clone https://github.com/Aaryan6/skills.git
ln -s "$(pwd)/skills/stickman" ~/.claude/skills/stickman
```

On Windows, or for another agent, see the [repo README](../README.md#install).

## Usage

Ask your agent: `/stickman why small daily habits beat one big push`

Or run the scripts yourself:

```bash
python ~/.claude/skills/stickman/scripts/new_film.py my-film   # add --example meeting-wide to start from a finished film
cd my-film
# edit scene.js, then:
node checks.js              # wrong names, jumping limbs, people out of frame
python render.py --at all   # one still every half second -> check/sheet.png
python render.py            # out/film.mp4, with sound
```

To see every action moving, open [`assets/template/actions.html`](assets/template/actions.html) in Chrome.

## Files

- `SKILL.md`: what the agent reads
- `references/directing.md`: turning a topic into something a body can do
- `references/scene.md`: every field, action, prop and look, and how to add your own
- `references/engine.md`: how the drawing engine works

Ready-made stickman animations to edit by hand are in the [AI Video Library](https://aaryan6.github.io/ai-video-library/).
