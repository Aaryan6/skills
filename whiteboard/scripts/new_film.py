"""python new_film.py <folder> [--example name]  -> a new whiteboard film to edit. Without --example it is the short starter."""
import pathlib, shutil, sys

S = pathlib.Path(__file__).resolve().parent.parent
names = sorted(p.stem for p in (S / "examples").glob("*.js"))
if len(sys.argv) < 2 or sys.argv[1].startswith("-"): sys.exit(__doc__ + "\nExamples: " + ", ".join(names))
dst = pathlib.Path(sys.argv[1]); ex = sys.argv[sys.argv.index("--example") + 1] if "--example" in sys.argv else None
if ex and ex not in names: sys.exit(f"no example called {ex}. There are: {', '.join(names)}")
if dst.exists() and any(dst.iterdir()): sys.exit(f"{dst} is not empty")
shutil.copytree(S / "template", dst, dirs_exist_ok=True, ignore=shutil.ignore_patterns("check", "out", "audio", "voice.js", "__pycache__"))
if ex: shutil.copy(S / "examples" / f"{ex}.js", dst / "board.js")
print(f"{dst}\nEdit board.js, then: python render.py --at all | python voice.py | python render.py")
