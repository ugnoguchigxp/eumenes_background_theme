"""A stand to answer questions behind, as in a game before people: a shade on its front, a ring or a wedge, a lamp on its
lid, and under that a hollow in which something may lie that nobody knows of. The lid turns as a casket's does (./casket.py)."""
import math

from mathutils import Matrix

import kit
from casket import lined, rim, under
from kit import Part, block, boxy, lathe, tube

FOOT, RIM = 0.43, 0.63


def shape(of, r):
    """The sign on the front: round, or a wedge with its corners taken off."""
    if of == "ring":
        return [(r * math.cos(a), 0, r * math.sin(a)) for a in (2 * math.pi * i / 28 for i in range(28))]
    out = []
    for k in range(3):
        corner = math.pi / 2 + 2 * math.pi * k / 3
        cx, cz = 0.78 * r * 1.12 * math.cos(corner), 0.78 * r * 1.12 * math.sin(corner) - 0.012
        for i in range(-3, 4):
            a = corner + i * math.radians(20)
            out.append((cx + 0.26 * r * math.cos(a), 0, cz + 0.26 * r * math.sin(a)))
    return out


def built(of):
    kit.fresh()
    still, lid = Part("still"), Part("lid")
    body, light = {"ring": ("enamel-teal", "lamp-pale"), "wedge": ("enamel-rust", "lamp-pale")}[of]
    still.add(*boxy([(0, 0.44, 0.27), (0.045, 0.44, 0.27), (0.052, 0.48, 0.30), (FOOT + 0.02, 0.48, 0.30)], r=0.030, seg=4, high=False), body)
    still.add(*boxy([(FOOT + 0.02, 0.488, 0.306), (FOOT + 0.040, 0.488, 0.306)], r=0.032, seg=4, low=False, high=False), "steel")
    still.add(*under(FOOT + 0.02, (0.488, 0.306), (0.480, 0.300), 0.032), "steel")
    still.add(*rim(FOOT + 0.040, (0.488, 0.306), (0.480, 0.300), 0.032), "steel")
    still.add(*boxy([(FOOT + 0.040, 0.48, 0.30), (RIM - 0.020, 0.48, 0.30), (RIM - 0.014, 0.494, 0.308), (RIM, 0.494, 0.308)], r=0.030, seg=4, low=False, high=False), body)
    still.add(*rim(RIM, (0.494, 0.308), (0.446, 0.262), 0.030), "steel")
    lined(still, [(RIM, 0.446, 0.262), (FOOT + 0.03, 0.442, 0.258), (FOOT + 0.016, 0.434, 0.250)], "velvet-wine", 0.024)
    front = -0.1505
    still.add(*boxy([(0, 0.300, 0.300), (0.007, 0.292, 0.292)], r=0.030, seg=4, low=False), "enamel-cream", Matrix.Translation((0, front + 0.002, 0.245)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
    still.add(*tube(shape(of, 0.092), 0.0165, 6, True), body, Matrix.Translation((0, front - 0.006, 0.245)) @ Matrix.Diagonal((1, 0.6, 1, 1)))
    for x in (-1, 1):
        for z in (-1, 1):
            still.add(*lathe([(0.0075, 0), (0.0075, 0.004), (0.004, 0.006)], 8), "steel", Matrix.Translation((x * 0.128, front - 0.005, 0.245 + z * 0.128)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
    lid.add(*boxy([(RIM, 0.500, 0.310), (RIM + 0.030, 0.500, 0.310), (RIM + 0.058, 0.476, 0.286), (RIM + 0.066, 0.450, 0.260)], r=0.030, seg=4, low=False), body)
    lid.add(*under(RIM, (0.500, 0.310), (0.446, 0.262), 0.030), "steel")
    lined(lid, [(RIM, 0.446, 0.262), (RIM + 0.034, 0.440, 0.256), (RIM + 0.054, 0.420, 0.236)], "velvet-wine", 0.024)
    top = Matrix.Translation((0, 0, RIM + 0.066))
    lid.add(*lathe([(0.066, 0), (0.066, 0.012), (0.056, 0.018)], 18, False, True), "steel", top)
    lid.add(*lathe([(0.050, 0.017), (0.052, 0.040), (0.046, 0.066), (0.030, 0.084), (0.010, 0.091)], 16, False, True), light, top)
    for a in range(3):
        t = math.pi * a / 3
        hoop = [(0.057 * math.cos(b) * math.cos(t), 0.057 * math.cos(b) * math.sin(t), 0.020 + 0.076 * math.sin(b)) for b in (math.pi * i / 10 for i in range(11))]
        lid.add(*tube(hoop, 0.0035, 4), "steel", top)
    objects = [still.built(44), lid.built(44)]
    kit.opened(objects)
    kit.told(f"podium-{of}", objects, f"podium-{of}")
