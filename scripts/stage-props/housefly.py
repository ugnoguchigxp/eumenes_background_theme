"""A housefly that sits on a table: twice as long as one is, so that it is made out at all where its table fills the picture."""
import math

from mathutils import Matrix

import kit
from kit import Part, ball, tube


def built():
    kit.fresh()
    still = Part("still")
    still.add(*ball(0.0024, (0, -0.0001, 0.0042), (0.95, 1.15, 0.9), 6, 4), "ink")
    still.add(*ball(0.0027, (0, 0.0048, 0.0038), (0.9, 1.45, 0.8), 6, 4), "ink")
    still.add(*ball(0.0017, (0, -0.0036, 0.0040), (1.15, 0.8, 0.95), 6, 4), "ink")
    for s in (-1, 1):
        still.add(*ball(0.0010, (s * 0.0014, -0.0043, 0.0045), (0.9, 1, 1.1), 5, 3), "garnet")
        wing = Matrix.Translation((s * 0.0024, 0.0058, 0.0062)) @ Matrix.Rotation(s * 0.30, 4, "Z") @ Matrix.Rotation(-0.10, 4, "X")
        still.add(*ball(0.0050, (0, 0, 0), (0.42, 1.0, 0.05), 6, 3), "wing", wing)
        for k, (y, out, on) in enumerate(((-0.0014, 0.0050, -0.0036), (0.0004, 0.0058, 0.0006), (0.0020, 0.0052, 0.0056))):
            still.add(*tube([(s * 0.0012, y, 0.0034), (s * out * 0.62, (y + on) / 2, 0.0046), (s * out, on, 0.0002)], 0.00030, 3), "ink")
    objects = [still.built(40)]
    kit.opened(objects, far=0.004, least=0.7)
    kit.told("housefly", objects, "housefly")
