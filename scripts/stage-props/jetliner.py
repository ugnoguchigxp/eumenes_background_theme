"""An airliner (./jumbo.py) that comes towards whoever watches, over a piece of its runway: with its nose up and its wheels
out (`flies`), or with all of them on the ground, its brakes up, and smoke where they touched it (`lands`)."""
import math

from mathutils import Matrix, Vector

import jumbo
import kit
from kit import Part, ball, block, lathe, tube

# How far it is turned aside, so that its wings and its tail are seen, and how long it is on a stage.
WAY = 38
LONG = 4.75
SCALE = LONG / jumbo.LONG
# Where the middle of its wheels is, from its nose: there it is lifted, and turned with its nose up.
WHEELS = 1312
# From there: s goes away from whoever watches, y to their left, z up.
LAID = Matrix(((0, -1, 0, 0), (1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))


def built(how):
    kit.fresh()
    flies = how == "flies"
    # All of it lies along the way the airliner goes, and is turned at the last: numbers that lie in rows take less room.
    way = Matrix.Rotation(math.radians(WAY), 4, "Z")
    over = Matrix.Translation((0, 0.10, 0.62 if flies else 0.036)) @ Matrix.Rotation(math.radians(-5 if flies else 0), 4, "X")
    ground = over.inverted()
    # (Two things in the file: whoever wants the airliner alone takes that.)
    plane, runway = Part("airliner"), Part("runway")
    runway.add(*block((2.70, 5.00, 0.030), (0, 0, 0.015)), "asphalt", ground)
    for s in (-1, 1):
        runway.add(*block((0.07, 4.90, 0.006), (s * 1.24, 0, 0.033)), "enamel-white", ground)
    for i in range(5):
        runway.add(*block((0.09, 0.56, 0.006), (0, -2.05 + i * 1.02, 0.033)), "enamel-white", ground)
    # A sock that shows the wind.
    stands = (way @ over).inverted()
    runway.add(*tube([(1.90, 1.95, 0), (1.90, 1.95, 2.40)], 0.022, 6), "enamel-white", stands)
    for i, of in enumerate(("lantern", "enamel-white", "lantern", "enamel-white")):
        r = lambda k: 0.105 - k * 0.014
        runway.add(*lathe([(r(i), i * 0.11), (r(i + 1), (i + 1) * 0.11)], 10, i == 0, i == 3), of, stands @ Matrix.Translation((1.88, 1.95, 2.28)) @ Matrix.Rotation(math.radians(-99), 4, "Y"))
    to = Matrix.Scale(SCALE, 4) @ LAID @ Matrix.Translation((-WHEELS, 0, 0))
    jumbo.built(plane, to, flies)
    if not flies:
        for side in (-1, 1):
            for s, z, r in ((1480, 34, 32), (1580, 60, 52), (1730, 88, 60)):
                runway.add(*ball(r, (s, side * (150 + (s - 1470) * 0.06), z), (1.25, 1, 0.8), 8, 5), "enamel-white", to)
    objects = [plane.built(46), runway.built(46)]
    kit.opened(objects, far=0.16, steps=8, off=2 * jumbo.OUT * SCALE)
    kit.mixed(objects)
    for made in objects:
        made.matrix_world = way @ over
    kit.told(f"jetliner-{how}", objects, f"jetliner-{how}")
