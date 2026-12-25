"""Run by ./make.ts in Blender: -- <folder of the work> <model>..."""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bicycle
import casket
import chopsticks
import comb
import feast
import necklace
import podium
import portrait
import radiator
import scales
import serpent
import skull
import teleprinter
import winding_key

work, *names = sys.argv[sys.argv.index("--") + 1 :]
# What makes each of them; one of which there are several is told which.
alone = {"bicycle": bicycle, "chopsticks": chopsticks, "comb": comb, "necklace": necklace, "radiator": radiator, "scales": scales, "skull": skull, "teleprinter": teleprinter, "winding-key": winding_key}
for name in names:
    what, _, of = name.partition("-")
    if name in alone:
        alone[name].built()
    elif what == "casket":
        casket.built(of)
    elif what == "feast":
        feast.built(of)
    elif what == "serpent":
        serpent.drunk(of)
    elif name == "neck":
        serpent.neck()
    elif name == "tail":
        serpent.tail()
    elif what == "podium":
        podium.built(of)
    elif what == "portrait":
        portrait.built(of, os.path.join(work, f"{of}.png"))
    else:
        raise SystemExit(f"nobody knows how to make {name}")
