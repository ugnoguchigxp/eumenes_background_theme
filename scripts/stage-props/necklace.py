"""A necklace fit for a goddess, or for a god who has to pass for one: a collar of gold with stones on it and drops of
amber below. Whoever holds it has an end of it in each hand."""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, lathe, rings, tube

ENDS = math.radians(38)  # How far from the top it is open on each side.
MIDDLE = 0.158
STEPS = 36


def on(t):
    """The way round from one end (0) by the lowest place to the other (1): out from the middle, and how wide it is there."""
    a = math.pi / 2 + ENDS + (2 * math.pi - 2 * ENDS) * t
    low = math.sin(math.pi * t)
    return Vector((math.cos(a), 0, math.sin(a))), 0.013 + 0.052 * low**1.6, 0.088 + 0.016 * (1 - low)


def built():
    kit.fresh()
    still = Part("still")
    middle = Vector((0, 0, MIDDLE))

    def place(t, over, out=0.0):
        way, wide, inner = on(t)
        return middle + way * (inner + wide * over) + Vector((0, -out, 0))

    # A plate that swells towards those who watch, between two rims.
    across = ((0, -0.004), (0, 0.004), (0.5, 0.013), (1, 0.004), (1, -0.004), (0.5, -0.002))
    loops = [[place(i / STEPS, over, out) for over, out in across] for i in range(STEPS + 1)]
    still.add(*rings(loops), "gold")
    for over in (0, 1):
        still.add(*tube([place(i / STEPS, over, 0.002) for i in range(STEPS + 1)], 0.0062, 6), "gold-deep")
    # Stones: a large one below, smaller ones up both sides.
    for k in range(-4, 5):
        t = 0.5 + 0.088 * k
        _, wide, _ = on(t)
        r = 0.36 * wide + (0.004 if k == 0 else 0)
        at = place(t, 0.5, 0.010)
        still.add(*lathe([(r * 1.22, 0), (r * 1.22, 0.005), (r, 0.0065)], 12), "gold-deep", Matrix.Translation(at) @ Matrix.Rotation(math.pi / 2, 4, "X"))
        still.add(*ball(r, at + Vector((0, -0.004, 0)), (1, 0.62, 1), 10, 7), "garnet" if k % 2 == 0 else "amber")
    # Drops along its lower edge.
    for k in range(-5, 6):
        t = 0.5 + 0.052 * k
        way, _, _ = on(t)
        at = place(t, 1, 0.002) + way * 0.004
        long = 0.034 - 0.0022 * abs(k)
        still.add(*tube([at, at + Vector((0, 0, -0.010))], 0.0022, 4), "gold-deep")
        still.add(*lathe([(0.0015, -long), (0.0062, -long + 0.006), (0.0082, -long + 0.012), (0.0060, -long + 0.021), (0.0015, -long + 0.030)], 8), "amber" if k % 2 else "garnet", Matrix.Translation(at + Vector((0, 0, -0.008))))
    # A ring at each end, to hold it by.
    for t in (0, 1):
        at = place(t, 0.5) + Vector((0, 0, 0.012))
        still.add(*tube([at + Vector((0.013 * math.cos(2 * math.pi * i / 12), 0, 0.013 * math.sin(2 * math.pi * i / 12))) for i in range(12)], 0.0042, 5, True), "gold-deep")
    low = min(p.z for p in still.places)
    still.places = [p - Vector((0, 0, low)) for p in still.places]
    objects = [still.built(40)]
    kit.opened(objects, far=0.03, least=0.6)
    kit.told("necklace", objects, "necklace")
