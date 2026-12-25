"""The serpent with eight heads: one of them that has come through its gate to a cask of its own, and drinks (`drinks`),
has drunk (`sleeps`) or has lost its head over it (`slain`); one that sleeps across the way, whose head comes off; and one
of the eight tails, whose tip comes off a sword. (That it has eyes as red as winter cherries, and cedars and cypresses on
its back, is what the Kojiki tells.)"""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, curve, lathe, rings, swept, tube

ROUND = 16
GATE = 0.16  # How far behind the middle the gate stands.


def turned(x=0, y=0, z=0):
    return Matrix.Rotation(math.radians(z), 4, "Z") @ Matrix.Rotation(math.radians(y), 4, "Y") @ Matrix.Rotation(math.radians(x), 4, "X")


def scaly(part, line, radii, side, caps=(True, True), slant=0, aside=0):
    """A length of its body: plates across its belly, bands across its back. Gives the frames along it. `slant` and
    `aside`: how its beginning is cut (`cut`)."""

    def reach(i, a):
        # Each plate stands out a little over the next.
        return 1 + (0.045 if i % 2 else 0) * max(0, -math.sin(a) + 0.15)

    loops, frames = swept(line, radii, side, ROUND, reach)
    at, way, over, back = frames[0]
    # Nothing of it is before where it is cut.
    ends = [[slant * (p - at).dot(back) + aside * (p - at).dot(over) - (p - at).dot(way) for p in loop] for loop in loops[:8]]
    for i, loop in enumerate(ends):
        loops[i] = [p + way * (far if i == 0 else max(0, far + 0.002 * i)) for p, far in zip(loops[i], loop)]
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


def cut(part, frame, r, slant, bone, aside=0):
    """Where it has been cut through at the beginning of a line, as clean as a ham. `frame`: of that end; `slant`: how far
    its back is ahead of its middle there, as a part of how high that is over it; `aside`: the same of its side."""
    at, way, side, back = frame

    def disc(far, off):
        turns = [-2 * math.pi * i / ROUND for i in range(ROUND)]
        return [at - way * off + r * far * (math.cos(a) * (side + way * aside) + math.sin(a) * (back + way * slant)) for a in turns]

    rows = [(1.02, -0.004), (0.84, 0.006)]
    part.add(*rings([disc(*row) for row in rows], False, not bone), "flesh")
    if bone:
        part.add(*rings([disc(*rows[-1]), disc(0.36, 0.007)], False, False), "flesh")
        part.add(*rings([disc(0.36, 0.006), disc(0.30, 0.016)], False, True), "bone")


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


def crossed(part, eye):
    """An eye of somebody who has lost: two strokes, one across the other."""
    for t in (-1, 1):
        # (They lie on the ball of the eye.)
        stroke = [(0.062 * math.sin(a), -0.062 * math.cos(a) * math.cos(t * a), 0.062 * math.cos(a) * math.sin(t * a) + 0.012) for a in (math.radians(d) for d in (-42, -21, 0, 21, 42))]
        part.add(*tube(stroke, 0.0085, 5), "hollow", eye)


def head(part, to, asleep, slain=False):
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
            if slain:
                crossed(part, eye @ turned(0, 0, s * 24))
            # Shut: a line that hangs down.
            lash = [(0.0625 * math.sin(a) * math.cos(b), -0.0625 * math.cos(a) * math.cos(b), 0.058 * math.sin(b)) for a, b in ((math.radians(s * 24 + d), math.radians(-30 + 26 * (d / 58) ** 2)) for d in range(-58, 59, 16))]
            if not slain:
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


def tongue(part, to):
    """It hangs out."""
    line = curve([(0.030, -0.545, -0.004), (0.036, -0.590, -0.030), (0.046, -0.612, -0.084), (0.056, -0.640, -0.106)], 3)
    part.add(*tube(line, 0.017, 6), "flesh", to)
    for s in (-1, 1):
        part.add(*tube([(0.056, -0.636, -0.106), (0.060 + s * 0.022, -0.668, -0.108), (0.064 + s * 0.042, -0.688, -0.109)], [0.015, 0.010, 0.003], 5), "flesh", to)


def bubble(part, to):
    """It blows one as it breathes."""
    part.add(*ball(0.058, (-0.092, -0.600, 0.082), (1, 1, 1.04), 14, 9), "glass", to)


# How far the back of a neck is ahead of its middle where it has been cut through.
SLANT = 0.32
ASIDE = -0.6


def drunk(does):
    kit.fresh()
    still = Part("still")
    slain, asleep = does == "slain", does != "drinks"
    gate(still)
    # (Its body goes on behind the fence, where nobody sees it.)
    behind = [(0.56, 0.60, 0), (0.55, 0.61, 0.17), (0.38, 0.62, 0.26), (0.15, 0.62, 0.32)]
    if asleep:
        way = [*behind, (0.05, 0.50, 0.50), (0.04, 0.30, 0.55), (0.07, 0.10, 0.40), (0.06, -0.06, 0.20), (0.03, -0.17, 0.140)]
        to = Matrix.Translation((0.02, -0.150, 0.118)) @ turned(0, 0, 9)
    else:
        way = [*behind, (0.04, 0.60, 0.62), (0.05, 0.42, 0.96), (0.03, 0.17, 1.085), (0.01, -0.04, 1.030), (0, -0.155, 0.860)]
        to = Matrix.Translation((0, -0.145, 0.880)) @ turned(66, 0, 0)
    if slain:
        # Its neck ends sooner, and its head lies before it, the crown to those who watch.
        way = [*behind, (0.05, 0.50, 0.50), (0.04, 0.30, 0.55), (0.07, 0.14, 0.43), (0.08, 0.06, 0.29)]
        to = Matrix.Translation((-0.115, -0.480, 0.200)) @ turned(0, 0, 74) @ turned(0, -58, 0)
    line = curve(way, 6)
    radii = [0.182 - 0.050 * i / (len(line) - 1) for i in range(len(line))]
    # From its head back, or its belly would not be where its chin is.
    frames = scaly(still, line[::-1], radii[::-1], (-1, 0, 0), (False, False), SLANT if slain else 0)
    scutes(still, frames, radii[::-1], 4, 3)
    head(still, to, asleep, slain)
    if slain:
        cut(still, frames[0], radii[-1], SLANT, True)
        neck_end(still, to)
    if asleep:
        cask(still, Matrix.Translation((-0.440, -0.120, 0.206)) @ turned(0, 0, -28) @ turned(90, 0, 0), False)
        tongue(still, to)
        if not slain:
            bubble(still, to)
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


def neck_end(part, to):
    """What is left of the neck on a head that has come off it."""
    line = [to @ Vector((0, y, 0)) for y in (0.150, 0.090, 0.030)]
    side = (to.to_3x3() @ Vector((-1, 0, 0))).normalized()
    radii = [0.124, 0.122, 0.118]
    frames = scaly(part, line, radii, side, (False, False), -SLANT)
    cut(part, frames[0], radii[0], -SLANT, True)


# --- what comes off: `lid` is that, and it has come off at x = 0 ---


def neck():
    """One that sleeps across the way of whoever comes along behind it, its cask beside it."""
    kit.fresh()
    still, off = Part("still"), Part("lid")
    # It comes up out of the ground on the right, and lies down.
    line = curve([(0, 0, 0.146), (0.130, 0.006, 0.156), (0.270, 0.020, 0.215), (0.430, 0.050, 0.292), (0.580, 0.090, 0.232), (0.660, 0.120, 0.060), (0.680, 0.130, -0.120)], 4)
    radii = [0.134 + 0.030 * i / (len(line) - 1) for i in range(len(line))]
    frames = scaly(still, line, radii, (0, 1, 0), (False, True), SLANT)
    scutes(still, frames, radii, 4, 3)
    cut(still, frames[0], radii[0], SLANT, True)
    for i, high in ((9, 0.17), (13, 0.13)):
        at, _, _, back = frames[i]
        tree(still, at + back * (radii[i] - 0.004), high, turned(0, 10 * (i - 9), 0))
    cask(still, Matrix.Translation((0.560, -0.300, 0.206)) @ turned(0, 0, 40) @ turned(90, 0, 0), False)
    to = Matrix.Translation((-0.215, -0.016, 0.122)) @ turned(0, 0, -68)
    line = curve([(0, 0, 0.146), (-0.070, -0.002, 0.142), (-0.150, -0.008, 0.132), (-0.210, -0.016, 0.124)], 3)
    radii = [0.134 - 0.016 * i / (len(line) - 1) for i in range(len(line))]
    frames = scaly(off, line, radii, (0, -1, 0), (False, False), -SLANT)
    cut(off, frames[0], radii[0], -SLANT, True)
    head(off, to, True)
    tongue(off, to)
    bubble(off, to)
    for part in (still, off):
        on_the_ground(part)
    objects = [still.built(38), off.built(38)]
    kit.opened(objects, far=0.14)
    kit.told("neck", objects, "neck")


def tail():
    """It comes up out of the ground on the left of whoever strikes it, and its tip is up again on their right."""
    kit.fresh()
    still, off = Part("still"), Part("lid")
    line = curve([(0, 0, 0.182), (0.130, 0.004, 0.192), (0.290, 0.020, 0.262), (0.460, 0.050, 0.352), (0.630, 0.090, 0.272), (0.720, 0.120, 0.080), (0.740, 0.130, -0.140)], 4)
    radii = [0.170 + 0.026 * i / (len(line) - 1) for i in range(len(line))]
    # (What is left of it shows those who watch where it is cut, and what sticks out there.)
    frames = scaly(still, line, radii, (0, 1, 0), (False, True), SLANT, ASIDE)
    scutes(still, frames, radii, 4, 3)
    cut(still, frames[0], radii[0], SLANT, False, ASIDE)
    for i, high in ((9, 0.19), (13, 0.14)):
        at, _, _, back = frames[i]
        tree(still, at + back * (radii[i] - 0.004), high, turned(0, 10 * (i - 9), 0))
    line = curve([(0, 0, 0.182), (-0.200, -0.004, 0.170), (-0.420, -0.012, 0.148), (-0.600, -0.026, 0.112), (-0.740, -0.040, 0.082), (-0.850, -0.046, 0.130), (-0.880, -0.046, 0.235), (-0.830, -0.046, 0.320)], 4)
    radii = [max(0.004, 0.170 * (1 - 0.985 * (i / (len(line) - 1)) ** 1.55)) for i in range(len(line))]
    frames = scaly(off, line, radii, (0, -1, 0), (False, True), -SLANT, ASIDE)
    scutes(off, frames, radii, 4, 3, 0.8)
    cut(off, frames[0], radii[0], -SLANT, False, ASIDE)
    for part in (still, off):
        on_the_ground(part)
    objects = [still.built(38), off.built(38)]
    kit.opened(objects, far=0.14)
    kit.told("tail", objects, "tail")
