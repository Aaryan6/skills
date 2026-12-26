# Design tips for short vertical videos

Read this when you plan scenes, before you pick pieces from the library. The chosen theme's `THEME.md` wins wherever the two disagree.

`LIB` means `python <path-to-skill>/scripts/lib.py`.

## Before you start: four checks per scene

1. **What is the one thing to look at?** If you can name two, split the scene or shrink one.
2. **Can it be understood with the sound off, in one second?** If not, cut words.
3. **Is something already moving on the first frame?** A scene that starts empty looks like a mistake.
4. **Does it differ from the scene before?** Change the size of the subject, the ground colour or the layout. Three similar scenes in a row feel slow.

## Text

- **Biggest text is the message.** Make one word or number clearly larger than the rest, about three times or more. If everything is large, nothing is.
- **Fewer words than you think.** Three to five words at a time. The voice carries the full sentence.
- **Two fonts at most.** One with character for headlines, one plain font for small text. If you are unsure, use one font in two weights.
- **Pairs that work:** condensed bold with a plain sans, heavy grotesk with a mono, serif italic with a clean sans.
- **Pairs that fight:** two display fonts, two scripts, or two plain sans fonts that are almost the same.
- **Smallest size:** 40px on a 1080 wide frame for anything people must read. Smaller is only for decoration.
- **Tight for large, normal for small.** Large type looks better with less letter spacing. Small type needs its normal spacing.
- **Do not trust colour alone.** Text on footage needs a dark area behind it. Test it in greyscale: if it disappears, fix the contrast.

Try: `LIB find --in captions --type kinetic-stack`, `LIB show theme-style-swiss-type`

## Layout

- **One focal point, with empty space around it.** Leave about a third of the frame free. Empty space tells people where to look.
- **Pick one edge and keep to it.** Line up text and objects on the same left edge through the whole video.
- **Number of pictures sets the energy.** One feels calm and important. Two compare. Three or more feel busy, so use that for "so many options" and not by accident.
- **Keep clear of the app buttons.** Nothing important in the bottom 300px, or in the right 120px of the lower half.
- **Break the frame once.** An object that crosses the edge of a card or runs off screen adds depth. Do it for the key scene only.

## Colour

- **One ground, one text colour, one accent.** Use the accent for the thing being talked about and nothing else.
- **The accent has a meaning.** If yellow marks the answer in scene one, it marks the answer in every scene.
- **Change the ground, not the palette.** Light, dark and full accent grounds give three looks from the same colours.

## Movement

- **Fast start, soft stop.** Use `expo.out` or `power4.out` for things that arrive. Even speed is for writing, counting and slow drift.
- **Wind up before a big move.** A small move the other way for 0.08 to 0.12s makes a jump or throw feel strong.
- **Curved paths for objects, straight paths for type.** Thrown or dropped things follow an arc. Words slide in a line.
- **Overshoot is a choice.** 5 to 10% past the end feels playful. No overshoot feels serious. Do not mix both in one theme.
- **Stagger by 0.03 to 0.08s.** Items that arrive together look like a slide. Longer gaps feel slow.
- **Let things come to rest.** Hold a finished scene for 0.4 to 0.8s so people can read it.
- **Move for a reason.** Each move should show order, cause, size or change. If you can't say which, remove it.

Try: `LIB find --in animations --type hook --where full`

## Cuts and shots

- **Mix sizes:** wide to show the place, medium to explain, very close for the detail that matters.
- **Cut on a word or a beat.** For music, one beat in seconds is 60 / BPM.
- **Hard cut by default.** Save special transitions for a change of topic, two or three per video.
- **Carry something across a cut.** The same colour, position or object on both sides makes it feel smooth.

Try: `LIB find --in animations --type transition`

## First two seconds

- Put the most interesting picture first. A logo or a greeting is not it.
- Show what the viewer gets, in words they would use themselves.
- Something should move at once and something should change before 1.5s.

## Sound

- One sound per visible move, and quieter than you think: about 0.2 to 0.35 under a voice.
- Leave some moves silent. If every cut has a whoosh, none is noticed.
- A short gap in the music before the key line works better than a louder effect.

Try: `LIB find whoosh --in sfx`, `LIB find --in music`

## Which look for which idea

| The video is about | Start with |
|---|---|
| How something works, what is inside | `LIB show theme-style-blueprint` |
| An opinion, a rule, a short list | `LIB show theme-style-swiss-type` |
| A step-by-step explanation | `LIB show theme-style-whiteboard` |
| A small story or a joke | `LIB show theme-style-cartoon` or `LIB show theme-style-stickman` |
| A person talking to camera | `LIB find talking-head --in themes` |

## Last check

Look at the frames as a grid of small pictures. You should be able to tell the scenes apart, find the main point in each one, and see one style across all of them.
