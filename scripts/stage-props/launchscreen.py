"""The large screen on which those who built a small rocket see it fly, for a control room: the rocket on its island
(`stands`), what became of it (`burns`, `rolls`, `bumps`), and how it goes when all goes well (`rises`, `coasts`,
`parts`, `orbits`). What it shows stands out of it, so that it is to be read from afar."""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, block, curve, lathe, tube

WIDE, HIGH, LOW = 3.10, 1.95, 0.30  # Of what is seen in its frame, and how high that begins.
BACK = 0.10
MID = Vector((0, 0, LOW + HIGH / 2))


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
    part.add(*lathe([(0.083, 0.80), (0.083, 0.93)], 14, False, True), "ink", to)
    part.add(*lathe([(0.030, -0.09), (0.046, -0.09), (0.026, 0.0)], 10), "iron", to)
    for z in (0.17, 0.52):
        part.add(*lathe([(0.0835, z), (0.0835, z + 0.018)], 14, False, False), "enamel-shade", to)


def second(part, to, engine=False):
    part.add(*lathe([(0.082, 0.95), (0.082, 1.15), (0.080, 1.24), (0.062, 1.35), (0.034, 1.44), (0.006, 1.48)], 14, True, True), "enamel-white", to)
    part.add(*lathe([(0.0835, 1.145), (0.0835, 1.165)], 14, False, False), "enamel-shade", to)
    if engine:
        part.add(*lathe([(0.050, 0.82), (0.030, 0.90), (0.022, 0.96)], 10), "iron", to)


def flame(part, to, z, long, r):
    part.add(*lathe([(0.004, z - long), (r * 0.72, z - long * 0.58), (r, z - long * 0.22), (r * 0.45, z)], 10), "amber", to)
    part.add(*lathe([(0.004, z - long * 0.62), (r * 0.42, z - long * 0.34), (r * 0.52, z - long * 0.12), (r * 0.25, z + 0.004)], 8), "lamp-pale", to @ Matrix.Translation((0, -r * 0.62, 0)))


def puffs(part, many, of):
    for i, (x, z, r) in enumerate(many):
        part.add(*ball(r, at(x, z, 0.06 + 0.05 * wave(i)), (1, 0.42, 0.92), 9, 5), of)


def daylight(part):
    """The sky, the sea, and an island as small as a park with palms on it."""
    x, z = WIDE / 2, HIGH / 2
    sheet(part, [(-x, -z), (x, -z), (x, z), (-x, z)], "sky")
    sheet(part, [(-x, -z), (x, -z), (x, -0.52), (-x, -0.52)], "sea", 0.008)
    for i, (a, b, long) in enumerate(((-1.25, -0.63, 0.30), (1.05, -0.60, 0.24), (0.86, -0.86, 0.36), (-1.10, -0.88, 0.26))):
        part.add(*tube([at(a, b, 0.012), at(a + long, b, 0.012)], 0.009, 5), "enamel-white")
    part.add(*ball(1, at(0, -0.76, 0.0), (0.98, 0.10, 0.150), 18, 6), "sand")
    for x, high, lean in ((-0.66, 0.44, -0.10), (-0.50, 0.34, 0.07), (0.62, 0.38, 0.10)):
        foot = at(x, -0.66, 0.06)
        top = foot + Vector((lean, 0, high))
        part.add(*tube(curve([foot, foot + Vector((lean * 0.3, 0, high * 0.55)), top], 3), 0.016, 6), "strap")
        for i in range(7):
            a = math.pi * (-0.12 + 1.24 * i / 6)
            way = Vector((math.cos(a), -0.10, math.sin(a) * 0.62))
            part.add(*tube([top, top + way * 0.11 + Vector((0, 0, 0.03)), top + way * 0.215 - Vector((0, 0, 0.055))], [0.012, 0.024, 0.003], 5), "leaf")
    for x, z, r in ((-1.06, 0.60, 0.13), (-0.88, 0.63, 0.17), (-0.70, 0.59, 0.11), (1.00, 0.36, 0.11), (1.16, 0.39, 0.14)):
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


def built(what):
    kit.fresh()
    kit.STUFFS.update({"sky": ((0.60, 0.71, 0.77), 0.0), "sea": ((0.31, 0.46, 0.55), 0.0), "sand": ((0.84, 0.77, 0.61), 0.0), "air": ((0.62, 0.77, 0.84), 0.0)})
    still = Part("still")
    frame(still)
    if what in ("stands", "burns", "rises"):
        daylight(still)
        for s in (-1, 1):
            still.add(*tube([at(0.15 + s * 0.045, -0.66, 0.07), at(0.15 + s * 0.045, 0.56 if what != "stands" else 0.62, 0.07)], 0.012, 5), "enamel-rust")
        for i in range(8):
            still.add(*tube([at(0.105, -0.60 + i * 0.15, 0.07), at(0.195, -0.52 + i * 0.15, 0.07)], 0.008, 4), "enamel-rust")
    if what == "stands":
        to = turned(-0.04, -0.60, 0.13, 0, 0.92)
        first(still, to)
        second(still, to)
        puffs(still, [(-0.16, -0.60, 0.050), (-0.24, -0.63, 0.036), (-0.12, 0.06, 0.036), (-0.19, 0.03, 0.026)], "enamel-white")
    elif what == "rises":
        to = turned(-0.05, 0.02, 0.13, 3, 0.62)
        first(still, to)
        second(still, to)
        flame(still, to, -0.08, 0.62, 0.085)
        puffs(still, [(-0.10 + 0.05 * math.sin(i * 2.1), -0.43 - i * 0.055, 0.055 + i * 0.016) for i in range(5)] + [(-0.34, -0.66, 0.13), (-0.54, -0.70, 0.10), (0.12, -0.66, 0.14), (0.34, -0.69, 0.11), (-0.10, -0.68, 0.16), (-0.72, -0.73, 0.06), (0.50, -0.73, 0.06)], "enamel-white")
    elif what == "burns":
        # Its engine burns where it should not, and it comes down again beside its island.
        to = turned(0.52, 0.34, 0.14, 160, 0.74)
        first(still, to)
        second(still, to)
        flame(still, to @ Matrix.Rotation(math.radians(-12), 4, "Y"), 0.04, 0.40, 0.115)
        for x, z, lean, long in ((-0.09, 0.10, -26, 0.30), (0.10, 0.12, 24, 0.26)):
            flame(still, to @ Matrix.Translation((x, -0.03, z)) @ Matrix.Rotation(math.radians(180 + lean), 4, "Y"), 0, long, 0.060)
        # The way that it went: up from its stand, and over.
        puffs(still, [(-0.06, -0.50, 0.07), (-0.08, -0.34, 0.08), (-0.09, -0.17, 0.09), (-0.08, 0.00, 0.10), (-0.05, 0.18, 0.11), (0.02, 0.35, 0.12), (0.12, 0.49, 0.12), (0.25, 0.58, 0.12), (0.38, 0.60, 0.11)], "enamel-grey")
    elif what == "rolls":
        # The upper one, far up, swings round and round like a spoon in a cup.
        space(still)
        for a, r in ((0.0, 0.42), (1.6, 0.36)):
            ring = [at(0.10 + 0.62 * r * 1.6 * math.cos(a + t), 0.24 + 0.34 * r * 1.6 * math.sin(a + t), 0.05) for t in (0.1 * k for k in range(0, 27, 2))]
            still.add(*tube(ring, [0.004 + 0.015 * k / (len(ring) - 1) for k in range(len(ring))], 6), "air")
        to = turned(-0.30, -0.35, 0.16, 48, 1.10) @ Matrix.Translation((0, 0, -0.62))
        second(still, to, True)
        flame(still, to @ Matrix.Translation((0, 0, 0.82)) @ Matrix.Rotation(math.radians(-24), 4, "Y"), 0, 0.30, 0.060)
        puffs(still, [(-0.62, -0.30, 0.055), (-0.74, -0.20, 0.070), (-0.80, -0.04, 0.055), (-0.74, 0.10, 0.045)], "enamel-grey")
    elif what == "coasts":
        # Its lower engine has stopped, and nothing has let go yet.
        space(still)
        to = turned(-0.50, -0.42, 0.16, 42, 0.92)
        first(still, to)
        second(still, to)
        puffs(still, [(-0.66, -0.58, 0.050), (-0.78, -0.62, 0.038), (-0.88, -0.70, 0.028)], "enamel-grey")
    elif what in ("bumps", "parts"):
        space(still)
        lean, gap = 42, -0.075 if what == "bumps" else 0.52
        to = turned(-0.62, -0.36, 0.16, lean, 0.80)
        first(still, to)
        up = to @ Matrix.Translation((0, 0, gap))
        if what == "bumps":
            up = up @ Matrix.Translation((0.05, 0, 0.95)) @ Matrix.Rotation(math.radians(11), 4, "Y") @ Matrix.Translation((0, 0, -0.95))
        second(still, up, True)
        if what == "bumps":
            hit = to @ Matrix.Translation((0.02, -0.10, 0.90))
            star = []
            for i in range(18):
                a, r = 2 * math.pi * i / 18, 0.30 if i % 2 == 0 else 0.135
                star.append((r * math.cos(a), 0, r * math.sin(a)))
            still.add([(0, -0.045, 0), *star], [(0, i + 1, (i + 1) % 18 + 1) for i in range(18)], "amber", hit)
            small = [(p[0] * 0.55, -0.050, p[2] * 0.55) for p in star]
            still.add([(0, -0.075, 0), *small], [(0, i + 1, (i + 1) % 18 + 1) for i in range(18)], "lamp-pale", hit)
        else:
            flame(still, up, 0.83, 0.26, 0.062)
            for i in range(3):
                still.add(*block((0.020, 0.020, 0.060), to @ Vector((0.16, 0, 1.02 + i * 0.13))), "air", None)
    elif what == "orbits":
        space(still, -0.44)
        road = [at(-1.45 + 2.9 * i / 20, 0.30 - ((-1.45 + 2.9 * i / 20) / 2.05) ** 2 * 0.62, 0.045) for i in range(21)]
        still.add(*tube(road[:14], [0.004 + 0.010 * k / 13 for k in range(14)], 6), "lamp-pale")
        to = turned(0.36, 0.285, 0.15, 98, 0.86) @ Matrix.Translation((0, 0, -1.02))
        second(still, to, True)
        flame(still, to, 0.83, 0.20, 0.050)
        still.add(*ball(0.17, at(-1.08, 0.60, 0.02), (1, 0.30, 1), 14, 8), "lamp-pale")
    objects = [still.built(40)]
    kit.opened(objects, far=0.16, least=0.72)
    kit.told(f"launchscreen-{what}", objects, f"launchscreen-{what}")
