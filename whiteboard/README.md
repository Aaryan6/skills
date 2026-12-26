# whiteboard

Make a whiteboard explainer on any topic, entirely in code. A hand with a marker writes the words and draws the pictures while a voice explains, and the pen sounds follow the hand. Rendered to mp4, upright, wide or square.

Comes with about 80 ready drawings, people in 25 poses and a pen font. The hand can cross out, circle, highlight, erase and change drawings, and three boards are included: wall, clean glossy and squared paper.

## Requirements

- **Python 3** with `pip install playwright numpy scipy pillow faster-whisper`
- **Google Chrome** and **ffmpeg**
- For the generated voice, a **Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey), exported as `GEMINI_API_KEY`. Not needed if you use your own recording.

## Install

```bash
git clone https://github.com/Aaryan6/skills.git
ln -s "$(pwd)/skills/whiteboard" ~/.claude/skills/whiteboard
```

On Windows, or for another agent, see the [repo README](../README.md#install).

## Usage

Ask your agent: `/whiteboard why your phone battery dies faster in winter`

Or run the scripts yourself:

```bash
python ~/.claude/skills/whiteboard/scripts/new_film.py my-film   # add --example compound-interest-wide to start from a finished film
cd my-film
# edit board.js, then:
python render.py --at all    # one still after every drawing -> check/sheet.png
python voice.py              # record the script with Gemini, or: --file my.wav
python render.py             # out/film.mp4, with sound
```

`python render.py --things` and `--people` make pictures of every ready drawing and pose.

## Files

- `SKILL.md`: what the agent reads
- `references/directing.md`: finding the picture for every line
- `references/board.md`: every command, option and timing word
- `references/drawing.md`: adding your own drawings and poses

Ready-made whiteboard animations to edit by hand are in the [AI Video Library](https://aaryan6.github.io/ai-video-library/).
