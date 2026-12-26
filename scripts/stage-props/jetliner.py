"""An airliner that comes towards whoever watches, over a piece of its runway: with its nose up and its wheels out (`flies`),
or with all of them on the ground, and smoke where they touched it (`lands`)."""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, block, lathe, rings, tube

# How far it is turned aside, so that its wings and its tail are seen.
WAY = 38
ALONG = Matrix.Rotation(math.pi / 2, 4, "X")  # What is turned stands up; this lays it down, its top to the front.
LEFT = Matrix.Scale(-1, 4, (1, 0, 0))


def plate(part, root, tip, of, to):
    """A wing or a fin: (from, to, thick) along the way it flies, at two places, each with where its middle is."""
    def loop(at, front, back, thick):
        x, z = at
        return [(x, front, z), (x, front + (back - front) * 0.3, z - thick / 2), (x, back, z), (x, front + (back - front) * 0.3, z + thick / 2)]
    part.add(*rings([loop(*root), loop(*tip)]), of, to)


def built(how):
    kit.fresh()
    still = Part("still")
    way = Matrix.Rotation(math.radians(WAY), 4, "Z")
    still.add(*block((2.70, 5.00, 0.030), (0, 0, 0.015)), "lead", way)
    for s in (-1, 1):
        still.add(*block((0.09, 4.90, 0.006), (s * 1.22, 0, 0.033)), "enamel-white", way)
    for i in range(5):
        still.add(*block((0.13, 0.52, 0.006), (0, -2.05 + i * 1.02, 0.033)), "enamel-white", way)
    # A sock that shows the wind.
    still.add(*tube([(1.90, 1.95, 0), (1.90, 1.95, 2.70)], 0.022, 6), "enamel-white")
    for i, of in enumerate(("lantern", "enamel-white", "lantern", "enamel-white")):
        r = lambda k: 0.125 - k * 0.017
        still.add(*lathe([(r(i), i * 0.13), (r(i + 1), (i + 1) * 0.13)], 10, i == 0, i == 3), of, Matrix.Translation((1.88, 1.95, 2.56)) @ Matrix.Rotation(math.radians(-99), 4, "Y"))
    flies = how == "flies"
    to = way @ Matrix.Translation((0, 0.05, 1.66 if flies else 0.90)) @ Matrix.Rotation(math.radians(-8 if flies else -1), 4, "X")
    body = to @ Matrix.Translation((0, 1.80, 0)) @ ALONG
    still.add(*lathe([(0.05, 0), (0.17, 0.35), (0.31, 0.80), (0.41, 1.30), (0.44, 1.70), (0.44, 2.85), (0.415, 3.10), (0.34, 3.34), (0.22, 3.50), (0.09, 3.58), (0.01, 3.595)], 20, True, True), "enamel-white", body)
    for s in (-1, 1):
        # A line along its side, and the windows from which it is flown.
        still.add(*tube([(s * 0.440, 1.40 - 1.35, 0.02), (s * 0.445, -1.05, 0.02), (s * 0.415, -1.30, 0.02), (s * 0.335, -1.545, 0.02), (s * 0.215, -1.705, 0.02)], 0.020, 5), "enamel-navy", to)
        glass = to @ Matrix.Rotation(math.radians(s * 22), 4, "Y") @ Matrix.Translation((0, -1.490, 0.355)) @ Matrix.Rotation(math.radians(-63), 4, "X")
        still.add(*block((0.215, 0.030, 0.190), (0, 0, 0), 0.010), "ink", glass)
        for i in range(9):
            still.add(*block((0.020, 0.075, 0.085), (s * 0.432, -0.95 + i * 0.20, 0.125), 0.006), "ink", to)
    for side in (Matrix(), LEFT):
        at = to @ side
        plate(still, ((0.30, -0.16), -0.42, 0.52, 0.12), ((2.02, 0.06), 0.38, 0.66, 0.035), "enamel-grey", at)
        still.add(*block((0.018, 0.30, 0.15), (2.02, 0.54, 0.12), 0.004), "enamel-rust", at)
        plate(still, ((0.10, 0.10), 1.30, 1.70, 0.06), ((0.78, 0.18), 1.62, 1.82, 0.025), "enamel-grey", at)
        pod = at @ Matrix.Translation((0.92, 0.22, -0.30)) @ ALONG
        still.add(*lathe([(0.10, 0), (0.17, 0.20), (0.185, 0.50), (0.165, 0.58), (0.145, 0.585)], 14, True, False), "enamel-navy", pod)
        still.add(*lathe([(0.145, 0.585), (0.140, 0.53), (0.045, 0.53), (0.01, 0.60)], 14, False, True), "ink", pod)
        still.add(*block((0.040, 0.34, 0.12), (0.92, -0.05, -0.13), 0.004), "enamel-grey", at)
        # The wheels under it.
        still.add(*tube([(0.34, 0.16, -0.24), (0.38, 0.16, -0.70)], 0.026, 6), "steel", at)
        for off in (-0.055, 0.055):
            still.add(*lathe([(0.10, -0.034), (0.125, -0.022), (0.125, 0.022), (0.10, 0.034)], 14), "rubber", at @ Matrix.Translation((0.38 + off, 0.16, -0.735)) @ Matrix.Rotation(math.pi / 2, 4, "Y"))
    fin = [[(-0.02, 1.02, 0.30), (0.02, 1.02, 0.30), (0.02, 1.74, 0.12), (-0.02, 1.74, 0.12)], [(-0.012, 1.62, 1.02), (0.012, 1.62, 1.02), (0.012, 1.86, 1.02), (-0.012, 1.86, 1.02)]]
    still.add(*rings(fin), "enamel-rust", to)
    still.add(*tube([(0, -1.18, -0.34), (0, -1.18, -0.70)], 0.022, 6), "steel", to)
    for off in (-0.04, 0.04):
        still.add(*lathe([(0.075, -0.025), (0.095, -0.016), (0.095, 0.016), (0.075, 0.025)], 12), "rubber", to @ Matrix.Translation((off, -1.18, -0.765)) @ Matrix.Rotation(math.pi / 2, 4, "Y"))
    if not flies:
        for s in (-1, 1):
            for k, (y, z, r) in enumerate(((0.42, 0.13, 0.13), (0.66, 0.20, 0.17), (0.95, 0.30, 0.20), (1.26, 0.38, 0.17))):
                still.add(*ball(r, (s * (0.40 + 0.07 * k), y, z), (1.1, 1, 0.9), 9, 6), "enamel-cream")
    objects = [still.built(38)]
    kit.opened(objects, far=0.20)
    kit.told(f"jetliner-{how}", objects, f"jetliner-{how}")
