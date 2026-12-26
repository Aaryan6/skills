"""python new_film.py <folder> [--example name]  -> a new film to edit. Without --example it is the starter."""
import pathlib, shutil, sys

A = pathlib.Path(__file__).resolve().parent.parent / "assets"
names = sorted(p.stem for p in (A / "examples").iterdir())
if len(sys.argv) < 2 or sys.argv[1].startswith("-"):
    sys.exit(__doc__ + "\nExamples: " + ", ".join(names))
dst = pathlib.Path(sys.argv[1])
ex = sys.argv[sys.argv.index("--example") + 1] if "--example" in sys.argv else None
if ex and ex not in names:
    sys.exit(f"no example called {ex}. There are: {', '.join(names)}")
if dst.exists() and any(dst.iterdir()):
    sys.exit(f"{dst} is not empty")
own = ex and (A / "examples" / ex).is_dir()
shutil.copytree(A / "examples" / ex if own else A / "template", dst, dirs_exist_ok=True,
                ignore=shutil.ignore_patterns("check", "out", "events.json", "__pycache__"))
if ex and not own:
    shutil.copy(A / "examples" / f"{ex}.js", dst / "scene.js")
print(f"{dst}\nEdit {'story.js' if own else 'scene.js'}, then: node checks.js | python render.py --at all | python render.py")
