"""A fog horn to be pumped by hand, as small as a jug: what a ship has left when there is no steam for its own."""
import math

from mathutils import Matrix

import kit
from kit import Part, curve, lathe, rings, swept, tube

BODY = 0.036


def built():
    kit.fresh()
    still = Part("still")
    # The pump: a cylinder on a foot, its rod drawn out of the top, with a bar across it to push on.
    still.add(*lathe([(0.046, 0), (0.046, 0.008), (0.040, 0.014), (BODY, 0.018), (BODY, 0.186)], 18, True, False), "enamel-navy")
    for z in (0.026, 0.178):
        still.add(*lathe([(BODY, -0.007), (BODY + 0.005, -0.004), (BODY + 0.005, 0.004), (BODY, 0.007)], 18, False, False), "brass", Matrix.Translation((0, 0, z)))
    still.add(*lathe([(BODY + 0.003, 0.184), (BODY + 0.003, 0.192), (0.016, 0.200), (0.012, 0.208)], 18, False, True), "brass")
    still.add(*lathe([(0.0065, 0.206), (0.0065, 0.262)], 8, False, False), "steel")
    still.add(*tube([(-0.052, 0, 0.266), (0.052, 0, 0.266)], 0.0115, 10), "walnut")
    for s in (-1, 1):
        still.add(*tube([(s * 0.049, 0, 0.266), (s * 0.055, 0, 0.266)], 0.0130, 10), "brass")
    # The horn comes out of its side, over the hand, and opens towards those who watch.
    line = curve([(0.026, 0, 0.146), (0.070, -0.006, 0.154), (0.118, -0.020, 0.170), (0.158, -0.040, 0.192), (0.186, -0.058, 0.210)], 4)
    many = len(line) - 1
    wide = [0.0115 + 0.052 * (i / many) ** 3.2 for i in range(many + 1)]
    loops, frames = swept(line, wide, (0, 0, 1), 16)
    still.add(*rings(loops, False, False), "brass")
    # Its mouth: a rolled edge, and dark within.
    at, way, side, back = frames[-1]
    edge = [at + wide[-1] * (math.cos(a) * side + math.sin(a) * back) for a in (2 * math.pi * k / 20 for k in range(20))]
    still.add(*tube(edge, 0.0050, 6, True), "brass")
    within = [[p + way * -0.004 for p in loops[-1]], [at + (p - at) * 0.42 - way * 0.030 for p in loops[-1]]]
    places, faces = rings(within, False, True)
    still.add(places, [f[::-1] for f in faces[:-1]] + [faces[-1]], "hollow")
    objects = [still.built(46)]
    kit.opened(objects, far=0.05)
    kit.told("hand-horn", objects, "hand-horn")
