"""The fronts of houses that one passes close by: real openings with their frames, timber over stone, doors, shop windows,
signs that say nothing, lanterns. What they are like is made up, in the manner of the place; where they stand is measured."""
import math

import numpy as np
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

from shapes import block, group, head, lot, put, right_of, unit


class Face:
    """A wall's face from a to b, its outside on the right: places on it are (along, up), and metres out of it."""

    def __init__(self, a, b):
        self.a, self.b = np.array(a, float), np.array(b, float)
        self.long = float(np.linalg.norm(self.b - self.a))
        self.way = (self.b - self.a) / self.long
        self.out = right_of(self.way)

    def at(self, s, z, d=0.0):
        return (*(self.a + self.way * s + self.out * d), z)

    def sheet(self, kind, outline, holes=(), d=0.0):
        """The face within its outline, but for the holes."""
        rings = [list(outline), *map(list, holes)]
        flat = [q for ring in rings for q in ring]
        sides = tessellate_polygon([[Vector((s, z, 0)) for s, z in ring] for ring in rings])

        def area(side):
            (a, b), (c, e), (f, g) = (flat[k] for k in side)
            return (c - a) * (g - b) - (e - b) * (f - a)

        put(kind, [self.at(s, z, d) for s, z in flat], [side if area(side) > 0 else side[::-1] for side in sides])

    def rim(self, kind, ring, from_, to, inner=None):
        """What goes round an opening from one depth to another: its reveal; `inner`: its outline there."""
        n = len(ring)
        inner = inner or ring
        put(kind, [self.at(s, z, from_) for s, z in ring] + [self.at(s, z, to) for s, z in inner],
            [((k + 1) % n, k, n + k, n + (k + 1) % n) for k in range(n)])

    def bar(self, kind, s0, s1, z0, z1, d, thick, sides="lrtb"):
        """A squared piece on the face: its front, and those of its four sides that one sees."""
        put(kind, [self.at(s, z, e) for e in (d + thick, d) for s, z in ((s0, z0), (s1, z0), (s1, z1), (s0, z1))],
            [(0, 1, 2, 3), *(side for name, side in zip("brtl", ((4, 5, 1, 0), (5, 6, 2, 1), (6, 7, 3, 2), (7, 4, 0, 3))) if name in sides)])

    def slant(self, kind, s0, z0, s1, z1, wide, d, thick):
        """A brace."""
        a, b = np.array((s0, z0)), np.array((s1, z1))
        side = right_of(unit(b - a)) * wide / 2
        ring = [a + side, b + side, b - side, a - side]
        put(kind, [self.at(*q, d + thick) for q in ring] + [self.at(*q, d) for q in ring],
            [(0, 1, 2, 3), *((k + 4, (k + 1) % 4 + 4, (k + 1) % 4, k) for k in (0, 2))])


def ringed(middle, sill, wide, high, rise=0.0, steps=3):
    """An opening's outline: straight sides, and a head that rises over them."""
    top = [(middle - wide / 2, sill + high), (middle + wide / 2, sill + high)][::-1] if rise <= 0 else [
        (middle - x, sill + high - rise + y) for x, y in head(wide, rise, steps)]
    return [(middle - wide / 2, sill), (middle + wide / 2, sill), *top]


def framed(face, kind, ring, proud, wide):
    """Dressed stones, or boards, round an opening."""
    middle = np.mean(ring, 0)
    low = min(z for _, z in ring)
    outer = []
    for s, z in ring:
        outer.append((s + math.copysign(wide, s - middle[0]), z + (wide if z > middle[1] else -wide * 0.7 if z == low else 0)))
    n = len(ring)
    put(kind, [face.at(s, z, proud) for s, z in ring] + [face.at(s, z, proud) for s, z in outer] +
        [face.at(s, z, 0) for s, z in outer],
        [side for k in range(n) for j in [(k + 1) % n] for side in ((k, n + k, n + j, j), (n + k, 2 * n + k, 2 * n + j, n + j))])


def casement(face, middle, sill, wide, high, stone, wall, d=0.0, deep=0.17, panes=(2, 3)):
    """A window; returns its hole in the wall."""
    ring = ringed(middle, sill, wide, high)
    framed(face, stone, ring, d + (0.03 if stone != "wood" else 0.05), 0.15 if stone != "wood" else 0.1)
    face.rim(stone if stone != "wood" else wall, ring, d, d - deep)
    s0, s1, z0, z1 = middle - wide / 2, middle + wide / 2, sill, sill + high
    back = d - deep
    put("opening", [face.at(s, z, back) for s, z in ringed(middle, sill, wide, high)], [(0, 1, 2, 3)])
    edge = 0.055
    for x0, x1, sides in ((s0, s0 + edge, "r"), (s1 - edge, s1, "l"), (middle - 0.045, middle + 0.045, "lr")):
        face.bar("wood", x0, x1, z0, z1, back, 0.05, sides)
    for y0, y1, sides in ((z0, z0 + edge, "t"), (z1 - edge, z1, "b")):
        face.bar("wood", s0, s1, y0, y1, back, 0.045, sides)
    many = panes[1]
    for k in range(1, many):
        z = z0 + (z1 - z0) * k / many
        face.bar("wood", s0, s1, z - 0.014, z + 0.014, back, 0.035, "")
    face.bar(stone if stone != "wood" else "wood", s0 - 0.2, s1 + 0.2, z0 - 0.13, z0, d, 0.09)
    return ring


def shutters(face, middle, sill, wide, high, d):
    for side in (-1, 1):
        s = middle + side * (wide * 0.75 + 0.19)
        face.bar("wood", s - wide / 4, s + wide / 4, sill - 0.03, sill + high + 0.03, d + 0.02, 0.04)


def door(face, middle, foot, wide, high, stone, wall, d=0.0, deep=0.28, rise=0.22):
    """A door of planks under a low arch, a step before it."""
    ring = ringed(middle, foot, wide, high, rise)
    framed(face, stone, ring, d + 0.03, 0.22)
    face.rim(stone, ring, d, d - deep)
    face.sheet("wood", ring, d=d - deep)
    for z in (0.42, high * 0.72):
        face.bar("steel", middle - wide / 2 + 0.08, middle + wide * 0.32, foot + z, foot + z + 0.06, d - deep, 0.012)
    face.bar("paved", middle - wide / 2 - 0.14, middle + wide / 2 + 0.14, foot - 0.4, foot, d, 0.3)
    return ring


def shop(face, s0, s1, foot, high, d=0.0, deep=0.32):
    """A shop's front of timber between two posts: a low panel, tall panes, and a door in it. Nothing is laid out in it."""
    ring = [(s0, foot), (s1, foot), (s1, foot + high), (s0, foot + high)]
    face.rim("wood", ring, d, d - deep)
    back = d - deep
    low = 0.62
    way_in = s0 + 0.62 if s1 - s0 > 2.6 else None
    put("opening", [face.at(s, z, back) for s, z in ring], [(0, 1, 2, 3)])
    face.bar("wood", s0, s1, foot, foot + low, back, 0.06)
    if way_in:
        face.bar("wood", s0 + 0.14, s0 + 1.06, foot + low, foot + 1.02, back, 0.05)
    many = max(2, round((s1 - s0) / 0.62))
    for k in range(many + 1):
        s = s0 + (s1 - s0) * k / many
        thick = 0.05 if 0 < k < many else 0.09
        face.bar("wood", max(s0, s - thick), min(s1, s + thick), foot, foot + high, back, 0.08, "lr")
    for z in (foot + 1.78, foot + high - 0.06):
        face.bar("wood", s0, s1, z, z + 0.055, back, 0.07, "tb")
    # The beam over it, and the stall under it.
    face.bar("wood", s0 - 0.16, s1 + 0.16, foot + high, foot + high + 0.24, d - 0.02, 0.1)
    face.bar("abbey", s0 - 0.05, s1 + 0.05, foot - 0.4, foot + 0.06, d - deep, deep + 0.03)
    return ring


def timbered(face, s0, s1, low, high, holes, d, luck):
    """Oak laid over the plaster: sills, posts beside each window, and braces at the ends."""
    face.bar("wood", s0, s1, low, low + 0.2, d, 0.05)
    face.bar("wood", s0, s1, high - 0.17, high, d, 0.05)
    posts = [s0 + 0.09, s1 - 0.09]
    for ring in holes:
        posts += [min(s for s, _ in ring) - 0.1, max(s for s, _ in ring) + 0.1]
        for z in (min(z for _, z in ring) - 0.2, max(z for _, z in ring) + 0.12):
            face.bar("wood", posts[-2], posts[-1], z - 0.07, z + 0.07, d, 0.045, "tb")
    posts = sorted(posts)
    more = []
    for a, b in zip(posts, posts[1:]):
        inside = any(min(s for s, _ in ring) - 0.2 < (a + b) / 2 < max(s for s, _ in ring) + 0.2 for ring in holes)
        for k in range(1, many := max(1, round((b - a) / 0.62))):
            if not inside:
                more.append(a + (b - a) * k / many)
        if not inside and b - a > 0.8:
            up = luck.random() < 0.5
            face.slant("wood", a, low + 0.2 if up else high - 0.17, min(b, a + 1.5), high - 0.17 if up else low + 0.2, 0.13, d, 0.04)
    for s in [*posts, *more]:
        face.bar("wood", s - 0.075, s + 0.075, low + 0.2, high - 0.17, d, 0.048, "lr")


def sign(face, s, foot, d, luck):
    """A board on an iron arm: each has a figure of its own that means nothing."""
    z = foot + 3.25
    arm = face.at(s, 0, d)[:2]
    reach = 0.95
    middle = np.array(arm) + face.out * reach / 2
    block("steel", middle, face.out, reach, 0.03, z, z + 0.035)
    face_ = Face(np.array(arm) + face.out * 0.02, np.array(arm) + face.out * reach)
    face_.slant("steel", 0.0, z - 0.42, 0.5, z, 0.025, 0, 0.02)
    a, b = 0.28, 0.86
    low, high = z - 0.62, z - 0.07
    shape = luck.randrange(4)
    c, r = (a + b) / 2, (b - a) / 2
    if shape == 0:
        ring = [(c + r * math.cos(t), (low + high) / 2 + r * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 13)[:-1]]
    elif shape == 1:
        ring = [(a, low + 0.16), (c, low), (b, low + 0.16), (b, high), (a, high)]
    elif shape == 2:
        ring = [(a, low), (b, low), (b, high), (a, high)]
    else:
        ring = [(a, (low + high) / 2), (c, low - 0.05), (b, (low + high) / 2), (c, high)]
    emblem = [(c + r * 0.52 * math.cos(t + shape), (low + high) / 2 + r * 0.52 * math.sin(t + shape) * (1 if k % 2 else 0.45))
              for k, t in enumerate(np.linspace(0, 2 * math.pi, 2 * luck.randrange(3, 6) + 1)[:-1])]
    for side in (0.02, -0.02):
        face_.sheet("wood", ring, d=side)
        face_.sheet("gold", emblem, d=side * 1.3)


lamps = []


def lantern(face, s, z, d=0.0):
    """An iron lantern on an arm. Where it is is told to who works out the light of the night."""
    at = np.array(face.at(s, 0, d)[:2])
    p = at + face.out * 0.5
    block("steel", at + face.out * 0.25, face.out, 0.5, 0.035, z + 0.44, z + 0.48)
    block("steel", p, face.out, 0.24, 0.24, z + 0.32, z + 0.37)
    block("lamp", p, face.out, 0.17, 0.17, z + 0.02, z + 0.32)
    for x in (-1, 1):
        for y in (-1, 1):
            block("steel", p + face.out * x * 0.1 + face.way * y * 0.1, face.out, 0.02, 0.02, z, z + 0.34, True)
    lamps.append((*p, z + 0.17, group[0]))


def footlight(p, z):
    """A low lamp on the ground beside a wall or a rail, as such places are shown by after dusk."""
    block("steel", p, (1, 0), 0.2, 0.2, z - 0.2, z + 0.1)
    block("lamp", p, (1, 0), 0.16, 0.16, z + 0.1, z + 0.3)
    lamps.append((*p, z + 0.42, group[0]))


# So far apart are the lanterns on the houses of the street.
APART = 11


def front(a, b, foot, tops, ground, wall, luck, passage=None):
    """A house's side on the street: `ground` is the street's height at its two ends; `passage`: (where, how wide, how
    high) one goes through under it."""
    face = Face(a, b)
    low, high = max(ground), min(tops)
    room = high - low
    stone = "abbey"
    holes = []
    style = luck.random()
    # From the first floor on: stone like below, timber over plaster, or slates hung on it.
    upper = wall if style < 0.42 or room < 5 else "timbered" if style < 0.8 else "slate"
    first = low + 2.75
    many = max(1, int((face.long - 0.5) / 2.5))
    middles = [face.long * (k + 0.5) / many for k in range(many)]
    # Below.
    below = []
    if passage:
        s, wide, up = passage
        ring = ringed(s, min(ground) - 0.4, wide, up + 0.4 + low - min(ground), min(0.7, wide * 0.24), 5)
        framed(face, stone, ring, 0.04, 0.3)
        below.append(ring)
        first = max(first, low + up + 0.45)
    elif room > 3.2:
        taken = 0.35
        if face.long > 3.4 and luck.random() < 0.72:
            wide = min(face.long - 2.1, luck.uniform(2.0, 3.4))
            below.append(shop(face, taken, taken + wide, low + 0.12, 2.28))
            taken += wide + 0.3
        if face.long - taken > 1.5:
            s = taken + (face.long - taken) / 2 if face.long - taken < 3 else taken + 0.85
            below.append(door(face, s, low + 0.12, 0.98, 2.12, stone, wall))
            if face.long - s > 2.2:
                below.append(casement(face, (s + 0.6 + face.long) / 2, low + 1.0, 0.85, 1.2, stone, wall))
        elif not below and face.long > 1.6:
            below.append(casement(face, face.long / 2, low + 1.0, 0.8, 1.15, stone, wall))
    # Above.
    jetty = 0.24 if upper == "timbered" and first < high - 2.2 else 0.0
    line = first if upper != wall else None
    storeys = []
    z = first
    while z + 2.35 < high - 0.1:
        storeys.append(z)
        z += 2.62
    for z in storeys:
        for s in middles:
            if luck.random() < 0.9 and face.long > 1.5:
                wide, tall = luck.choice((0.8, 0.9, 0.95)), 1.38
                holes.append(casement(face, s, z + 0.82, wide, tall, stone if upper == wall else "wood",
                                      "plaster" if upper == "timbered" else upper, jetty))
                # (Shutters only where they do not come over the beams.)
                if upper == wall and luck.random() < 0.45 and 2.6 * wide < face.long / many:
                    shutters(face, s, z + 0.82, wide, tall, 0.0)
                elif luck.random() < 0.2:
                    face.bar("wood", s - 0.45, s + 0.45, z + 0.52, z + 0.7, jetty + 0.08, 0.2)
                    face.bar("garden", s - 0.42, s + 0.42, z + 0.7, z + 0.86, jetty + 0.09, 0.19)

    def outline(z0, z1=None):
        return [(0, z0), (face.long, z0), (face.long, z1 or tops[1]), (0, z1 or tops[0])]

    if line is None:
        face.sheet(wall, outline(foot), [*below, *holes])
    else:
        face.sheet(wall, outline(foot, line), below)
        kind = "plaster" if upper == "timbered" else upper
        face.sheet(kind, outline(line), holes, jetty)
        if jetty:
            put("wood", [face.at(s, line, d) for s, d in ((0, 0), (face.long, 0), (face.long, jetty), (0, jetty))], [(0, 1, 2, 3)])
            for s, top in ((0, tops[0]), (face.long, tops[1])):
                put(kind, [face.at(s, line, 0), face.at(s, line, jetty), face.at(s, top, jetty), face.at(s, top, 0)], [(0, 1, 2, 3)])
            for k in range(count := max(2, round(face.long / 0.5))):
                s = face.long * (k + 0.5) / count
                face.bar("wood", s - 0.07, s + 0.07, line - 0.19, line - 0.01, 0, jetty + 0.05)
            for n, z in enumerate(storeys):
                top = storeys[n + 1] if n + 1 < len(storeys) else min(tops) - 0.02
                timbered(face, 0, face.long, z, top, [r for r in holes if z < r[0][1] < top], jetty, luck)
        else:
            face.bar("wood", 0, face.long, line - 0.08, line + 0.05, 0, 0.09)
    if not passage and room > 4 and face.long > 2.4 and luck.random() < 0.55:
        sign(face, luck.uniform(0.6, face.long - 0.6), low, jetty, luck)
    if room > 3.6 and face.long > 1.6 and all(math.dist(face.at(0.4, low + 2.7), at[:3]) > APART for at in lamps):
        lantern(face, 0.4, low + 2.5)
    return face
