"""A key to wind up clockwork with, much larger than any clock would need."""
import math

from mathutils import Matrix

import kit
from kit import Part, block, boxy, lathe, tube


def built():
    kit.fresh()
    still = Part("still")
    metal, deep = "brass", "gold-deep"
    middle = 0.196
    for s in (-1, 1):
        loop = []
        for i in range(24):
            a = 2 * math.pi * i / 24
            # (A leaf: narrow where it meets the other, round at its end.)
            x = 0.069 - 0.053 * math.cos(a)
            z = 0.064 * math.sin(a) * (0.62 + 0.38 * min(1, x / 0.085))
            loop.append((s * x, 0, middle + z))
        still.add(*tube(loop, 0.0145, 8, True), metal, Matrix.Diagonal((1, 1.15, 1, 1)))
    still.add(*lathe([(0.012, -0.004), (0.026, 0.004), (0.028, 0.016), (0.020, 0.028), (0.026, 0.048), (0.026, 0.060), (0.014, 0.070)], 14), metal, Matrix.Translation((0, 0, middle - 0.036)))
    # The shaft goes down to a square end with a hole for the pin that it turns.
    still.add(*lathe([(0.0185, 0.060), (0.0185, 0.165)], 14, False, False), metal)
    for z in (0.070, 0.138):
        still.add(*lathe([(0.018, -0.007), (0.0255, -0.004), (0.0255, 0.004), (0.018, 0.007)], 14), deep, Matrix.Translation((0, 0, z)))
    still.add(*boxy([(0, 0.044, 0.044), (0.005, 0.050, 0.050), (0.055, 0.050, 0.050), (0.063, 0.040, 0.040)], r=0.005, seg=1), metal)
    still.add(*block((0.026, 0.026, 0.002), (0, 0, 0.0005)), "hollow")
    objects = [still.built(46)]
    kit.opened(objects, far=0.05)
    kit.told("winding-key", objects, "winding-key")
