"""The serpent with eight heads: one of them that has come through its gate to a cask of its own, and drinks (`drinks`)
or has drunk (`sleeps`); and one of the eight tails, thrown over a rock, with room in it for a sword. (That it has eyes
as red as winter cherries, and cedars and cypresses on its back, is what the Kojiki tells.)"""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, curve, lathe, rings, swept, tube

ROUND = 16
GATE = 0.16  # How far behind the middle the gate stands.


def turned(x=0, y=0, z=0):
    return Matrix.Rotation(math.radians(z), 4, "Z") @ Matrix.Rotation(math.radians(y), 4, "Y") @ Matrix.Rotation(math.radians(x), 4, "X")


def scaly(part, line, radii, side, caps=(True, True)):
    """A length of its body: plates across its belly, bands across its back. Gives the frames along it."""

    def reach(i, a):
        # Each plate stands out a little over the next.
        return 1 + (0.045 if i % 2 else 0) * max(0, -math.sin(a) + 0.15)

    loops, frames = swept(line, radii, side, ROUND, reach)
    places, faces = rings(loops, *caps)
    long = (len(loops) - 1) * ROUND
    of = {}
    for k, face in enumerate(faces):
        row, i = divmod(k, ROUND)
        up = math.sin(2 * math.pi * (i + 0.5) / ROUND)
        band = (row // 2) % 4 == 0
        name = "snake" if k >= long else "belly" if up < -0.25 else "snake-deep" if band and up > 0.1 else "snake"
        of.setdefault(name, []).append(face)
    for name, own in of.items():
        part.add(places, own, name)
    return frames


def on_the_ground(part):
    """What comes up out of the ground is cut off by it."""
    for p in part.places:
        p.z = max(p.z, 0)


def scutes(part, frames, radii, every, first=1, size=1.0):
    """What stands up along its back."""
    for i in range(first, len(frames) - 1, every):
        at, way, side, back = frames[i]
        r, high = radii[i], 0.052 * size
        foot = at + back * (r - 0.012)
        corners = [foot - way * 0.040 * size, foot - side * 0.022 * size, foot + way * 0.040 * size, foot + side * 0.022 * size]
        tip = foot + back * high + way * 0.018 * size
        part.add([*corners, tip], [(1, 0, 4), (2, 1, 4), (3, 2, 4), (0, 3, 4)], "snake-deep")


def tree(part, at, high, to=Matrix()):
    """A small cedar, as they grow on whoever lies still for long enough."""
    to = Matrix.Translation(at) @ to
    part.add(*lathe([(0.012, -0.02), (0.009, high * 0.3)], 5, False, False), "walnut", to)
    for low, r in ((0.16, 0.30), (0.42, 0.23), (0.66, 0.15)):
        part.add(*lathe([(r * high, low * high), (r * high * 0.94, low * high + 0.004), (0.002, min(1, low + 0.42) * high)], 7), "leaf", to)


# From behind to the end of its snout: how far before, half as wide, how high above its mouth and how deep below.
SKULL = [
    (0.08, 0.125, 0.115, 0.115), (0.03, 0.150, 0.132, 0.120), (-0.03, 0.190, 0.148, 0.118), (-0.09, 0.226, 0.155, 0.114),
    (-0.15, 0.237, 0.156, 0.110), (-0.21, 0.226, 0.150, 0.105), (-0.27, 0.200, 0.136, 0.100), (-0.33, 0.175, 0.119, 0.095),
    (-0.39, 0.158, 0.106, 0.090), (-0.45, 0.147, 0.099, 0.083), (-0.51, 0.130, 0.090, 0.073), (-0.55, 0.100, 0.070, 0.056),
    (-0.572, 0.056, 0.040, 0.032),
]


def head(part, to, asleep):
    n = 20
    loops = []
    for y, wide, up, down in SKULL:
        loop = []
        for k in range(n):
            a = 2 * math.pi * k / n
            c, s = math.cos(a), math.sin(a)
            loop.append((wide * math.copysign(abs(c) ** 0.85, c), y, (up if s > 0 else down) * math.copysign(abs(s) ** 0.85, s)))
        loops.append(loop)
    places, faces = rings(loops)
    long = (len(loops) - 1) * n
    over = [f for k, f in enumerate(faces) if k >= long or k % n < n // 2]
    under = [f for k, f in enumerate(faces) if k < long and k % n >= n // 2]
    part.add(places, over, "snake", to)
    part.add(places, under, "belly", to)
    # Its mouth goes all the way round, and up at the ends: it likes what it has got.
    line = [(wide + 0.002, y, 0.0) for y, wide, _, _ in SKULL[3:-1]]
    line = [(line[0][0] - 0.004, line[0][1] + 0.035, 0.030), *line]
    front = [(0.040, -0.576, 0.0), (0, -0.580, 0.0), (-0.040, -0.576, 0.0)]
    part.add(*tube([*line, *front, *[(-x, y, z) for x, y, z in reversed(line)]], 0.0065, 5), "hollow", to)
    for s in (-1, 1):
        part.add(*ball(0.013, (s * 0.047, -0.553, 0.048), (1, 0.6, 0.8), 7, 5), "hollow", to)
        eye = to @ Matrix.Translation((s * 0.146, -0.236, 0.098))
        if asleep:
            part.add(*ball(0.060, (0, 0, 0), (1, 1, 0.92), 12, 8), "snake", eye)
            # Shut: a line that hangs down.
            lash = [(0.0625 * math.sin(a) * math.cos(b), -0.0625 * math.cos(a) * math.cos(b), 0.058 * math.sin(b)) for a, b in ((math.radians(s * 24 + d), math.radians(-30 + 26 * (d / 58) ** 2)) for d in range(-58, 59, 16))]
            part.add(*tube(lash, 0.0062, 5), "hollow", eye)
            part.add(*ball(0.045, (s * 0.196, -0.292, 0.026), (0.42, 1, 0.62), 9, 6), "blush", to)
        else:
            # (With its nose in the cask it looks up at those who watch.)
            part.add(*ball(0.074, (0, 0, 0.008), (1, 1, 1), 14, 9), "lantern", eye)
            part.add(*ball(0.026, (s * 0.012, -0.040, 0.064), (0.42, 1.55, 0.75), 8, 6), "hollow", eye)
            part.add(*ball(0.011, (s * 0.034, -0.016, 0.074), (1, 1, 0.8), 6, 4), "teeth", eye)
        brow = eye @ (Matrix.Translation((0, 0.004, 0.046)) @ turned(12, s * 4, 0) if asleep else Matrix.Translation((s * -0.006, 0.066, 0.050)) @ turned(28, 0, s * 22))
        part.add(*ball(0.074, (0, 0, 0), (1.02, 1.05, 0.30) if asleep else (1.22, 0.46, 0.42), 10, 5), "snake-deep", brow)
        horn = curve([(s * 0.085, -0.075, 0.135), (s * 0.110, -0.015, 0.195), (s * 0.150, 0.075, 0.235), (s * 0.155, 0.170, 0.225)], 3)
        part.add(*tube(horn, curve([0.030, 0.024, 0.016, 0.003], 3), 7), "bone", to)
    # Plates down the middle of its nose.
    for y, high, wide in ((-0.16, 0.156, 0.050), (-0.25, 0.141, 0.043), (-0.335, 0.118, 0.036), (-0.41, 0.103, 0.030)):
        part.add(*ball(wide, (0, y, high - 0.004), (1, 1.05, 0.26), 8, 4), "snake-deep", to)


def cask(part, to, full):
    r, high = 0.205, 0.440
    out = [(r * 0.90, 0), (r * 0.98, high * 0.25), (r, high * 0.5), (r * 0.98, high * 0.75), (r * 0.90, high), (r * 0.80, high), (r * 0.84, high * 0.6), (r * 0.80, 0.03)]
    places, faces = lathe(out, 18)
    # (Its bottom is seen from within.)
    part.add(places, faces, "pine", to)
    for z in (0.10, 0.18, 0.80, 0.90):
        ring = r * (0.90 + 0.10 * math.sin(math.pi * z)) + 0.004
        part.add(*tube([(ring * math.cos(2 * math.pi * i / 18), ring * math.sin(2 * math.pi * i / 18), high * z) for i in range(18)], 0.009, 4, True), "strap", to)
    if full:
        part.add(*lathe([(r * 0.82, high * 0.79), (r * 0.82, high * 0.80)], 18), "enamel-cream", to)
    else:
        part.add(*lathe([(r * 0.78, 0.034), (r * 0.76, 0.036)], 14), "hollow", to)


def gate(part):
    """One of eight in a fence, so that each head keeps to a cask of its own."""
    for s in (-1, 1):
        part.add(*tube([(s * 0.355, GATE, 0), (s * 0.350, GATE, 0.7), (s * 0.352, GATE, 1.390)], [0.040, 0.036, 0.033], 7), "walnut")
        part.add(*tube([(s * 0.350, GATE - 0.036, 1.295 + 0.016 * k) for k in range(3)], 0.030, 6), "strap")
        for k in range(6):
            x = s * (0.420 + 0.058 * k)
            part.add(*tube([(x, GATE + 0.004 * (k % 2), 0), (x + 0.004 * s, GATE, 0.60 + 0.035 * ((k * 7) % 4) / 3)], 0.0245, 6), "bamboo")
        for z in (0.17, 0.47):
            part.add(*tube([(s * 0.36, GATE - 0.034, z), (s * 0.748, GATE - 0.034, z + 0.01)], 0.014, 5), "bamboo")
    part.add(*tube(curve([(-0.50, GATE - 0.004, 1.325), (0, GATE - 0.004, 1.305), (0.50, GATE - 0.004, 1.325)], 3), 0.034, 7), "walnut")


def drunk(does):
    kit.fresh()
    still = Part("still")
    asleep = does == "sleeps"
    gate(still)
    # (Its body goes on behind the fence, where nobody sees it.)
    behind = [(0.56, 0.60, 0), (0.55, 0.61, 0.17), (0.38, 0.62, 0.26), (0.15, 0.62, 0.32)]
    if asleep:
        way = [*behind, (0.05, 0.50, 0.50), (0.04, 0.30, 0.55), (0.07, 0.10, 0.40), (0.06, -0.06, 0.20), (0.03, -0.17, 0.140)]
        to = Matrix.Translation((0.02, -0.150, 0.118)) @ turned(0, 0, 9)
    else:
        way = [*behind, (0.04, 0.60, 0.62), (0.05, 0.42, 0.96), (0.03, 0.17, 1.085), (0.01, -0.04, 1.030), (0, -0.155, 0.860)]
        to = Matrix.Translation((0, -0.145, 0.880)) @ turned(66, 0, 0)
    line = curve(way, 6)
    radii = [0.182 - 0.050 * i / (len(line) - 1) for i in range(len(line))]
    # From its head back, or its belly would not be where its chin is.
    frames = scaly(still, line[::-1], radii[::-1], (-1, 0, 0), (False, False))
    scutes(still, frames, radii[::-1], 4, 3)
    head(still, to, asleep)
    if asleep:
        cask(still, Matrix.Translation((-0.440, -0.120, 0.206)) @ turned(0, 0, -28) @ turned(90, 0, 0), False)
        # Its tongue hangs out, and it blows a bubble as it breathes.
        tongue = curve([(0.030, -0.545, -0.004), (0.036, -0.590, -0.030), (0.046, -0.612, -0.084), (0.056, -0.640, -0.106)], 3)
        still.add(*tube(tongue, 0.017, 6), "flesh", to)
        for s in (-1, 1):
            still.add(*tube([(0.056, -0.636, -0.106), (0.060 + s * 0.022, -0.668, -0.108), (0.064 + s * 0.042, -0.688, -0.109)], [0.015, 0.010, 0.003], 5), "flesh", to)
        still.add(*ball(0.058, (-0.092, -0.600, 0.082), (1, 1, 1.04), 14, 9), "glass", to)
        for i, high in ((26, 0.17), (31, 0.13)):
            at, _, _, back = frames[len(frames) - i]
            tree(still, at + back * (radii[i] - 0.004), high)
    else:
        cask(still, Matrix.Translation((0, -0.405, 0)), True)
        for i, high in ((27, 0.17), (32, 0.12)):
            at, _, _, back = frames[len(frames) - i]
            tree(still, at + back * (radii[i] - 0.004), high, turned(-30, 0, 0))
    on_the_ground(still)
    objects = [still.built(38)]
    kit.opened(objects, far=0.16)
    kit.told(f"serpent-{does}", objects, f"serpent-{does}")


# --- the tail ---

HALF = 0.47  # So far to each side the part goes that can be opened.
MIDDLE, RIM = 0.600, 0.630


def thick(x):
    return 0.190 - 0.030 * (x + HALF) / (2 * HALF)


def across(x, over):
    """The part that opens, cut across: below the rim, or above it; its hollow is a box. Places and what each side is of."""
    r = thick(x)
    lean = math.asin((RIM - MIDDLE) / r)
    n = 11
    first, last = (lean, math.pi - lean) if over else (math.pi - lean, 2 * math.pi + lean)
    outer = [(r * math.cos(first + (last - first) * i / n), MIDDLE + r * math.sin(first + (last - first) * i / n)) for i in range(n + 1)]
    w, z = 0.098, 0.700 if over else 0.545
    s = 1 if over else -1
    inner = [(-s * w, RIM), (-s * w * 0.96, z), (s * w * 0.96, z), (s * w, RIM)]
    return outer + inner, n


def section(part, over):
    many = 14
    xs = [-HALF + 2 * HALF * i / many for i in range(many + 1)]
    loops = []
    for x in xs:
        loop, n = across(x, over)
        loops.append([(x, y, z) for y, z in loop])
    places, faces = rings(loops)
    count = len(loops[0])
    of = {}
    for k, face in enumerate(faces):
        row, i = divmod(k, count)
        if k >= many * count or i >= n:
            name = "flesh"
        elif over:
            name = "snake-deep" if (row // 2) % 3 == 0 and 1 <= i < n - 1 else "snake"
        else:
            name = "belly" if 2 <= i < n - 2 else "snake"
        of.setdefault(name, []).append(face)
    for name, own in of.items():
        part.add(places, own, name)


def rock(part):
    rows = [(0.0, 1.0), (0.10, 1.05), (0.24, 0.98), (0.36, 0.80), (0.46, 0.52)]
    loops = []
    for z, r in rows:
        loop = []
        for k in range(14):
            a = 2 * math.pi * k / 14
            rough = 1 + 0.055 * math.sin(3 * a + 9 * z) + 0.045 * math.sin(5 * a + 1.3)
            loop.append((0.02 + 0.50 * r * rough * math.cos(a), 0.215 * r * rough * math.sin(a), z))
        loops.append(loop)
    part.add(*rings(loops), "stone")
    for x, y, z, r in ((-0.30, -0.150, 0.250, 0.085), (0.26, -0.165, 0.150, 0.070), (0.06, -0.185, 0.290, 0.060)):
        part.add(*ball(r, (x, y, z), (1.25, 0.55, 0.40), 8, 5), "leaf")


def tail():
    kit.fresh()
    still, lid = Part("still"), Part("lid")
    rock(still)
    section(still, False)
    section(lid, True)
    # It comes up from behind on one side of the rock, and hangs down on the other.
    line = curve([(-HALF, 0, MIDDLE), (-0.60, 0.004, 0.575), (-0.70, 0.010, 0.450), (-0.735, 0.014, 0.220), (-0.735, 0.014, 0)], 4)
    radii = [thick(-HALF) + 0.012 * i / (len(line) - 1) for i in range(len(line))]
    frames = scaly(still, line, radii, (0, -1, 0), (True, True))
    scutes(still, frames, radii, 4, 3)
    line = curve([(HALF, 0, MIDDLE), (0.58, -0.002, 0.575), (0.68, -0.008, 0.480), (0.735, -0.016, 0.330), (0.760, -0.024, 0.190), (0.830, -0.030, 0.110), (0.905, -0.034, 0.150)], 4)
    radii = [thick(HALF) * (1 - 0.94 * (i / (len(line) - 1)) ** 1.15) for i in range(len(line))]
    frames = scaly(still, line, radii, (0, 1, 0), (True, True))
    scutes(still, frames, radii, 4, 3, 0.8)
    for i in range(6):
        x = -0.39 + 0.156 * i
        foot, high = MIDDLE + thick(x) - 0.010, 0.050
        lid.add([(x - 0.038, 0, foot), (x, -0.021, foot), (x + 0.038, 0, foot), (x, 0.021, foot), (x + 0.016, 0, foot + high)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], "snake-deep")
    tree(still, Vector((-0.625, 0.01, 0.735)), 0.19, turned(0, -16, 0))
    tree(still, Vector((-0.735, -0.02, 0.640)), 0.14, turned(0, -34, 0))
    on_the_ground(still)
    objects = [still.built(38), lid.built(38)]
    kit.opened(objects, far=0.12)
    kit.told("tail", objects, "tail")
