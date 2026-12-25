"""Run by ./make.ts in Blender: -- <folder of the work> <model>..."""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import casket
import portrait
import scales
import skull

work, *names = sys.argv[sys.argv.index("--") + 1 :]
for name in names:
    what, _, of = name.partition("-")
    if what == "casket":
        casket.built(of)
    elif what == "portrait":
        portrait.built(of, os.path.join(work, f"{of}.png"))
    elif what == "skull":
        skull.built()
    elif what == "scales":
        scales.built()
    else:
        raise SystemExit(f"nobody knows how to make {name}")
