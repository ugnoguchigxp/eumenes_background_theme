"""Plaited, coiled and bound things, and the stone that says: not this way."""
import math
import random

from joinery import crisp, fresh, loft, pipe, round_, square, turned
from kit import Stuff, ink, shade

straw = ink(166, 150, 121, stuff=Stuff.LEAF)
plait = ink(166, 151, 124, stuff=Stuff.CLOTH)
# (Rushes laid from side to side: of cloth, those of a full `tint` are.)
woven = plait._replace(tint=1.0)
black = ink(55, 53, 52, stuff=Stuff.CLOTH)
rope = ink(162, 146, 118, stuff=Stuff.CLOTH)
granite = ink(92, 94, 91, stuff=Stuff.STONE)
post = ink(112, 98, 84, tint=1.0, stuff=Stuff.WOOD_UP)


def sole(y, out, sides=14):
    """A sandal's outline: long, its ends round, a little narrower at the heel."""
    ring = []
    for k in range(sides):
        t = math.tau * k / sides
        x, z = math.cos(t), math.sin(t)
        r = (abs(x) ** 2.7 + abs(z) ** 2.7) ** (-1 / 2.7)
        ring.append((x * r * (0.0495 + 0.003 * z * r + out), y, z * r * (0.1225 + out)))
    return ring


def sandals(size, far):
    """A pair, side by side, their toes to the front."""
    m = fresh()
    if far:
        for s in (-1, 1):
            start = len(m.p)
            loft(m, [sole(y, 0, 5) for y in (0, 0.018)], woven, last=True)
            # (Its thongs, as a dark V.)
            for t in (-1, 1):
                m.face([(0.002 * t, 0.024, 0.07), (0.047 * t, 0.034, -0.03), (0.032 * t, 0.034, -0.03)], black, (0, 1, 0))
            for i in range(start, len(m.p)):
                m.p[i].x += s * 0.057
        return m
    own = fresh()
    pale = shade(plait, 1.1)
    # The plaited edge stands round the trodden middle.
    loft(own, [sole(0.0, -0.004), sole(0.011, 0.002), sole(0.02, -0.001), sole(0.0205, -0.008)],
         [shade(plait, 0.6), plait, pale, shade(plait, 0.8)])
    loft(own, [sole(0.0205, -0.008), sole(0.017, -0.014)], woven, last=True, inward=True)
    # Two thick thongs that meet between the toes.
    for s in (-1, 1):
        path = [(s * 0.046, 0.013, -0.045), (s * 0.048, 0.034, -0.022), (s * 0.034, 0.047, 0.018), (s * 0.012, 0.041, 0.055),
                (0, 0.034, 0.068)]
        pipe(own, path, [0.005, 0.0062, 0.0066, 0.006, 0.0045], 5, black, True, True)
        # (The knot between the toes.)
        x = s * 0.057 + 0.002 * s
        pipe(m, [(x, 0.04, 0.066), (x, 0.03, 0.074), (x, 0.014, 0.077)], [0.0065, 0.006, 0.005], 5, black, first=True)
    m.repeat(own, [(s * 0.057, 0, 0, s * 0.03, 0, 1, 1) for s in (-1, 1)])
    return m


def mat(size, far):
    """A round cushion of coiled straw."""
    m = fresh()
    if far:
        turned(m, [(0.195, 0.0), (0.2, 0.015), (0.19, 0.03)], 6, plait, last=True)
        return m
    # (Its coils are drawn by the garden's shader; the shape has their round edge, and a hollow where one sits.)
    pale, deep = shade(plait, 1.08), shade(plait, 0.62)
    profile = [((0.186, 0.0), deep), ((0.197, 0.006), shade(plait, 0.85)), ((0.2, 0.015), plait), ((0.196, 0.024), plait), ((0.184, 0.03), pale),
               ((0.12, 0.0285), pale), ((0.0, 0.026), plait)]
    turned(m, [p for p, _ in profile], 28, [c for _, c in profile])
    return m


def cap(size, far):
    """Straw bound over a plant for the winter."""
    m = fresh()
    if far:
        turned(m, [(0.262, 0.0), (0.045, 0.46), (0.08, 0.6)], 6, straw, last=True)
        return m
    dark = shade(straw, 0.5)
    loft(m, [round_(0.215, 0.0, 20), ragged(0.255, 0.0, 0.036, 20), round_(0.155, 0.23, 20), round_(0.05, 0.45, 20)],
         [dark, shade(straw, 0.95), straw, shade(straw, 0.8)])
    tuft(m, 0.048, 0.455, 0.082, 0.595, 18)
    for y in (0.445, 0.466):
        turned(m, [(0.05, y - 0.01), (0.061, y), (0.05, y + 0.01)], 8, rope)
    return m


def ragged(r, y, uneven, sides):
    """A ring of straw ends, some shorter by up to `uneven`: those at `y` stand further out."""
    chance = random.Random(sides)
    ring = []
    for k, (x, _, z) in enumerate(round_(r, y, sides)):
        # (No two alike, and none in step with the next but one.)
        short = chance.random() ** 1.5 if k else 0.0
        s = 1.02 - 0.05 * short
        ring.append((x * s, y + uneven * short, z * s))
    return ring


def tuft(m, r0, y0, r1, y1, sides):
    """The upper ends, spread above what binds them."""
    loft(m, [round_(r0, y0, sides), round_(r0 + 0.75 * (r1 - r0), y0 + 0.6 * (y1 - y0), sides), ragged(r1, y1, -0.034, sides),
             ragged(r1 * 0.62, y1 - 0.022, 0.03, sides), round_(0.0, y1 + 0.005, sides)],
         [shade(straw, 0.8), straw, shade(straw, 1.12), shade(straw, 0.7), shade(straw, 1.05)], first=True)


def crown(size, far):
    """The top of the pole that holds a tree's branches up under the snow: eight ropes go down from it."""
    m = fresh()
    if far:
        loft(m, [square(0.02, 0.0), square(0.02, 0.2)], post)
        turned(m, [(0.13, 0.1), (0.05, 0.27), (0.07, 0.38)], 5, straw, last=True)
        return m
    loft(m, [square(0.022, 0.0), square(0.022, 0.16)], post)
    loft(m, [round_(0.03, 0.155, 15), ragged(0.088, 0.13, 0.014, 15), round_(0.05, 0.27, 15)],
         [shade(straw, 0.5), straw, shade(straw, 0.8)])
    tuft(m, 0.05, 0.28, 0.072, 0.392, 13)
    for y in (0.262, 0.284):
        turned(m, [(0.048, y - 0.011), (0.062, y), (0.048, y + 0.011)], 8, rope)
    line = fresh()
    pipe(line, [(0, 0.268, 0.058), (0, 0.24, 0.07), (0, 0.035, 0.165)], 0.0052, 4, rope, first=True, last=True)
    m.repeat(line, [(0, 0, 0, math.tau * (k + 0.5) / 8, 0, 1, 1) for k in range(8)])
    return m


def barrier(size, far):
    """A round stone tied up with black cord: where it lies on a path, one does not go on."""
    m = fresh()
    if far:
        turned(m, [(0.055, 0.0), (0.075, 0.045), (0.05, 0.095), (0.0, 0.11)], 5, granite)
        turned(m, [(0.02, 0.105), (0.014, 0.17)], 3, black, last=True)
        return m
    stone = [(0.05, 0.0), (0.066, 0.016), (0.0745, 0.045), (0.069, 0.076), (0.045, 0.1), (0.0, 0.11)]
    turned(m, stone, 16, granite, first=True)
    # Its cord, up from either side: two strands laid side by side, each round.
    cords = fresh()
    over = [(0.057, 0.006), (0.0665, 0.016), (0.0755, 0.045), (0.07, 0.0765), (0.046, 0.101), (0.008, 0.113)]
    loft(cords, [[(r + h, y + h * 0.5, w) for w, h in ((-0.0088, -0.002), (-0.0045, 0.0038), (0, 0.0), (0.0045, 0.0038), (0.0088, -0.002))]
                 for r, y in over], black, closed=False)
    m.repeat(cords, [(0, 0, 0, math.tau * k / 4, 0, 1, 1) for k in range(4)])
    # The knot, and a loop to carry it by.
    turned(m, [(0.012, 0.108), (0.022, 0.116), (0.019, 0.128), (0.0, 0.134)], 7, black)
    pipe(m, [(0, 0.124, -0.012), (0, 0.142, -0.017), (0, 0.16, -0.014), (0, 0.17, 0.0), (0, 0.16, 0.014), (0, 0.142, 0.017), (0, 0.124, 0.012)],
         0.0055, 4, black, True, True, 0.5)
    return m


def basin(size, far):
    """A round basin of cut stone, a fine groove about its rim."""
    cut = ink(116, 113, 105, stuff=Stuff.STONE)
    m = fresh()
    if far:
        turned(m, [(0.24, 0.0), (0.25, 0.54), (0.19, 0.55), (0.12, 0.4)], 6, cut, last=True)
        return m
    foot = shade(cut, 0.8)
    deep = shade(cut, 0.72)
    turned(m, [(0.24, 0.0), (0.25, 0.514), (0.246, 0.516), (0.246, 0.521), (0.25, 0.523), (0.243, 0.55), (0.188, 0.55),
               (0.18, 0.54), (0.174, 0.42), (0.13, 0.352), (0.0, 0.335)], 18,
           [foot, cut, shade(cut, 0.5), shade(cut, 0.5), cut, shade(cut, 1.1), shade(cut, 1.1), cut, deep, deep, deep])
    return m


makers = {"sandals": sandals, "straw-mat": mat, "straw-cap": cap, "straw-crown": crown, "barrier-stone": barrier,
          "basin-round": basin}
