"""The large screen on which those who built a small rocket see it fly, for a control room. What it shows stands out of
it, so that it is to be read from afar, and its parts go by the second (src/props/modelled/launches.ts): over its island by
day (`day`), and where the sky is black (`space`)."""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, block, curve, lathe, tube

WIDE, HIGH, LOW = 3.10, 1.95, 0.30  # Of what is seen in its frame, and how high that begins.
BACK = 0.10
MID = Vector((0, 0, LOW + HIGH / 2))
LEAN = 42  # Degrees that it leans to the right, where the sky is black.


def wave(k):
    return math.sin(k * 78.233 + 4.1) * 0.5 + 0.5


def at(x, z, out=0.0):
    """A place on it, from its middle; `out`: before it."""
    return MID + Vector((x, BACK - 0.03 - out, z))


def sheet(part, corners, of, out=0.0):
    part.add([at(x, z, out) for x, z in corners], [tuple(range(len(corners)))], of)


def turned(x, z, out, lean, size=1.0):
    """Where something stands on it that leans so far to the right, in degrees."""
    return Matrix.Translation(at(x, z, out)) @ Matrix.Rotation(math.radians(lean), 4, "Y") @ Matrix.Scale(size, 4)


# Its two stages, from their foot up, as rows of (radius, height); a metre is a metre on the screen.
def first(part, to):
    part.add(*lathe([(0.082, 0), (0.082, 0.80)], 14, True, True), "enamel-white", to)
    part.add(*lathe([(0.083, 0.80), (0.083, 0.93)], 14, True, True), "ink", to)
    part.add(*lathe([(0.030, -0.09), (0.046, -0.09), (0.026, 0.0)], 10), "iron", to)
    for z in (0.17, 0.52):
        part.add(*lathe([(0.0835, z), (0.0835, z + 0.018)], 14, False, False), "enamel-shade", to)


def second(part, to, engine=False):
    part.add(*lathe([(0.082, 0.95), (0.082, 1.15), (0.080, 1.24), (0.062, 1.35), (0.034, 1.44), (0.006, 1.48)], 14, True, True), "enamel-white", to)
    part.add(*lathe([(0.0835, 1.145), (0.0835, 1.165)], 14, False, False), "enamel-shade", to)
    if engine:
        part.add(*lathe([(0.050, 0.84), (0.030, 0.90), (0.022, 0.96)], 10), "iron", to)


def flame(part, to, z, long, r):
    part.add(*lathe([(0.004, z - long), (r * 0.72, z - long * 0.58), (r, z - long * 0.22), (r * 0.45, z)], 10), "amber", to)
    part.add(*lathe([(0.004, z - long * 0.62), (r * 0.42, z - long * 0.34), (r * 0.52, z - long * 0.12), (r * 0.25, z + 0.004)], 8), "lamp-pale", to @ Matrix.Translation((0, -r * 0.62, 0)))


def puffs(part, many, of):
    for i, (x, z, r) in enumerate(many):
        part.add(*ball(r, at(x, z, 0.06 + 0.05 * wave(i)), (1, 0.42, 0.92), 9, 5), of)


def daylight(part):
    """The sky, the sea, and an island as small as a park with palms on it, far down."""
    x, z = WIDE / 2, HIGH / 2
    sheet(part, [(-x, -z), (x, -z), (x, z), (-x, z)], "sky")
    sheet(part, [(-x, -z), (x, -z), (x, -0.60), (-x, -0.60)], "sea", 0.008)
    for i, (a, b, long) in enumerate(((-1.25, -0.70, 0.30), (1.05, -0.68, 0.24), (0.96, -0.88, 0.36), (-1.10, -0.90, 0.26))):
        part.add(*tube([at(a, b, 0.012), at(a + long, b, 0.012)], 0.009, 5), "enamel-white")
    part.add(*ball(1, at(-0.35, -0.79, 0.0), (0.62, 0.09, 0.085), 18, 6), "sand")
    for x, high, lean in ((-0.78, 0.20, -0.05), (-0.68, 0.15, 0.04), (0.02, 0.18, 0.05)):
        foot = at(x, -0.74, 0.05)
        top = foot + Vector((lean, 0, high))
        part.add(*tube([foot, top], 0.009, 5), "strap")
        for i in range(5):
            a = math.pi * (-0.12 + 1.24 * i / 4)
            way = Vector((math.cos(a), -0.10, math.sin(a) * 0.62))
            part.add(*tube([top, top + way * 0.055 + Vector((0, 0, 0.015)), top + way * 0.105 - Vector((0, 0, 0.028))], [0.006, 0.013, 0.002], 4), "leaf")
    for s in (-1, 1):
        part.add(*tube([at(-0.42 + s * 0.018, -0.76, 0.06), at(-0.42 + s * 0.018, -0.36, 0.06)], 0.006, 4), "enamel-rust")
    for x, z, r in ((-1.16, 0.52, 0.11), (-1.00, 0.55, 0.15), (-0.84, 0.51, 0.09), (1.06, 0.16, 0.09), (1.20, 0.19, 0.12)):
        part.add(*ball(r, at(x, z), (1.25, 0.18, 0.62), 10, 5), "enamel-white")


def space(part, low=-0.62):
    """The dark, and the round edge of the Earth under it."""
    x, z = WIDE / 2, HIGH / 2
    sheet(part, [(-x, -z), (x, -z), (x, z), (-x, z)], "ink")
    for i in range(26):
        a, b = (wave(i * 3) - 0.5) * 2.9, (wave(i * 5 + 2) - 0.32) * 1.35
        part.add(*block((0.018, 0.010, 0.018), at(a, b, 0.008)), "enamel-white")
    for of, more, out in (("air", 0.055, 0.010), ("sea", 0.0, 0.022)):
        edge = []
        for i in range(19):
            a = -x + 2 * x * i / 18
            edge.append((a, max(-z, low + more - (a / 2.05) ** 2 * 0.42)))
        sheet(part, [(-x, -z), (x, -z), *reversed(edge)], of, out)
    for i, (a, b, long) in enumerate(((-0.95, -0.86, 0.42), (-0.20, -0.78, 0.50), (0.55, -0.87, 0.46))):
        part.add(*tube([at(a, b, 0.028), at(a + long * 0.5, b + 0.022, 0.030), at(a + long, b, 0.028)], [0.010, 0.026, 0.010], 6), "enamel-white")


def frame(part):
    x, z, thick = WIDE / 2, HIGH / 2, 0.085
    for s in (-1, 1):
        part.add(*block((thick, 0.20, HIGH + 2 * thick), MID + Vector((s * (x + thick / 2), 0.02, 0)), 0.014), "iron")
        part.add(*block((2 * x, 0.20, thick), MID + Vector((0, 0.02, s * (z + thick / 2))), 0.014), "iron")
        # What it stands on.
        part.add(*block((0.10, 0.08, LOW), (s * 1.10, 0.05, LOW / 2), 0.010), "iron")
        part.add(*block((0.16, 0.74, 0.050), (s * 1.10, 0.04, 0.025), 0.012), "iron")
    part.add(*block((2 * x + 0.05, 0.05, HIGH + 0.05), MID + Vector((0, BACK + 0.03, 0))), "iron")
    part.add(*block((0.05, 0.012, 0.022), MID + Vector((x - 0.12, -0.085, -z - thick / 2))), "amber")


def day():
    """It goes up from its island, its engine stops, and it comes down beside that."""
    still, whole, fire, trail, burst = (Part(it) for it in ("still", "whole", "flame", "trail", "burst"))
    frame(still)
    daylight(still)
    to = turned(-0.30, 0.10, 0.17, 6, 0.56)
    first(whole, to)
    second(whole, to)
    flame(fire, to, -0.08, 0.60, 0.085)
    puffs(trail, [(-0.42 + 0.018 * math.sin(i * 2.1) + 0.0016 * i * i, -0.70 + i * 0.075, 0.052 + 0.02 * wave(i)) for i in range(8)], "enamel-white")
    puffs(burst, [(0.62 + dx, -0.66 + dz, r) for dx, dz, r in ((0, 0.02, 0.15), (-0.16, -0.03, 0.10), (0.17, -0.02, 0.11), (0.04, 0.17, 0.12), (-0.07, 0.30, 0.08))], "enamel-grey")
    return [still, whole, fire, trail, burst]


def dark():
    """Its two stages, each with its flame; where they strike each other; and no picture at all."""
    still, low, low_fire, up, up_fire, hit, off = (Part(it) for it in ("still", "low", "lowflame", "up", "upflame", "hit", "off"))
    frame(still)
    space(still)
    to = turned(-0.62, -0.42, 0.17, LEAN, 0.80)
    first(low, to)
    flame(low_fire, to, -0.08, 0.46, 0.075)
    second(up, to, True)
    flame(up_fire, to, 0.85, 0.30, 0.060)
    struck = to @ Matrix.Translation((0.02, -0.13, 0.90))
    star = []
    for i in range(18):
        a, r = 2 * math.pi * i / 18, 0.30 if i % 2 == 0 else 0.135
        star.append((r * math.cos(a), 0, r * math.sin(a)))
    fan = [(0, i + 1, (i + 1) % 18 + 1) for i in range(18)]
    hit.add([(0, -0.030, 0), *star], fan, "amber", struck)
    hit.add([(0, -0.050, 0), *[(p[0] * 0.55, -0.034, p[2] * 0.55) for p in star]], fan, "lamp-pale", struck)
    x, z = WIDE / 2, HIGH / 2
    # (Before the clouds over the Earth, too.)
    sheet(off, [(-x, -z), (x, -z), (x, z), (-x, z)], "hollow", 0.062)
    return [still, low, low_fire, up, up_fire, hit, off]


def built(what):
    kit.fresh()
    kit.STUFFS.update({"sky": ((0.60, 0.71, 0.77), 0.0), "sea": ((0.31, 0.46, 0.55), 0.0), "sand": ((0.84, 0.77, 0.61), 0.0), "air": ((0.62, 0.77, 0.84), 0.0)})
    parts = {"day": day, "space": dark}[what]()
    objects = [it.built(40) for it in parts]
    kit.opened(objects, far=0.16, least=0.72)
    kit.told(f"launchscreen-{what}", objects, f"launchscreen-{what}")
