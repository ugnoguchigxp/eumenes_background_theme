"""A machine that writes to somebody elsewhere: keys towards whoever sits at it, and a long paper that comes out of it
and falls over it towards those who watch, with lines of signs that nobody can read."""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, block, boxy, lathe, rings, tube

DESK = 0.70


def built():
    kit.fresh()
    still = Part("still")
    # The desk that it stands on, with a plate and slits for the warm air.
    still.add(*boxy([(0, 0.50, 0.34), (0.050, 0.50, 0.34), (0.056, 0.54, 0.38), (0.600, 0.54, 0.38), (0.606, 0.60, 0.46), (DESK - 0.066, 0.60, 0.46), (DESK - 0.060, 0.59, 0.45)], r=0.022, seg=3), "enamel-green")
    front = -0.19
    for i in range(6):
        still.add(*block((0.300, 0.006, 0.012), (0, front - 0.001, 0.150 + 0.030 * i), 0.002), "hollow")
    still.add(*block((0.200, 0.008, 0.075), (0, front - 0.003, 0.480), 0.006), "brass")
    for row, signs in enumerate(((0.022, 0.012, 0.034, 0.012, 0.026), (0.030, 0.012, 0.012, 0.022))):
        x = -(sum(signs) + 0.010 * (len(signs) - 1)) / 2
        for long in signs:
            still.add(*block((long, 0.004, 0.009), (x + long / 2, front - 0.008, 0.494 - 0.028 * row)), "iron")
            x += long + 0.010
    # Its body: high towards those who watch, falling away to the keys.
    top = DESK - 0.060
    side = [(-0.185, 0), (-0.190, 0.120), (-0.160, 0.190), (-0.120, 0.205), (0.000, 0.205), (0.050, 0.180), (0.070, 0.105), (0.205, 0.050), (0.212, 0)]
    loops = [[(x, y, top + z) for y, z in side] for x in (-0.245, 0.245)]
    n = len(side)
    places = loops[0] + loops[1]
    faces = [(i, i + 1, n + i + 1, n + i)[::-1] for i in range(n - 1)] + [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    still.add(places, faces, "enamel-grey")
    for s in (-1, 1):
        still.add(*tube([(s * 0.245, y, top + z) for y, z in side[:-1]], 0.010, 6), "enamel-shade")
    still.add(*block((0.350, 0.050, 0.016), (0, -0.062, top + 0.206), 0.004), "hollow")
    # Four rows of keys.
    slope = math.atan2(0.055, 0.135)
    keys = Matrix.Translation((0, 0.137, top + 0.079)) @ Matrix.Rotation(-slope, 4, "X")
    for row in range(4):
        many = 11 - (row == 0) * 4
        for i in range(many):
            still.add(*lathe([(0.0085, 0), (0.0125, 0.010), (0.0125, 0.016), (0.009, 0.018)], 7), "bone" if row else "ribbon",
                      keys @ Matrix.Translation(((i - (many - 1) / 2) * 0.036 + (row % 2) * 0.010, 0.046 - row * 0.031, 0.004)))
    # A roll of paper on two arms, and what has come out of it.
    roll = Matrix.Translation((0, 0.020, top + 0.262)) @ Matrix.Rotation(math.pi / 2, 4, "Y")
    still.add(*lathe([(0.012, -0.165), (0.012, -0.146), (0.046, -0.145), (0.046, 0.145), (0.012, 0.146), (0.012, 0.165)], 16), "paper", roll)
    for s in (-1, 1):
        still.add(*block((0.012, 0.036, 0.085), (s * 0.170, 0.020, top + 0.232), 0.003), "steel")
        still.add(*lathe([(0.020, 0), (0.020, 0.014)], 12), "rubber", Matrix.Translation((s * 0.176, 0.020, top + 0.262)) @ Matrix.Rotation(s * math.pi / 2, 4, "Y"))
    wide = 0.132
    line = [Vector((0, y, z)) for y, z in ((-0.062, top + 0.200), (-0.060, top + 0.300), (-0.074, top + 0.362), (-0.110, top + 0.392), (-0.155, top + 0.384), (-0.196, top + 0.335),
                                           (-0.222, top + 0.250), (-0.232, top + 0.150), (-0.236, top + 0.040), (-0.230, top - 0.050), (-0.246, top - 0.105), (-0.285, top - 0.130))]
    places = [(s * wide, p.y, p.z) for p in line for s in (-1, 1)]
    count = len(line)
    ahead = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(count - 1)]
    still.add(places, [f[::-1] for f in ahead], "paper")
    still.add([(x, y + 0.0015, z - 0.0015) for x, y, z in places], ahead, "paper")
    # The lines on it: what is asked stands to the left, what is answered further in.
    far = [0.0]
    for a, b in zip(line, line[1:]):
        far.append(far[-1] + (b - a).length)

    def on(at):
        i = next(i for i in range(1, count) if far[i] >= at) - 1
        way = (line[i + 1] - line[i]).normalized()
        return line[i] + way * (at - far[i]), way

    for k, (start, words) in enumerate(((-0.108, (0.050, 0.034, 0.062)), (-0.060, (0.036, 0.070)), (-0.060, (0.058, 0.024, 0.040)), (-0.108, (0.044, 0.060)), (-0.060, (0.090,)),
                                        (-0.108, (0.030, 0.054, 0.040)), (-0.060, (0.048, 0.048)), (-0.108, (0.070, 0.030)), (-0.060, (0.040,)))):
        place, way = on(0.275 + 0.040 * k)
        out = Vector((0, -way.z, way.y)) if way.z < 0 else Vector((0, way.z, -way.y))
        out = out if out.y < 0 else -out
        turn = Matrix((Vector((1, 0, 0)), out, -way)).transposed().to_4x4()
        x = start
        for long in words:
            still.add(*block((long, 0.0030, 0.0105), (x + long / 2, 0.0010, 0)), "ink" if start < -0.1 else "ribbon", Matrix.Translation(place) @ turn)
            x += long + 0.012
    objects = [still.built(38)]
    kit.opened(objects, far=0.07)
    kit.told("teleprinter", objects, "teleprinter")
