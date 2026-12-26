"""A cat and an iron stove. It sits on it, and it is hot (`sits`); it is in the air above it with all its hair on end
(`leaps`); the stove has long been cold, and the cat stays on a stool and turns its back on it (`shuns`);
or it has tried it once more, and sleeps on it (`rests`)."""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, block, curve, lathe, tube

STOVE = 0.26
STOOL = 0.36
FUR, PALE = "roast", "bone"


def turned(x=0, y=0, z=0):
    return Matrix.Rotation(math.radians(z), 4, "Z") @ Matrix.Rotation(math.radians(y), 4, "Y") @ Matrix.Rotation(math.radians(x), 4, "X")


def stove(part, hot):
    to = Matrix.Translation((STOVE, 0.02, 0))
    glow = "lantern" if hot else "iron"
    part.add(*lathe([(0.17, 0.10), (0.24, 0.13), (0.255, 0.17)], 18, True, False), "ink", to)
    part.add(*lathe([(0.255, 0.17), (0.290, 0.30), (0.290, 0.42), (0.255, 0.55)], 18, False, False), "ink", to)
    part.add(*lathe([(0.265, 0.55), (0.275, 0.57), (0.275, 0.595), (0.265, 0.61)], 18, True, False), glow, to)
    part.add(*lathe([(0.265, 0.61), (0.19, 0.612), (0.01, 0.612)], 18, False, True), glow, to)
    for a in (45, 135, 225, 315):
        x, y = 0.19 * math.cos(math.radians(a)), 0.19 * math.sin(math.radians(a))
        part.add(*tube([(x, y, 0.14), (x * 1.25, y * 1.25, 0.06), (x * 1.35, y * 1.35, 0.010)], [0.030, 0.022, 0.028], 6), "ink", to)
    part.add(*block((0.230, 0.035, 0.190), (0, -0.283, 0.355), 0.010), "iron", to)
    for i in range(3):
        part.add(*block((0.160, 0.012, 0.026), (0, -0.303, 0.305 + 0.050 * i), 0.004), "lamp-pale" if hot else "hollow", to)
    part.add(*tube([(0.125, -0.300, 0.33), (0.150, -0.322, 0.355), (0.125, -0.300, 0.38)], 0.009, 5), "brass", to)
    pipe = [(0, 0.17, 0.59), (0, 0.17, 1.66)]
    part.add(*tube(pipe, 0.055, 10), "ink", to)
    for z in (0.86, 1.30):
        part.add(*lathe([(0.055, 0), (0.066, 0.006), (0.066, 0.026), (0.055, 0.032)], 10, False, False), "iron", to @ Matrix.Translation((0, 0.17, z)))


def face(part, to, wide, shut=False):
    """A cat's head about its middle, that looks to the front."""
    part.add(*ball(0.095, (0, 0, 0), (1.08, 0.95, 0.92), 12, 8), FUR, to)
    part.add(*ball(0.044, (0, -0.070, -0.026), (1.25, 0.95, 0.82), 9, 6), PALE, to)
    part.add(*ball(0.012, (0, -0.113, -0.010), (1.3, 0.8, 0.9), 6, 4), "blush", to)
    for s in (-1, 1):
        ear = to @ Matrix.Translation((s * 0.062, 0.005, 0.062)) @ turned(0, s * 20, 45)
        part.add(*lathe([(0.044, 0), (0.026, 0.045), (0.003, 0.095)], 4, True, True), FUR, ear)
        r = 0.034 if wide else 0.025
        if shut:
            part.add(*tube([(s * 0.018, -0.088, 0.018), (s * 0.038, -0.090, 0.010), (s * 0.060, -0.078, 0.018)], 0.0055, 5), "ink", to)
        else:
            part.add(*ball(r, (s * 0.040, -0.068, 0.020), (1, 0.75, 1), 10, 7), "enamel-white", to)
            part.add(*ball(r * (0.40 if wide else 0.62), (s * 0.040, -0.068 - r * 0.60, 0.020), (0.8, 0.6, 1.1), 7, 5), "ink", to)
        for k in (-1, 1):
            part.add(*tube([(s * 0.045, -0.092, -0.026), (s * 0.135, -0.090, -0.026 + k * 0.020)], 0.0028, 4), "enamel-white", to)
    if wide:
        part.add(*ball(0.024, (0, -0.098, -0.052), (0.9, 0.7, 1.1), 8, 5), "garnet", to)


def seated(part, to, shut, tail):
    """A cat that sits upright, its front legs before it."""
    part.add(*lathe([(0.075, 0), (0.125, 0.030), (0.132, 0.085), (0.108, 0.170), (0.080, 0.240), (0.060, 0.290)], 14, True, True), FUR, to)
    part.add(*ball(0.070, (0, -0.062, 0.165), (0.80, 0.62, 1.35), 9, 6), PALE, to)
    for s in (-1, 1):
        part.add(*tube([(s * 0.045, -0.070, 0.180), (s * 0.046, -0.112, 0.090), (s * 0.046, -0.122, 0.022)], [0.034, 0.027, 0.025], 7), FUR, to)
        part.add(*ball(0.030, (s * 0.046, -0.138, 0.018), (0.95, 1.25, 0.62), 8, 5), PALE, to)
    part.add(*tube(curve(tail, 4), [0.030 - 0.010 * i / (4 * (len(tail) - 1)) for i in range(4 * (len(tail) - 1) + 1)], 8), FUR, to)
    face(part, to @ Matrix.Translation((0, -0.030, 0.365)), False, shut)


def built(how):
    kit.fresh()
    still = Part("still")
    # The plate that keeps the floor from burning.
    still.add(*block((1.30, 0.84, 0.014), (0, -0.02, 0.007), 0.004), "stone")
    stove(still, how in ("sits", "leaps"))
    if how == "sits":
        to = Matrix.Translation((STOVE, -0.045, 0.612)) @ Matrix.Scale(1.15, 4)
        seated(still, to, True, [(0.09, 0.06, 0.03), (0.17, 0.02, 0.02), (0.20, -0.09, -0.03), (0.215, -0.14, -0.12)])
    elif how == "leaps":
        to = Matrix.Translation((STOVE - 0.12, -0.16, 1.16)) @ turned(0, 0, -34) @ Matrix.Scale(1.25, 4)
        still.add(*ball(0.110, (0, 0.10, 0.0), (0.95, 1.75, 0.95), 12, 8), FUR, to)
        still.add(*ball(0.080, (0, 0.06, -0.042), (0.85, 1.75, 0.80), 10, 6), PALE, to)
        # Its back is bent up, and every hair on it stands.
        for i in range(9):
            for k in range(-2, 3):
                y, a = -0.06 + i * 0.040, k * 0.42
                n = Vector((math.sin(a), 0.10 * (i - 4) / 4, math.cos(a)))
                root = Vector((0, y, 0)) + Vector((n.x * 0.090, 0, n.z * 0.090))
                still.add(*lathe([(0.022, 0), (0.003, 0.075)], 4, False, True), FUR, to @ Matrix.Translation(root) @ n.to_track_quat("Z", "Y").to_matrix().to_4x4())
        for s in (-1, 1):
            for y, reach in ((-0.03, -0.12), (0.22, 0.13)):
                still.add(*tube([(s * 0.065, y, -0.03), (s * 0.155, y + reach * 0.6, -0.045), (s * 0.235, y + reach, -0.105)], [0.036, 0.029, 0.026], 7), FUR, to)
                still.add(*ball(0.032, (s * 0.243, y + reach - 0.010, -0.112), (1.1, 1.1, 0.8), 8, 5), PALE, to)
        still.add(*tube([(0, 0.26, 0.03), (0, 0.32, 0.12), (0.01, 0.33, 0.24), (0, 0.31, 0.35)], [0.034, 0.052, 0.050, 0.010], 8), FUR, to)
        for i in range(5):
            for k in range(6):
                a = 2 * math.pi * k / 6 + i
                n = Vector((math.cos(a), math.sin(a), 0.5))
                still.add(*lathe([(0.018, 0), (0.002, 0.055)], 4, False, True), FUR, to @ Matrix.Translation(Vector((0.005, 0.325, 0.10 + i * 0.050)) + n * 0.035) @ n.to_track_quat("Z", "Y").to_matrix().to_4x4())
        face(still, to @ Matrix.Translation((0, -0.140, 0.075)) @ turned(6), True)
        # What makes it jump.
        for x, y in ((-0.13, -0.10), (0.01, -0.17), (0.14, -0.08)):
            still.add(*tube([(STOVE + x + 0.018 * math.sin(i * 1.5), y, 0.635 + 0.033 * i) for i in range(8)], 0.0085, 5), "enamel-white")
    elif how == "rests":
        # Rolled up, its tail round it and its chin on its tail.
        to = Matrix.Translation((STOVE, -0.030, 0.612)) @ Matrix.Scale(1.15, 4)
        still.add(*ball(0.150, (0.015, 0.02, 0.092), (1.25, 1.0, 0.64), 14, 8), FUR, to)
        still.add(*ball(0.090, (-0.10, -0.07, 0.060), (1.1, 0.9, 0.62), 10, 6), FUR, to)
        around = [(0.185, 0.02, 0.060), (0.175, -0.10, 0.045), (0.06, -0.165, 0.040), (-0.07, -0.180, 0.036)]
        still.add(*tube(curve(around, 4), [0.034 - 0.012 * i / 12 for i in range(13)], 8), FUR, to)
        still.add(*ball(0.026, (-0.085, -0.182, 0.036), (1.3, 0.9, 0.9), 8, 5), PALE, to)
        face(still, to @ Matrix.Translation((-0.105, -0.115, 0.135)) @ turned(4, 13, 0), False, True)
    else:
        to = Matrix.Translation((-0.44, -0.05, STOOL)) @ turned(0, 0, -52) @ Matrix.Scale(1.15, 4)
        seated(still, to, True, [(0.08, 0.08, 0.03), (0.17, 0.10, 0.025), (0.24, 0.02, 0.022), (0.22, -0.09, 0.022)])
    # Its cushion, on a stool.
    seat = Matrix.Translation((-0.45, -0.05, 0))
    still.add(*lathe([(0.17, STOOL - 0.030), (0.18, STOOL - 0.018), (0.165, STOOL)], 16, True, True), "velvet-wine", seat)
    still.add(*lathe([(0.185, STOOL - 0.064), (0.190, STOOL - 0.058), (0.190, STOOL - 0.034), (0.185, STOOL - 0.030)], 16, True, True), "pine", seat)
    for a in (45, 135, 225, 315):
        x, y = 0.12 * math.cos(math.radians(a)), 0.12 * math.sin(math.radians(a))
        still.add(*tube([(x * 1.3, y * 1.3, 0.004), (x, y, STOOL - 0.06)], 0.018, 6), "pine", seat)
    objects = [still.built(40)]
    kit.opened(objects, far=0.08)
    kit.told(f"stovecat-{how}", objects, f"stovecat-{how}")
