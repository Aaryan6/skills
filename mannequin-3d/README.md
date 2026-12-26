# mannequin-3d

Make 3D body videos in code: a grey, faceless mannequin in a dark studio does any movement, and the muscles that work glow. For exercises, stretches, posture fixes, warm-ups and right-form-against-wrong-form clips. Blender runs as a Python module, so there is no Blender app to open and no AI video credits to pay for.

![Squat, biceps curl and glute bridge with the working muscles glowing](references/preview.jpg)

[Watch the example](references/example-three-moves.mp4)

30 ready poses plus any pose by hand, 17 muscle areas, 7 glow colours, dumbbells, bar, mat and wall, a sliding muscle menu, exercise names, labels that follow a joint, whooshes, and optional music and voice with captions.

## Requirements

- **Python 3.11** with Blender as a module (about 350 MB):

  ```bash
  uv venv --python 3.11 ~/.cache/bpy-env/.venv
  uv pip install --python ~/.cache/bpy-env/.venv "bpy==4.5.*" "numpy<2" scipy --extra-index-url https://download.blender.org/pypi/
  ```

- **A GPU.** Built on a laptop RTX 3050 with 4 GB. Full quality took about 11 minutes per second of video there; stills take seconds.
- **ffmpeg**, **Node 18+** and **Google Chrome**, for the menu, text and sound step

No API key is needed. Only tested on Windows so far.

## Install

```bash
git clone https://github.com/Aaryan6/skills.git
ln -s "$(pwd)/skills/mannequin-3d" ~/.claude/skills/mannequin-3d
```

On Windows, or for another agent, see the [repo README](../README.md#install).

## Usage

Ask your agent: `/mannequin-3d 5 moves for back pain from sitting`

Or run the scripts yourself (`python` here is the Python 3.11 from above; on Windows it is in `.venv/Scripts`):

```bash
S=~/.claude/skills/mannequin-3d
mkdir my-film && cp $S/references/example-film.json my-film/film.json
python $S/scripts/film.py sheet my-film/film.json          # small picture per half second -> out/sheet.jpg
python $S/scripts/film.py still my-film/film.json 1.2,3.4  # full-size stills
python $S/scripts/film.py icons my-film/film.json          # menu pictures
SC=.5 SPP=8 python $S/scripts/film.py render my-film/film.json   # quick half-size draft; leave out SC and SPP for full quality
python $S/scripts/compose.py my-film/film.json             # menu, names, sound -> mp4
```

A stopped render continues where it left off, and changing one shot redraws only that shot.

## Files

- `SKILL.md`: what the agent reads
- `references/film.md`: every field, pose setting, muscle and prop
- `scripts/poses.json`: the ready poses
- `scripts/check.py`: measures which body parts touch the floor
- `scripts/sculpt/`: how the body was shaped, if you want to change it

## Limits

One body (male build, shorts), fingers only open and close together, no gym machines. It shows skin and surface muscles, not organs or bones. It is an animation tool, not medical advice.

## Credits

The body is reshaped from the male base mesh in Blender Studio's [Human Base Meshes](https://www.blender.org/download/demo-files/), released under CC0. GSAP is downloaded on first use under its own [licence](https://gsap.com/standard-license).
