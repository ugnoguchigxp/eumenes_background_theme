"""The wagon of the god of thunder, drawn by two goats towards those who watch: a low open one of oak and iron, in which
two may stand side by side behind its front, one at the mark of the wagon and one beside them. What moves as it goes is
by itself: `wheels`, the `goats`, and their legs, one of the one with one of the other, for both leap together."""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, block, curve, lathe, tube

# Half way between the two who stand in it, seen from the mark that it is at; how far behind that they stand.
MIDDLE = 0.48
FRONT = 0.24  # Its front board, before their knees.
BACK = 1.16
HALF = 1.06
FLAT = Matrix.Rotation(math.pi / 2, 4, "Y")
# Where a goat is, and its legs from there: how far back these are, and how high up they begin.
GOATS = -1.13
FORE, HIND, HIP = 0.05, 0.76, 0.66


def wheel(part, x, y, r):
    ring = [Vector((x, y + r * math.cos(a), r + 0.052 + r * math.sin(a))) for a in (2 * math.pi * i / 20 for i in range(20))]
    part.add(*tube(ring, 0.052, 6, True), "iron")
    part.add(*tube([Vector((x, y + (p.y - y) * 0.92, r + 0.052 + (p.z - r - 0.052) * 0.92)) for p in ring], 0.046, 6, True), "walnut")
    for i in range(8):
        a = 2 * math.pi * i / 8 + 0.2
        part.add(*tube([(x, y, r + 0.052), (x, y + r * 0.9 * math.cos(a), r + 0.052 + r * 0.9 * math.sin(a))], 0.030, 6), "walnut")
    part.add(*lathe([(0.085, -0.10), (0.095, 0), (0.060, 0.09)], 10), "iron", Matrix.Translation((x, y, r + 0.052)) @ FLAT)


def goat(part, legs, x, y, side):
    """Seen from before, its head low. `legs`: the parts that its left and right fore legs and hind legs go to."""
    at = lambda a, b, c: Vector((x + a, y + b, c))
    coat, dark = "enamel-cream", "ink"
    part.add(*ball(1, at(0, 0.46, 0.74), (0.225, 0.50, 0.245), 14, 8), coat)
    part.add(*ball(1, at(0, 0.06, 0.80), (0.205, 0.25, 0.250), 12, 7), coat)
    part.add(*tube([at(0, 0.02, 0.86), at(0, -0.17, 1.08), at(0, -0.26, 1.18)], [0.165, 0.125, 0.105], 10), coat)
    # Its legs, as it stands: ./plans.ts has them go.
    for leg, (a, b, knee) in zip(legs, ((-0.12, FORE, -0.05), (0.12, FORE, -0.05), (-0.13, HIND, 0.05), (0.13, HIND, 0.05))):
        line = [at(a, b, HIP), at(a, b + knee, 0.36), at(a, b, 0.055)]
        leg.add(*tube(line, [0.075, 0.050, 0.036], 7), coat)
        leg.add(*lathe([(0.052, 0), (0.040, 0.075)], 8), dark, Matrix.Translation(line[-1] - Vector((0, 0, 0.055))))
    # Its head, with a beard as its master has, and horns that go round.
    head = at(0, -0.34, 1.20)
    tilt = Matrix.Translation(head) @ Matrix.Rotation(math.radians(24), 4, "X") @ Matrix.Rotation(math.radians(side * 7), 4, "Y")
    part.add(*ball(1, (0, 0, 0.02), (0.125, 0.165, 0.135), 12, 8), coat, tilt)
    part.add(*tube([(0, -0.06, -0.01), (0, -0.215, -0.055), (0, -0.275, -0.070)], [0.110, 0.082, 0.050], 10), coat, tilt)
    part.add(*ball(0.045, (0, -0.300, -0.045), (1.2, 0.55, 0.75), 8, 5), dark, tilt)
    for s in (-1, 1):
        part.add(*ball(0.038, (s * 0.095, -0.105, 0.065), (0.75, 0.8, 1.0), 8, 6), "amber", tilt)
        part.add(*block((0.036, 0.016, 0.012), (s * 0.108, -0.133, 0.066)), dark, tilt)
        part.add(*tube([(s * 0.10, 0.03, 0.06), (s * 0.20, 0.02, 0.045), (s * 0.285, 0.0, -0.02)], [0.030, 0.046, 0.010], 6), coat, tilt)
        horn = [(s * (0.055 + 0.105 * math.sin(a) + 0.045 * a), 0.03 + 0.135 * (1 - math.cos(a)), 0.12 + 0.19 * math.sin(a * 0.78)) for a in (0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0)]
        part.add(*tube(horn, [0.046, 0.044, 0.041, 0.036, 0.030, 0.022, 0.006], 8), "strap", tilt)
    part.add(*tube([(0, -0.17, -0.11), (0, -0.19, -0.23), (0, -0.16, -0.36)], [0.048, 0.040, 0.005], 7), "enamel-shade", tilt)
    # A collar with a bell on it, and the strap that it pulls by.
    ring = [at(0.205 * math.cos(a), -0.055 + 0.07 * math.sin(a), 0.955 + 0.215 * math.sin(a)) for a in (2 * math.pi * i / 14 for i in range(14))]
    part.add(*tube(ring, 0.028, 6, True), "ribbon")
    part.add(*lathe([(0.058, 0), (0.046, 0.045), (0.020, 0.085)], 10), "gold", Matrix.Translation(at(0, -0.155, 0.650)))
    for s in (-1, 1):
        part.add(*tube([at(s * 0.215, 0.02, 0.84), at(s * 0.262, 0.52, 0.76), at(s * 0.255, 1.02, 0.60)], 0.017, 5), "ribbon")


def built():
    kit.fresh()
    still, wheels, goats = Part("still"), Part("wheels"), Part("goats")
    fore, hind = [Part("fore-a"), Part("fore-b")], [Part("hind-a"), Part("hind-b")]
    wood, x = "walnut", MIDDLE
    # It has no floor, for whoever is in it stands on the ground: its boards go down to there, and hide that.
    for i in range(6):
        still.add(*block((2 * HALF / 6 - 0.012, 0.13, 0.86), (x - HALF + (i + 0.5) * 2 * HALF / 6, FRONT, 0.47 + 0.030 * math.cos((i - 2.5) * 0.6)), 0.014), wood)
    top = curve([(x - HALF, FRONT, 0.90), (x - HALF * 0.5, FRONT - 0.05, 0.985), (x, FRONT - 0.07, 1.02), (x + HALF * 0.5, FRONT - 0.05, 0.985), (x + HALF, FRONT, 0.90)], 3)
    still.add(*tube(top, 0.056, 8), "brass")
    still.add(*tube([(x - HALF, FRONT - 0.075, 0.13), (x + HALF, FRONT - 0.075, 0.13)], 0.040, 6), "iron")
    # A thunderbolt of gold on its front.
    bolt = [(-0.10, 0.30), (0.13, 0.30), (0.035, 0.09), (0.155, 0.09), (-0.10, -0.30), (-0.015, -0.02), (-0.145, -0.02)]
    y = FRONT - 0.075
    places = [(x + a, y, 0.55 + b) for a, b in bolt] + [(x + a, y - 0.035, 0.55 + b) for a, b in bolt]
    n = len(bolt)
    faces = [(n + 0, n + 6, n + 5, n + 2, n + 1), (n + 2, n + 5, n + 4, n + 3)] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    still.add(places, faces, "gold")
    for s in (-1, 1):
        # Its sides fall away to the back, and end in the head of a dragon.
        edge = x + s * HALF
        still.add(*block((0.075, BACK - FRONT, 0.65), (edge, (BACK + FRONT) / 2, 0.375), 0.014), wood)
        still.add(*tube(curve([(edge, BACK, 0.72), (edge, 0.60, 0.80), (edge, FRONT, 0.90), (edge + s * 0.05, FRONT - 0.13, 1.16), (edge + s * 0.02, FRONT - 0.33, 1.27)], 3), [0.045] * 9 + [0.052, 0.062, 0.070, 0.040], 8), wood)
        still.add(*ball(0.026, (edge + s * 0.075, FRONT - 0.22, 1.285), (1, 1, 1), 7, 5), "gold")
        wheel(wheels, x + s * (HALF + 0.17), 0.74, 0.46)
        still.add(*tube([(edge, 0.74, 0.51), (edge + s * 0.17, 0.74, 0.51)], 0.045, 6), "iron")
    # A low board behind their heels, with a bar on it.
    still.add(*block((2 * HALF, 0.06, 0.34), (x, BACK - 0.03, 0.22), 0.014), wood)
    still.add(*tube([(x - HALF, BACK - 0.03, 0.40), (x + HALF, BACK - 0.03, 0.40)], 0.036, 6), "brass")
    # What it is pulled by, between the two.
    still.add(*tube([(x, FRONT - 0.02, 0.30), (x, -0.62, 0.62), (x, -1.52, 0.80)], [0.050, 0.044, 0.036], 7), wood)
    still.add(*tube([(x - 0.60, -0.98, 0.99), (x - 0.30, -0.98, 1.03), (x, -0.98, 0.985), (x + 0.30, -0.98, 1.03), (x + 0.60, -0.98, 0.99)], 0.036, 7), wood)
    goat(goats, [*fore, *hind], x - 0.46, GOATS, -1)
    goat(goats, [*fore[::-1], *hind[::-1]], x + 0.46, GOATS, 1)
    objects = [it.built(42) for it in (still, wheels, goats, *fore, *hind)]
    kit.opened(objects, far=0.30, least=0.62, steps=10)
    kit.told("goatcart", objects, "goatcart")
