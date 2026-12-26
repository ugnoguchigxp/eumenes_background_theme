"""The dial that shows how fast an aeroplane flies, taken out of its panel and as large as a face, with four marks that
slide on its rim: pushed away to where they are of no use, or each at the speed that it stands for."""
import math

from mathutils import Matrix

import kit
from kit import Part, block, lathe

MIDDLE, RIM = 0.152, 0.128
# Degrees with the clock from the top at which so many knots stand: closer together the faster it is.
KNOTS = [(60, 20), (100, 68), (120, 102), (140, 134), (160, 163), (180, 188), (200, 210), (250, 250), (300, 284), (350, 311), (400, 334)]
AT = {
    # (An MD-80 of 122,000 pounds, about to land: its wings clean, its slats out, its flaps on their way, and all of them.)
    "set": [227, 177, 152, 132],
    "away": [322, 344, 368, 394],
}


def turned(knots):
    for (a, x), (b, y) in zip(KNOTS, KNOTS[1:]):
        if knots <= b:
            return math.radians(x + (y - x) * (knots - a) / (b - a))
    return math.radians(KNOTS[-1][1])


def built(of):
    kit.fresh()
    still = Part("still")
    # What lies flat on the face is made lying down, and stood up: -y looks at those who watch.
    face = Matrix.Translation((0, 0, MIDDLE)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    at = lambda a: face @ Matrix.Rotation(-a, 4, "Z")
    still.add(*lathe([(RIM - 0.014, -0.020), (RIM, -0.014), (RIM, 0.012), (RIM - 0.006, 0.018), (RIM - 0.022, 0.018), (RIM - 0.026, 0.010)], 32, True, False), "enamel-grey", face)
    # A foot, to stand it on a desk.
    still.add(*block((0.110, 0.046, 0.012), (0, 0, 0.006), 0.003), "enamel-shade")
    still.add(*block((0.050, 0.022, 0.030), (0, 0.006, 0.022), 0), "enamel-shade")
    still.add(*lathe([(RIM - 0.026, 0.0095), (RIM - 0.029, 0.0100)], 32, False, True), "ink", face)
    for knots, _ in KNOTS:
        still.add(*block((0.0066, 0.022, 0.0016), (0, RIM - 0.041, 0.0112)), "enamel-cream", at(turned(knots)))
    for knots in (80, 110, 130, 150, 170, 190, 225, 275, 325, 375):
        still.add(*block((0.0036, 0.012, 0.0016), (0, RIM - 0.036, 0.0112)), "enamel-cream", at(turned(knots)))
    # The hand: four knots over what it is to be as it lands.
    hand = at(turned(136 if of == "set" else 290))
    still.add([(-0.0062, -0.022, 0.0135), (0.0062, -0.022, 0.0135), (0.0050, 0.062, 0.0135), (0, 0.078, 0.0135), (-0.0050, 0.062, 0.0135)], [(0, 1, 2, 3, 4)], "enamel-white", hand)
    still.add(*lathe([(0.013, 0.012), (0.013, 0.016), (0.009, 0.019)], 14, False, True), "steel", face)
    # The one that is within, of the colour of a salmon, for what steers by itself.
    inner = at(turned(134 if of == "set" else 300))
    still.add([(-0.0085, RIM - 0.027, 0.0140), (0, RIM - 0.045, 0.0140), (0.0085, RIM - 0.027, 0.0140)], [(0, 1, 2)], "salmon", inner)
    # The four that people push: they stand out over the rim, so that one sees them against what is behind.
    for knots in AT[of]:
        mark = at(turned(knots))
        outline = [(-0.0115, RIM + 0.016), (-0.0115, RIM - 0.010), (0, RIM - 0.030), (0.0115, RIM - 0.010), (0.0115, RIM + 0.016)]
        n = len(outline)
        places = [(x, y, z) for z in (0.012, 0.026) for x, y in outline]
        faces = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n)), *((i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n))]
        still.add(places, faces, "rubber", mark)
    objects = [still.built(40)]
    kit.opened(objects, far=0.03, least=0.62)
    kit.told(f"airspeed-{of}", objects, f"airspeed-{of}")
