"""What is used in the garden: of bamboo, of wood, and of twigs."""
import math
import random

from joinery import bar, crisp, disc, fresh, loft, pipe, round_, sheet, turned
from kit import Stuff, ink, shade

bamboo = ink(164, 149, 120, stuff=Stuff.WOOD)
bamboo_up = bamboo._replace(stuff=Stuff.WOOD_UP)
wood = ink(134, 118, 98, tint=1.0, stuff=Stuff.WOOD)
wood_up = wood._replace(stuff=Stuff.WOOD_UP)
twig = ink(112, 98, 82, stuff=Stuff.LEAF)
cord = ink(160, 142, 108, stuff=Stuff.CLOTH)


def ladle(size, far):
    """A cup of bamboo on a long handle."""
    m = fresh()
    x = -0.225 + 0.035
    if far:
        turned(m, [(0.034, 0.0), (0.035, 0.075)], 5, bamboo_up, last=True, at=(x, 0))
        bar(m, (x, 0.038, 0), (0.225, 0.038, 0), 0.011, 0.011, bamboo, first=False)
        return m
    dark = shade(bamboo_up, 0.72)
    turned(m, [(0.034, 0.0), (0.034, 0.008), (0.0335, 0.0085), (0.035, 0.07), (0.034, 0.075), (0.031, 0.075)], 14,
           [dark, dark, bamboo_up, bamboo_up, shade(bamboo_up, 1.15), shade(bamboo_up, 1.15)], first=True, at=(x, 0))
    turned(m, [(0.031, 0.075), (0.029, 0.01)], 14, [shade(bamboo_up, 0.9), shade(bamboo_up, 0.6)], last=True, inward=True,
           at=(x, 0))
    nodes = ((x + 0.033, 0.0058), (0.0, 0.0052), (0.012, 0.0068), (0.016, 0.0052), (0.13, 0.0048), (0.135, 0.006),
             (0.139, 0.0046), (0.225, 0.0042))
    pipe(m, [(at, 0.038, 0) for at, _ in nodes], [r for _, r in nodes], 6, bamboo, last=True)
    return m


def knocker(size, far):
    """The bamboo that fills, tips and knocks. It turns about its middle; its mouth is to the left."""
    m = fresh()
    r, y = 0.036, 0.04
    if far:
        pipe(m, [(-0.27, y, 0), (0.3, y, 0)], 0.038, 5, bamboo, True, True)
        return m
    sides = 12
    ring = lambda x, q, slant=0.0: [
        (x - slant * math.sin(math.tau * k / sides) * q / r, y + math.sin(math.tau * k / sides) * q,
         math.cos(math.tau * k / sides) * q) for k in range(sides)]
    # (Cut aslant: its lower lip reaches out furthest.)
    mouth = -0.24
    node = lambda x: [ring(x - 0.006, r), ring(x, r + 0.004), ring(x + 0.006, r)]
    pale = shade(bamboo, 1.15)
    rings = [ring(mouth, r, -0.06), *node(-0.16), *node(0.14), ring(0.3, r)]
    # (Each length of it is of its own shade, and its joints are dark.)
    joint = shade(bamboo, 0.74)
    loft(m, rings, [shade(bamboo, 1.08), shade(bamboo, 1.02), joint, shade(bamboo, 0.94), shade(bamboo, 0.96), joint, shade(bamboo, 1.07), shade(bamboo, 1.1)], last=True)
    loft(m, [ring(mouth, r, -0.06), ring(mouth + 0.002, r - 0.007, -0.06)], pale, inward=True)
    loft(m, [ring(mouth + 0.002, r - 0.007, -0.06), ring(-0.155, r - 0.008)], [bamboo, shade(bamboo, 0.45)], last=True,
         inward=True)
    for s in (-1, 1):
        disc(m, (0, y, s * (r + 0.0005)), (0, 0, s), 0.009, 6, shade(crisp(bamboo), 0.25))
    return m


def knocker_stand(size, far):
    """Two posts and the pin it turns on."""
    m = fresh()
    if far:
        for s in (-1, 1):
            bar(m, (0, 0, s * 0.075), (0, 0.4, s * 0.075), 0.036, 0.036, bamboo_up, up=(1, 0, 0), first=False)
        return m
    for s in (-1, 1):
        turned(m, [(0.021, 0.0), (0.021, 0.19), (0.0245, 0.195), (0.021, 0.2), (0.02, 0.4)], 9,
               [shade(bamboo_up, 0.8), shade(bamboo_up, 0.96), shade(bamboo_up, 0.7), shade(bamboo_up, 1.05), shade(bamboo_up, 1.05)], at=(0, s * 0.075))
        turned(m, [(0.02, 0.4), (0.012, 0.401)], 9, shade(bamboo_up, 1.12), at=(0, s * 0.075))
        turned(m, [(0.012, 0.401), (0.011, 0.38)], 9, shade(bamboo_up, 0.5), last=True, inward=True, at=(0, s * 0.075))
    # (A bar low down holds them apart.)
    bar(m, (0, 0.12, -0.06), (0, 0.12, 0.06), 0.014, 0.014, shade(bamboo_up, 0.8), first=False, last=False)
    pipe(m, [(0, 0.365, -0.1), (0, 0.365, 0.1)], 0.0075, 7, crisp(shade(bamboo, 0.92), 0.2)._replace(stuff=Stuff.RUBBER), True, True)
    return m


def broom(size, far):
    """A bamboo handle, and twigs bound to it with cord, spread flat."""
    m = fresh()
    if far:
        bar(m, (0, 0.5, 0), (0, 1.5, 0), 0.024, 0.024, bamboo_up, up=(0, 0, 1), first=False)
        loft(m, [[(x, y, z) for x, z in ((-w, deep), (w, deep), (w, -deep), (-w, -deep))]
                 for w, y, deep in ((0.17, 0.03, 0.03), (0.035, 0.58, 0.03))], twig, first=True, last=True)
        return m
    handle = []
    for y in (0.79, 1.05, 1.28):
        handle += [((0.0112, y - 0.006), shade(bamboo_up, 0.72)), ((0.0138, y), shade(bamboo_up, 1.12))]
    rings = [((0.0118, 0.5), bamboo_up), *handle, ((0.0108, 1.5), bamboo_up)]
    turned(m, [ring for ring, _ in rings], 6, [paint for _, paint in rings], last=True)
    # The heart of the bundle: pinched to nothing where the twigs come apart.
    chance = random.Random(4)
    loft(m, [round_(0.09, 0.2, 7, wide=0.004), round_(0.066, 0.31, 7, wide=0.024), round_(0.036, 0.45, 7, wide=0.026),
             round_(0.027, 0.6, 7, wide=0.022)], [shade(twig, 0.62), shade(twig, 0.7), shade(twig, 0.9), twig], last=True)
    # Its cord, thrice bound and each time wound round a few times.
    turn = fresh()
    loft(turn, [round_(r, y, 8, wide=0.8 * r) for r, y in ((0.03, -0.0042), (0.0345, 0), (0.03, 0.0042))], cord)
    m.repeat(turn, [(0, y + chance.uniform(-0.001, 0.001), 0, 0, lean, 1.17 - 1.9 * (y - 0.44), light)
                    for y, lean, light in ((0.437, 0.04, 0.9), (0.447, -0.03, 1), (0.457, 0.05, 0.95), (0.502, -0.09, 1), (0.51, 0.1, 0.9),
                                           (0.519, -0.02, 1), (0.562, 0.05, 1), (0.571, -0.06, 0.92), (0.579, 0.03, 1))])
    # A few twigs with their side shoots, side by side along z, hung from where they are bound: each such lot is swung
    # out along z, then turned to its side.
    spray = fresh()
    for x, swing, long, back, light in ((-0.012, -0.06, 0.41, 0.006, 1.05), (-0.004, -0.015, 0.45, -0.005, 1.4), (0.004, 0.03, 0.39, 0.008, 0.85),
                                        (0.011, 0.07, 0.43, -0.003, 1.2)):
        at = lambda s, off=0.0: (back * (1 + 2 * s), -long * s, x + swing * s + off + 0.007 * math.sin(9 * s + 40 * x))
        own = shade(twig, light)
        sheet(spray, [[at(s, -w), at(s, w)] for s, w in ((0, 0.0024), (0.5, 0.0023), (1, 0.0007))], [shade(own, 0.8), own, shade(own, 1.15)])
        for s, side in ((0.5, 1), (0.68, -1)):
            a, b = at(s), at(s + 0.3, side * 0.026)
            spray.face([(a[0], a[1] + 0.004, a[2]), (a[0], a[1] - 0.004, a[2]), b], own, (1, 0, 0))
    places = []
    for k in range(33):
        s = (k + 0.5) / 33 * 2 - 1
        # Before and behind by turns; and each is turned a little out of the plane they spread in, or from its edge one
        # would see a board.
        front = 1 if k % 2 else -1
        places.append((0.022 * s, 0.455 + chance.uniform(-0.012, 0.012), front * chance.uniform(0.004, 0.022),
                       front * math.pi / 2 + chance.uniform(-0.4, 0.4), -front * s * 0.205 + chance.uniform(-0.03, 0.03),
                       chance.uniform(0.88, 1.0), chance.uniform(0.72, 1.0)))
    m.repeat(spray, places)
    return m


def rake(size, far):
    """Its teeth draw the furrows: as far apart as those are (../../src/parts/garden/kinds.ts, `rake`)."""
    m = fresh()
    apart = 0.063
    if far:
        bar(m, (0, 0.08, 0), (0, 1.5, 0), 0.028, 0.028, wood_up, up=(0, 0, 1), first=False)
        bar(m, (-0.31, 0.055, 0), (0.31, 0.055, 0), 0.03, 0.11, wood)
        return m
    loft(m, [[(x * s, y, z * s) for x, z in ((0.014, 0.008), (0.008, 0.014), (-0.008, 0.014), (-0.014, 0.008), (-0.014, -0.008),
                                             (-0.008, -0.014), (0.008, -0.014), (0.014, -0.008))]
             for y, s in ((0.1, 1.1), (0.7, 1.0), (1.49, 0.95), (1.5, 0.8))], crisp(wood_up, 0.6), last=True)
    # The head, its ends a little worn.
    loft(m, [[(x, 0.0875 + y * s, z * s) for y, z in ((0.0225, 0.02), (0.0225, -0.02), (-0.0225, -0.02), (-0.0225, 0.02))]
             for x, s in ((-0.31, 0.86), (-0.302, 1), (0.302, 1), (0.31, 0.86))], wood, first=True, last=True)
    for s in (-1, 1):
        bar(m, (s * 0.19, 0.1, 0), (s * 0.006, 0.245, 0), 0.016, 0.018, wood, up=(0, 0, 1), first=False, last=False)
    tooth = fresh()
    loft(tooth, [[(x, 0.07, z) for x, z in ((0.022, 0.012), (-0.022, 0.012), (-0.022, -0.012), (0.022, -0.012))],
                 [(x, 0.0, z) for x, z in ((0.002, 0.002), (-0.002, 0.002), (-0.002, -0.002), (0.002, -0.002))]],
         crisp(shade(wood_up, 1.08)), last=True)
    m.repeat(tooth, [((k - 4.5) * apart, 0, 0, 0, 0, 1, 0.95) for k in range(10)])
    return m


makers = {"water-ladle": ladle, "knocker": knocker, "knocker-stand": knocker_stand, "broom": broom, "rake": rake}
