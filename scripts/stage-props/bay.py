"""A bay as a model on a stand: a tower, a hill and a lighthouse on its shore, a grey ship on its water, and three rods that
say from where the ship is seen. They meet at the ship (`meets`), or each says something else (`apart`)."""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, block, lathe, rings, tube

TOWER, HILL, LIGHT = (-0.52, 0.335), (-0.02, 0.35), (0.52, 0.33)
SHIP = (0.02, -0.20)
# Where the rods end. (Apart, they cross far from each other, and nowhere at the ship.)
ENDS = {
    "meets": (SHIP, SHIP, SHIP),
    "apart": ((0.06, -0.42), (0.42, -0.30), (-0.50, -0.30)),
}


def slab(part, outline, low, high, of, to):
    """A flat piece, its outline against the clock seen from above."""
    part.add(*rings([[(x, y, z) for x, y in outline] for z in (low, high)]), of, to)


def built(how):
    kit.fresh()
    still = Part("still")
    lean = Matrix.Translation((0, 0, 0.80)) @ Matrix.Rotation(math.radians(34), 4, "X")
    still.add(*block((1.56, 1.02, 0.07), (0, 0, -0.030), 0.010), "walnut", lean)
    still.add(*block((1.46, 0.92, 0.014), (0, 0, 0.010)), "enamel-teal", lean)
    shore = [(-0.73, 0.46), (-0.73, 0.16), (-0.62, 0.20), (-0.50, 0.17), (-0.36, 0.25), (-0.20, 0.24), (-0.08, 0.19), (0.10, 0.22), (0.24, 0.28), (0.40, 0.21), (0.54, 0.17), (0.66, 0.22), (0.73, 0.14), (0.73, 0.46)]
    slab(still, shore, 0.0, 0.040, "leaf", lean)
    # A few waves, drawn as lines.
    for x, y in ((-0.50, -0.02), (-0.36, -0.30), (0.40, -0.02), (0.52, -0.34), (-0.62, -0.38), (0.24, -0.40)):
        still.add(*tube([(x - 0.06, y, 0.018), (x - 0.02, y + 0.016, 0.018), (x + 0.02, y, 0.018), (x + 0.06, y + 0.016, 0.018)], 0.005, 4), "enamel-white", lean)
    put = lambda at, z=0.036: lean @ Matrix.Translation((*at, z))
    still.add(*lathe([(0.050, 0), (0.042, 0.02), (0.038, 0.19), (0.052, 0.195), (0.052, 0.225)], 10, False, True), "bone", put(TOWER))
    still.add(*lathe([(0.058, 0.225), (0.004, 0.32)], 10, True, True), "enamel-rust", put(TOWER))
    still.add(*lathe([(0.17, 0), (0.125, 0.07), (0.060, 0.155), (0.012, 0.185)], 11, False, True), "snake-deep", put(HILL))
    for low, high, of in ((0, 0.065, "enamel-white"), (0.065, 0.120, "enamel-rust"), (0.120, 0.190, "enamel-white")):
        r = lambda z: 0.046 - z * 0.09
        still.add(*lathe([(r(low), low), (r(high), high)], 12, False, False), of, put(LIGHT))
    still.add(*lathe([(0.040, 0.190), (0.040, 0.202), (0.026, 0.204), (0.026, 0.245)], 12, True, True), "lamp-pale", put(LIGHT))
    still.add(*lathe([(0.036, 0.245), (0.004, 0.285)], 12, True, True), "enamel-rust", put(LIGHT))
    # The ship: a hull with a sharp bow, a house, a mast and a gun.
    ship = lean @ Matrix.Translation((*SHIP, 0.014)) @ Matrix.Rotation(math.radians(12), 4, "Z") @ Matrix.Scale(1.35, 4)
    hull = lambda k: [(-0.115 * k, -0.026 * k), (0.050, -0.030 * k), (0.135 + 0.015 * (k - 1), 0.0), (0.050, 0.030 * k), (-0.115 * k, 0.026 * k)]
    still.add(*rings([[(x, y, z) for x, y in hull(k)] for z, k in ((0, 0.88), (0.036, 1.08))]), "lead", ship)
    still.add(*block((0.080, 0.036, 0.030), (-0.022, 0, 0.050), 0.003), "enamel-white", ship)
    still.add(*block((0.036, 0.028, 0.026), (-0.006, 0, 0.076), 0.003), "enamel-grey", ship)
    still.add(*tube([(-0.024, 0, 0.08), (-0.024, 0, 0.135)], 0.005, 5), "iron", ship)
    still.add(*block((0.026, 0.020, 0.014), (0.062, 0, 0.044), 0.002), "enamel-grey", ship)
    still.add(*tube([(0.070, 0, 0.046), (0.108, 0, 0.052)], 0.004, 5), "iron", ship)
    # The rods, and round the ship a ring where all of them say the same.
    for start, end in zip((TOWER, HILL, LIGHT), ENDS[how]):
        way = (Vector(end) - Vector(start)).normalized()
        first = Vector(start) + way * 0.05
        last = Vector(end) - way * (0.150 if how == "meets" else 0)
        still.add(*tube([(*first, 0.066), (*last, 0.040)], 0.0105, 6), "amber" if how == "meets" else "lantern", lean)
    if how == "meets":
        ring = [(SHIP[0] + 0.012 + 0.205 * math.cos(a), SHIP[1] + 0.135 * math.sin(a), 0.030) for a in (2 * math.pi * i / 28 for i in range(28))]
        still.add(*tube(ring, 0.0105, 6, True), "amber", lean)
    # The stand.
    for s in (-1, 1):
        front, back = lean @ Vector((s * 0.66, -0.42, -0.06)), lean @ Vector((s * 0.66, 0.40, -0.06))
        still.add(*tube([(s * 0.70, front.y - 0.02, 0), front], 0.022, 6), "pine")
        still.add(*tube([(s * 0.70, back.y + 0.06, 0), back], 0.022, 6), "pine")
        still.add(*tube([(s * 0.70, front.y, 0.20), (s * 0.70, back.y + 0.03, 0.20)], 0.014, 5), "pine")
    still.add(*tube([(-0.70, 0.40, 0.20), (0.70, 0.40, 0.20)], 0.014, 5), "pine")
    objects = [still.built(35)]
    kit.opened(objects, far=0.08)
    kit.told(f"bay-{how}", objects, f"bay-{how}")
