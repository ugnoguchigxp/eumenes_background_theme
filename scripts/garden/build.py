"""Builds the Japanese garden's things and writes each as plain lists (make.ts packs them):
    blender -b --factory-startup --python-exit-code 1 -P build.py -- <out directory> [name...]

The tools are the megacity's (../megacity/kit.py) and ./solid.py. The pictures the things are made after are
described in ./GUIDE.md. A maker is asked for a size and whether it is the shape for far off.
"""
import json
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True
here = Path(__file__).resolve().parent
sys.path[:0] = [str(here), str(here.parent / "megacity")]

import carp  # noqa: E402
import kit  # noqa: E402
import lanterns  # noqa: E402
import roof  # noqa: E402
import stones  # noqa: E402
import straw  # noqa: E402
import tools  # noqa: E402

makers = {name: make for part in (stones, lanterns, roof, tools, straw, carp) for name, make in part.makers.items()}
# The sizes are said once, for the packing and the tests too.
sizes = {name: [float(v) for v in size.split(",")]
         for name, size in re.findall(r'^\t"?([\w-]+)"?: \{\s*size: \[([^\]]+)\]', (here / "specs.ts").read_text(), re.M)}


def finished(mesh, reach):
    return kit.dump(mesh, *kit.openness(mesh, ("floor",), reach))


arguments = sys.argv[sys.argv.index("--") + 1:]
folder = Path(arguments[0])
folder.mkdir(parents=True, exist_ok=True)
for name in arguments[1:] or list(makers):
    size = sizes[name]
    near, far = makers[name](size, False), makers[name](size, True)
    reach = 0.6 * max(size)
    # What stands in it over and over is kept once, and its places in rows of eight (../megacity/glb.ts).
    pieces = [{"shape": finished(piece, reach), "places": [[*place, 0] for place in places]}
              for piece, places in near.repeats]
    out = {"near": finished(near, reach), "far": finished(far, reach), "pieces": pieces}
    (folder / f"{name}.json").write_text(json.dumps(out))
    print("[made]", name, len(near.p), len(near.tris), len(far.tris))
