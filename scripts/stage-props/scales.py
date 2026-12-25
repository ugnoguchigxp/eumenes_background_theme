"""What a pound of flesh was to be weighed and cut with: scales, a weight of one pound and a knife, on a small table with
a dark cloth down to the ground."""
import math

from mathutils import Matrix

import kit
from kit import Part, ball, block, boxy, lathe, rings, tube

TOP = 0.74


def built():
    kit.fresh()
    still = Part("still")
    n = 56
    rows = []
    for z, r, fold in ((0, 0.285, 0.022), (0.22, 0.268, 0.017), (0.48, 0.252, 0.010), (TOP - 0.035, 0.243, 0.004), (TOP - 0.008, 0.240, 0.001), (TOP, 0.232, 0)):
        rows.append([((r + fold * math.sin(9 * a + 0.6 * math.sin(2 * a))) * math.cos(a), (r + fold * math.sin(9 * a + 0.6 * math.sin(2 * a))) * math.sin(a) * 0.82, z)
                     for a in (2 * math.pi * i / n for i in range(n))])
    still.add(*rings(rows, False, True), "cloth-dark")
    put = Matrix.Translation((0, 0.02, TOP))
    still.add(*lathe([(0.070, 0), (0.072, 0.008), (0.060, 0.016), (0.030, 0.026), (0.013, 0.050), (0.011, 0.110), (0.018, 0.122), (0.011, 0.134), (0.009, 0.330), (0.015, 0.340), (0.008, 0.352), (0.012, 0.372), (0.002, 0.392)], 16), "brass", put)
    # The beam hangs as it does with a weight on one side alone.
    high, tilt = 0.345, math.radians(-7)
    beam = put @ Matrix.Translation((0, -0.012, high)) @ Matrix.Rotation(tilt, 4, "Y")
    line = [(x, 0, 0.012 * (1 - (x / 0.19) ** 2)) for x in (-0.19 + 0.38 * i / 16 for i in range(17))]
    still.add(*tube(line, [0.0028 + 0.0045 * (1 - abs(2 * i / 16 - 1)) for i in range(17)], 7), "brass", beam)
    still.add(*tube([(0, 0, 0), (0, 0, 0.062)], [0.004, 0.0008], 6), "brass", beam)
    for s in (-1, 1):
        hook = beam @ Matrix.Translation((s * 0.19, 0, 0))
        at = hook.translation
        drop = 0.205
        pan = Matrix.Translation((at.x, at.y, at.z - drop))
        still.add(*ball(0.007, tuple(at), n=8, m=5), "brass")
        for k in range(3):
            a = 2 * math.pi * k / 3 + 0.5
            still.add(*tube([tuple(at), (at.x + 0.068 * math.cos(a), at.y + 0.068 * math.sin(a), at.z - drop + 0.014)], 0.0014, 5), "brass")
        bowl = [(0.004, -0.004), (0.040, 0.000), (0.064, 0.009), (0.071, 0.016), (0.069, 0.017), (0.062, 0.011), (0.038, 0.003), (0.002, 0.000)]
        still.add(*lathe(bowl, 20), "brass", pan)
        if s > 0:
            still.add(*lathe([(0.026, 0.004), (0.028, 0.008), (0.028, 0.040), (0.022, 0.046), (0.008, 0.049), (0.007, 0.056), (0.012, 0.062), (0.010, 0.069), (0.001, 0.072)], 14), "iron", pan)
    knife = Matrix.Translation((-0.055, -0.145, TOP + 0.007)) @ Matrix.Rotation(math.radians(8), 4, "Z")
    edge = [(0.000, 0.016), (0.150, 0.016), (0.185, 0.008), (0.205, -0.008), (0.165, -0.014), (0.000, -0.014)]
    places = [(x, y, z) for z in (-0.0014, 0.0014) for x, y in edge]
    m = len(edge)
    side = [(i, i + 1 if i + 1 < m else 0, m + (i + 1) % m, m + i)[::-1] for i in range(m)]
    still.add(places, [tuple(range(m)), tuple(reversed(range(m, 2 * m)))] + side, "steel", knife)
    still.add(*block((0.010, 0.044, 0.012), (-0.004, 0.001, 0)), "brass", knife)
    still.add(*lathe([(0.009, 0), (0.0115, 0.02), (0.0095, 0.05), (0.012, 0.09), (0.004, 0.10)], 10), "walnut", knife @ Matrix.Translation((-0.008, 0.001, 0)) @ Matrix.Rotation(-math.pi / 2, 4, "Y") @ Matrix.Diagonal((0.75, 1.15, 1, 1)))
    objects = [still.built()]
    kit.opened(objects, far=0.08)
    kit.told("scales", objects, "scales")
