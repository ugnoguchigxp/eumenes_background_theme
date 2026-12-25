"""A radiator with a board on it, and on that a mug of tin, chained and locked to the pipe."""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, block, boxy, lathe, tube

RIBS, APART, DEEP = 9, 0.064, 0.17
TOP = 0.735
PIPE = 0.352


def chain(part, line, of, long=0.034, thick=0.0040):
    """Links along a line, every other one turned."""
    line = [Vector(p) for p in line]
    far = [0.0]
    for a, b in zip(line, line[1:]):
        far.append(far[-1] + (b - a).length)
    many = max(2, round(far[-1] / (long * 0.70)))
    for k in range(many):
        at = far[-1] * (k + 0.5) / many
        i = max(0, next(i for i in range(1, len(line)) if far[i] >= at) - 1)
        way = (line[i + 1] - line[i]).normalized()
        middle = line[i] + way * (at - far[i])
        turn = way.to_track_quat("X", "Z").to_matrix().to_4x4()
        oval = [((long / 2 - 0.009) * (1 if math.cos(a) > 0 else -1) + 0.009 * math.cos(a), 0.0100 * math.sin(a), 0) for a in (2 * math.pi * (j + 0.5) / 8 for j in range(8))]
        part.add(*tube(oval, thick, 4, True), of, Matrix.Translation(middle) @ turn @ Matrix.Rotation(math.pi / 2 * (k % 2) + 0.4, 4, "X"))


def sagging(a, b, much, n=16):
    a, b = Vector(a), Vector(b)
    return [a.lerp(b, i / n) - Vector((0, 0, much * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)]


def built():
    kit.fresh()
    still = Part("still")
    left = -0.055 - APART * (RIBS - 1) / 2
    for i in range(RIBS):
        x = left + APART * i
        end = i in (0, RIBS - 1)
        foot = 0.0 if end else 0.085
        rows = [(0.085, 0.030, DEEP - 0.05), (0.100, 0.052, DEEP - 0.012), (0.125, 0.058, DEEP), (0.655, 0.058, DEEP), (0.682, 0.052, DEEP - 0.012), (0.698, 0.030, DEEP - 0.05)]
        still.add(*boxy(rows, r=0.026, seg=3), "enamel-cream", Matrix.Translation((x, 0, 0)))
        # (Each is two pipes, with a gap between them.)
        for s in (-1, 1):
            still.add(*block((0.030, 0.005, 0.44), (x, s * (DEEP / 2 + 0.0005), 0.39), 0.002), "enamel-shade")
        if end:
            for s in (-1, 1):
                still.add(*boxy([(0, 0.060, 0.050), (0.014, 0.056, 0.046), (0.034, 0.036, 0.032), (0.110, 0.044, 0.044)], r=0.012, seg=2), "enamel-cream", Matrix.Translation((x, s * (DEEP / 2 - 0.030), foot)))
    for z in (0.165, 0.620):
        still.add(*tube([(left, 0, z), (left + APART * (RIBS - 1), 0, z)], 0.030, 10), "enamel-cream")
    still.add(*block((APART * RIBS + 0.03, 0.225, 0.026), (-0.055, 0, TOP - 0.013), 0.006), "walnut")
    for x in (left + 0.06, left + APART * (RIBS - 1) - 0.06):
        still.add(*block((0.030, 0.16, 0.016), (x, 0, 0.704), 0), "iron")
    # The pipe comes out of the floor, and goes on up past where it feeds the ribs.
    still.add(*lathe([(0.040, 0), (0.040, 0.008), (0.026, 0.014), (0.0185, 0.016), (0.0185, 0.560)], 12, True, False), "copper", Matrix.Translation((PIPE, 0, 0)))
    bend = [(PIPE, 0, 0.555), (PIPE, 0, 0.590), (PIPE - 0.010, 0, 0.612), (PIPE - 0.034, 0, 0.620), (left + APART * (RIBS - 1) + 0.02, 0, 0.620)]
    still.add(*tube(bend, 0.0185, 12), "copper")
    for z in (0.300, 0.540):
        still.add(*lathe([(0.020, -0.018), (0.027, -0.014), (0.027, 0.014), (0.020, 0.018)], 6), "brass", Matrix.Translation((PIPE, 0, z)))
    tap = Matrix.Translation((PIPE, 0, 0.300)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    still.add(*lathe([(0.009, 0), (0.009, 0.050)], 8), "brass", tap)
    still.add(*tube([(0.036 * math.cos(a), 0.036 * math.sin(a), 0.050) for a in (2 * math.pi * i / 14 for i in range(14))], 0.0065, 6, True), "ribbon", tap)
    for a in (0, math.pi / 2):
        still.add(*tube([(-0.036 * math.cos(a), -0.036 * math.sin(a), 0.050), (0.036 * math.cos(a), 0.036 * math.sin(a), 0.050)], 0.0050, 5), "ribbon", tap)
    # The mug, larger than it need be: it is what one looks at.
    mug = Matrix.Translation((-0.115, -0.020, TOP))
    r, h = 0.062, 0.128
    still.add(*lathe([(r - 0.006, 0), (r, 0.004), (r, h - 0.006)], 20, True, False), "enamel-white", mug)
    still.add(*lathe([(r, h - 0.008), (r + 0.004, h - 0.004), (r + 0.003, h + 0.002), (r - 0.004, h + 0.002), (r - 0.005, h - 0.006)], 20, False, False), "enamel-navy", mug)
    places, faces = lathe([(r - 0.005, h - 0.005), (r - 0.006, 0.050)], 20, False, True)
    still.add(places, [f[::-1] for f in faces[:-1]] + [faces[-1]], "hollow", mug)
    handle = [(r - 0.004, 0, 0.104), (r + 0.030, 0, 0.108), (r + 0.050, 0, 0.088), (r + 0.050, 0, 0.052), (r + 0.030, 0, 0.030), (r - 0.004, 0, 0.026)]
    still.add(*tube(handle, 0.0080, 7), "enamel-navy", mug)
    # Round the handle, over the edge of the board, down before the ribs and round the pipe.
    hook = (-0.115 + r + 0.050, -0.020, TOP + 0.070)
    front = -DEEP / 2 - 0.038
    over = [(hook[0], hook[1] - 0.006, hook[2]), (hook[0] + 0.012, -0.060, TOP + 0.016), (hook[0] + 0.020, -0.108, TOP + 0.012), (hook[0] + 0.024, -0.128, TOP - 0.020)]
    chain(still, over + sagging((hook[0] + 0.026, front, TOP - 0.045), (PIPE - 0.022, front + 0.045, 0.505), 0.150), "steel")
    chain(still, [(PIPE + 0.031 * math.cos(a), 0.031 * math.sin(a), 0.500) for a in (2 * math.pi * i / 18 - 2.2 for i in range(17))], "steel")
    chain(still, [(hook[0] + 0.016 * math.cos(a), hook[1], hook[2] + 0.016 * math.sin(a)) for a in (2 * math.pi * i / 10 for i in range(10))], "steel", 0.028)
    lock = Matrix.Translation((PIPE - 0.004, front + 0.022, 0.415))
    still.add(*tube([(-0.020, 0, 0.030), (-0.020, 0, 0.062), (-0.012, 0, 0.078), (0, 0, 0.084), (0.012, 0, 0.078), (0.020, 0, 0.062), (0.020, 0, 0.030)], 0.0062, 7), "steel", lock)
    still.add(*block((0.074, 0.030, 0.068), (0, 0, 0), 0.008), "brass", lock)
    still.add(*lathe([(0.0095, 0), (0.0095, 0.003)], 10), "hollow", lock @ Matrix.Translation((0, -0.0145, 0.006)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
    still.add(*block((0.007, 0.004, 0.022), (0, -0.0155, -0.010)), "hollow", lock)
    objects = [still.built(48)]
    kit.opened(objects, far=0.06)
    kit.told("radiator", objects, "radiator")
