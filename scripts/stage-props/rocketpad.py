"""A small rocket on its stand of concrete on an island, for a stage out of doors: `rocket` goes up on its `flame`, and
`smoke-0` to `smoke-4` roll out over the ground (src/props/modelled/launches.ts has them go)."""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, block, lathe, tube

R, FOOT, HIGH = 0.34, 1.05, 8.6  # How thick it is, how high it stands, and how long it is.


def wave(k):
    return math.sin(k * 78.233 + 4.1) * 0.5 + 0.5


def rocket(part):
    up = Matrix.Translation((0, 0, FOOT))
    n = 22
    part.add(*lathe([(R, 0.0), (R, 5.05)], n, True, False), "enamel-white", up)
    part.add(*lathe([(R * 1.004, 5.05), (R * 1.004, 5.85)], n, False, False), "ink", up)
    part.add(*lathe([(R, 5.85), (R, 7.15), (R * 0.97, 7.55), (R * 0.80, 8.0), (R * 0.50, 8.35), (R * 0.20, 8.55), (0.01, HIGH)], n, False, True), "enamel-white", up)
    for z in (0.05, 1.75, 3.4, 5.02, 5.85, 7.12):
        part.add(*lathe([(R * 1.012, z), (R * 1.012, z + 0.05)], n, False, False), "enamel-shade", up)
    # What runs up beside it, and its engine.
    part.add(*block((0.07, 0.05, 4.8), (0.10, -R - 0.012, 2.55), 0.01), "enamel-shade", up)
    part.add(*lathe([(0.26, -0.55), (0.24, -0.44), (0.15, -0.20), (0.10, 0.0)], 14, False, True), "iron", up)


def flame(part):
    top = FOOT - 0.52
    # (It hangs from its engine, and is made seven times as long as here: there would be no room for it over the ground.)
    part.add(*lathe([(0.01, top - 0.50), (0.20, top - 0.35), (0.33, top - 0.17), (0.30, top - 0.055), (0.20, top)], 14), "glow-lit")


def puff(part, places):
    for i, (x, y, z, r) in enumerate(places):
        part.add(*ball(r, (x, y, z), (1.12, 1, 0.86), 11, 7), "enamel-white")


def stand(part):
    part.add(*block((5.0, 4.4, 0.16), (0, 0, 0.08), 0.03), "stone")
    part.add(*block((2.1, 2.1, 0.20), (0, 0, 0.24), 0.03), "enamel-shade")
    for i in range(4):
        a = math.pi / 4 + math.pi / 2 * i
        foot = Vector((0.80 * math.cos(a), 0.80 * math.sin(a), 0.32))
        part.add(*tube([foot, (0.33 * math.cos(a), 0.33 * math.sin(a), FOOT - 0.03)], 0.055, 6), "iron")
    part.add(*lathe([(0.44, FOOT - 0.16), (0.44, FOOT - 0.02), (0.30, FOOT - 0.02), (0.30, FOOT - 0.16)], 18, False, False), "iron")
    # The tower that held it up, of four legs with laths across.
    x, y, w, high = -1.55, 0.35, 0.30, 8.3
    legs = [(x + s * w, y + t * w) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for a, b in legs:
        part.add(*tube([(a, b, 0.14), (a, b, high)], 0.040, 5), "enamel-rust")
    for k in range(9):
        z = 0.35 + k * 0.92
        for i in range(4):
            (a, b), (c, d) = legs[i], legs[(i + 1) % 4]
            if i == 0 or i == 1:
                part.add(*tube([(a, b, z), (c, d, z + 0.86)], 0.022, 4), "enamel-rust")
            part.add(*tube([(a, b, z), (c, d, z)], 0.022, 4), "enamel-rust")
    for z in (3.1, 6.9):
        part.add(*tube([(x + w, y - w, z), (-0.50, 0.10, z)], 0.045, 5), "enamel-rust")
    # Its tank, on its side, and what leads from there.
    lie = Matrix.Translation((1.75, 0.95, 0.62)) @ Matrix.Rotation(math.pi / 2, 4, "Y")
    part.add(*lathe([(0.10, -0.72), (0.34, -0.60), (0.36, 0.60), (0.10, 0.72)], 14, True, True), "enamel-white", lie)
    for s in (-0.4, 0.4):
        part.add(*block((0.10, 0.56, 0.24), (1.75 + s, 0.95, 0.26), 0.01), "iron")
    part.add(*tube([(1.05, 0.95, 0.60), (0.80, 0.80, 0.30), (0.45, 0.45, 0.42)], 0.035, 5), "iron")


def built():
    kit.fresh()
    kit.STUFFS.update({"enamel-white": ((0.88, 0.87, 0.83), 0.0), "stone": ((0.66, 0.64, 0.58), 0.0), "glow-lit": ((0.96, 0.78, 0.46), 0.0)})
    still, goes, fire = Part("still"), Part("rocket"), Part("flame")
    stand(still)
    rocket(goes)
    flame(fire)
    smoke = []
    for i in range(5):
        a = 2 * math.pi * i / 5 + 0.5
        way = Vector((math.cos(a), math.sin(a) * 0.8, 0))
        one = Part(f"smoke-{i}")
        puff(one, [(way.x * f, way.y * f, z, r * (0.9 + 0.2 * wave(i * 5 + k))) for k, (f, z, r) in enumerate(((0.55, 0.62, 0.46), (1.05, 0.72, 0.56), (1.50, 0.58, 0.44), (1.0, 1.15, 0.40)))])
        smoke.append(one)
    objects = [it.built(40) for it in (still, goes, fire, *smoke)]
    kit.opened(objects[:2], far=0.4, least=0.72)
    kit.opened(objects[2:], far=0.01, least=1.0)
    kit.told("rocketpad", objects, "rocketpad")
