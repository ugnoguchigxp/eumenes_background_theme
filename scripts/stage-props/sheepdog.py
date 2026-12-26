"""A patient that is covered with hair: a large shaggy dog who sits with a bandage on one leg, and with a collar like a
funnel, so as not to lick at it. It is on a low table on which it is examined."""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, block, lathe, tube

HIGH = 0.34


def lock(part, at, way, r, long, of):
    """A lock of hair, from its root to its tip."""
    way = Vector(way).normalized()
    # (None of it goes through what the dog sits on.)
    if way.z < 0:
        long = min(long, (at[2] - 0.004 - r * 0.6) / -way.z)
    if long < 0.03:
        return
    turn = way.to_track_quat("Z", "Y").to_matrix().to_4x4()
    part.add(*lathe([(r * 0.8, 0), (r, long * 0.35), (0.004, long)], 5, False, False), of, Matrix.Translation(Vector(at)) @ turn)


def shaggy(part, middle, radii, rows, long, r, of, skip=lambda n: False):
    """Locks all over a round body, hanging down."""
    middle, seed = Vector(middle), 0
    for i in range(1, rows):
        up = math.pi * i / rows
        many = max(5, round(2 * math.pi * math.sin(up) * max(radii[0], radii[1]) / (r * 1.45)))
        for k in range(many):
            seed += 1
            wave = math.sin(seed * 12.9898) * 0.5 + 0.5
            a = 2 * math.pi * (k + 0.5 * (i % 2) + 0.2 * wave) / many
            n = Vector((math.sin(up) * math.cos(a), math.sin(up) * math.sin(a), math.cos(up)))
            if skip(n):
                continue
            at = middle + Vector((n.x * radii[0], n.y * radii[1], n.z * radii[2]))
            lock(part, at * 0.97 + middle * 0.03, n * 0.75 + Vector((0, 0, -0.85)), r * (0.85 + 0.3 * wave), long * (0.85 + 0.35 * wave), of(n) if callable(of) else of)


def built():
    kit.fresh()
    still = Part("still")
    white, grey = "enamel-white", "enamel-grey"
    # The body, which sits: broad behind, and a white chest.
    still.add(*ball(0.205, (0, 0.10, 0.225), (1.08, 1.05, 1.02), 12, 8), grey)
    still.add(*ball(0.165, (0, -0.02, 0.420), (1.05, 0.95, 1.15), 12, 8), white)
    shaggy(still, (0, 0.10, 0.235), (0.215, 0.215, 0.205), 6, 0.150, 0.058, grey, lambda n: n.y < -0.75 or n.z < -0.7)
    shaggy(still, (0, -0.02, 0.430), (0.170, 0.155, 0.180), 6, 0.150, 0.054, lambda n: grey if n.y > 0.35 else white, lambda n: n.z < -0.7)
    # The legs it sits on, and those it stands on, one of them bandaged.
    for s in (-1, 1):
        still.add(*ball(0.075, (s * 0.205, -0.10, 0.055), (0.90, 1.35, 0.72), 10, 6), white)
        still.add(*tube([(s * 0.092, -0.12, 0.40), (s * 0.095, -0.185, 0.20), (s * 0.098, -0.205, 0.05)], [0.064, 0.056, 0.052], 9), white)
        still.add(*ball(0.066, (s * 0.100, -0.232, 0.044), (0.95, 1.25, 0.68), 10, 6), white)
        if s < 0:
            for i in range(6):
                lock(still, (s * (0.05 + 0.016 * i), -0.195 - 0.012 * (i % 2), 0.235), (0.05 * (i - 2.5), -0.25, -1), 0.030, 0.13, white)
    for i in range(4):
        z = 0.105 + i * 0.036
        still.add(*lathe([(0.066, 0), (0.071, 0.006), (0.071, 0.030), (0.066, 0.036)], 12, i == 0, i == 3), "salmon" if i % 2 else "paper", Matrix.Translation((0.097, -0.199 + 0.012 * i, z)) @ Matrix.Rotation(math.radians(-8), 4, "X"))
    # The tail beside it.
    for i in range(5):
        lock(still, (0.20 + 0.030 * i, 0.20 - 0.02 * i, 0.10 + 0.012 * i), (1, -0.3, 0.25), 0.050, 0.14, white if i > 2 else grey)
    # The head: hair over its eyes, a nose, a tongue, ears that hang.
    head = Vector((0, -0.115, 0.700))
    still.add(*ball(0.145, head, (1.05, 1.0, 0.98), 12, 8), white)
    still.add(*ball(0.080, head + Vector((0, -0.125, -0.045)), (1.10, 1.05, 0.82), 10, 7), white)
    still.add(*ball(0.034, head + Vector((0, -0.215, -0.012)), (1.25, 0.9, 0.85), 9, 6), "ink")
    still.add(*ball(0.036, head + Vector((0, -0.172, -0.118)), (0.95, 0.75, 1.35), 9, 6), "blush")
    for i in range(9):
        a = (i - 4) / 4
        lock(still, head + Vector((a * 0.105, -0.075 - 0.035 * (1 - a * a), 0.105 - 0.02 * abs(a))), (a * 0.35, -0.55, -0.80), 0.036, 0.150, white)
    for i in range(7):
        a = (i - 3) / 3
        lock(still, head + Vector((a * 0.060, -0.015, 0.128)), (a * 0.9, -0.35, 0.30), 0.032, 0.085, white)
    for s in (-1, 1):
        for i in range(3):
            lock(still, head + Vector((s * (0.115 + 0.008 * i), -0.02 + 0.035 * i, 0.085)), (s * 0.55, 0, -1), 0.044, 0.215, grey)
        for i in range(3):
            lock(still, head + Vector((s * (0.030 + 0.022 * i), -0.165 + 0.012 * i, -0.075)), (s * 0.35, -0.25, -1), 0.028, 0.085, white)
    # The funnel.
    lean = Matrix.Translation(head + Vector((0, 0.055, -0.045))) @ Matrix.Rotation(math.radians(77), 4, "X")
    still.add(*lathe([(0.135, 0), (0.270, 0.200), (0.276, 0.204), (0.276, 0.197), (0.141, -0.006)], 22, False, False), "enamel-teal", lean)
    still.add(*lathe([(0.268, 0.198), (0.280, 0.200), (0.280, 0.212), (0.268, 0.212)], 22, False, False), "enamel-cream", lean)
    # What it is examined on. (The dog was made on the ground: all of it goes up.)
    table = Part("table")
    table.add(*block((0.80, 0.70, 0.045), (0.015, 0.010, HIGH - 0.0225), 0.010), "steel")
    for x in (-0.33, 0.36):
        for y in (-0.28, 0.30):
            table.add(*tube([(x, y, 0), (x, y, HIGH - 0.04)], 0.020, 6), "enamel-grey")
    table.add(*tube([(-0.33, 0.30, 0.10), (0.36, 0.30, 0.10)], 0.012, 5), "enamel-grey")
    dog = still.built(42)
    dog.location.z = HIGH
    objects = [dog, table.built(35)]
    kit.opened(objects, far=0.06, least=0.6)
    kit.told("sheepdog", objects, "sheepdog")
