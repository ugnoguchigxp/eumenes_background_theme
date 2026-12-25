"""A bicycle on its stand, a gas mask hung on its bar, its chain come off and hanging down. Half turned to those who
watch, its front to their right."""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, block, boxy, lathe, rings, tube

WHEEL = 0.305
REAR, FRONT = (-0.475, 0.325), (0.485, 0.305)
CRANK, SEAT = (-0.055, 0.275), (-0.205, 0.735)
HIGH, LOW = (0.300, 0.775), (0.335, 0.640)
FRAME, METAL, DARK = "enamel-green", "steel", "rubber"


def flat(x_z, y=0.0):
    return (x_z[0], y, x_z[1])


def ring(at, r, n):
    return [(at[0] + r * math.cos(a), 0, at[1] + r * math.sin(a)) for a in (2 * math.pi * i / n for i in range(n))]


def wheel(part, at, to):
    part.add(*tube(ring(at, WHEEL - 0.017, 32), 0.017, 6, True), DARK, to)
    part.add(*tube(ring(at, WHEEL - 0.038, 32), 0.007, 4, True), METAL, to)
    part.add(*lathe([(0.012, -0.045), (0.020, -0.038), (0.012, -0.030), (0.012, 0.030), (0.020, 0.038), (0.012, 0.045)], 8),
             METAL, to @ Matrix.Translation(flat(at)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
    for i in range(14):
        a = 2 * math.pi * i / 14 + 0.1
        s = 0.026 * (1 if i % 2 else -1)
        part.add(*tube([(at[0] + 0.018 * math.cos(a), s, at[1] + 0.018 * math.sin(a)), (at[0] + 0.265 * math.cos(a), 0, at[1] + 0.265 * math.sin(a))], 0.0016, 3), METAL, to)


def guard(part, at, start, end, to):
    """A band over a wheel, from one angle to another."""
    n = 14
    r = WHEEL + 0.014
    loops = []
    for i in range(n + 1):
        a = math.radians(start + (end - start) * i / n)
        c, s = math.cos(a), math.sin(a)
        loops.append([(at[0] + q * c, y, at[1] + q * s) for q, y in ((r - 0.008, -0.029), (r + 0.004, -0.018), (r + 0.004, 0.018), (r - 0.008, 0.029), (r - 0.002, 0.016), (r - 0.002, -0.016))])
    places, faces = rings(loops)
    part.add(places, faces, FRAME, to)


def mask(part, to):
    """Two round eyes, a snout with a tin before it, and straps over the bar."""
    part.add(*ball(0.1, scale=(0.78, 0.55, 1.05), n=14, m=9), DARK, to)
    face = to @ Matrix.Rotation(math.pi / 2, 4, "X")
    for s in (-1, 1):
        eye = to @ Matrix.Translation((s * 0.036, -0.040, 0.022)) @ Matrix.Rotation(math.radians(s * 14), 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "X")
        part.add(*lathe([(0.031, 0), (0.034, 0.006), (0.034, 0.013), (0.027, 0.015)], 14, False, False), "steel", eye)
        part.add(*lathe([(0.027, 0.014), (0.016, 0.019), (0.004, 0.020)], 14, False, True), "glass", eye)
    tin = to @ Matrix.Translation((0, -0.036, -0.056)) @ Matrix.Rotation(math.radians(62), 4, "X")
    part.add(*lathe([(0.026, 0), (0.026, 0.026), (0.040, 0.030), (0.041, 0.036), (0.038, 0.040), (0.038, 0.072), (0.041, 0.076), (0.040, 0.082), (0.022, 0.084)], 14), "olive", tin)
    for s in (-1, 1):
        part.add(*tube([(s * 0.066, 0.004, 0.050), (s * 0.052, 0.018, 0.120), (s * 0.030, 0.040, 0.158), (s * 0.010, 0.052, 0.120)], 0.0065, 5), "strap", to)
    return face


def built():
    kit.fresh()
    still = Part("still")
    turned = Matrix.Rotation(math.radians(-11), 4, "Z")
    # The front of it is steered a little towards those who watch.
    axis = Vector((HIGH[0] - LOW[0], 0, HIGH[1] - LOW[1])).normalized()
    hub = Matrix.Translation(flat(LOW))
    steer = turned @ hub @ Matrix.Rotation(math.radians(-13), 4, axis) @ hub.inverted()
    wheel(still, REAR, turned)
    wheel(still, FRONT, steer)
    guard(still, REAR, 12, 190, turned)
    guard(still, FRONT, 52, 176, steer)
    rod = lambda a, b, r, to=turned, ya=0.0, yb=0.0: still.add(*tube([flat(a, ya), flat(b, yb)], r, 8), FRAME, to)
    rod(CRANK, SEAT, 0.0155)
    rod(SEAT, HIGH, 0.0145)
    rod(CRANK, LOW, 0.0165)
    rod((LOW[0] + 0.004, LOW[1] - 0.012), (HIGH[0] - 0.004, HIGH[1] + 0.014), 0.021)
    for s in (-1, 1):
        rod(CRANK, REAR, 0.0095, turned, s * 0.030, s * 0.048)
        rod(SEAT, REAR, 0.0085, turned, s * 0.016, s * 0.048)
        still.add(*tube([flat(LOW, s * 0.020), (LOW[0] + 0.030, s * 0.046, LOW[1] - 0.085), (FRONT[0] - 0.050, s * 0.048, FRONT[1] + 0.110), flat(FRONT, s * 0.048)], [0.012, 0.012, 0.010, 0.008], 7), FRAME, steer)
        # What it stands on: two legs from the hub behind.
        still.add(*tube([flat(REAR, s * 0.052), (REAR[0] - 0.045, s * 0.095, 0.010), (REAR[0] + 0.030, s * 0.100, 0.007)], 0.0075, 5), "iron", turned)
    # Saddle, bar, grips and bell.
    still.add(*tube([flat(SEAT), (SEAT[0] - 0.026, 0, SEAT[1] + 0.085)], 0.0115, 7), METAL, turned)
    seat = turned @ Matrix.Translation((SEAT[0] - 0.040, 0, SEAT[1] + 0.105))
    outline = [(-0.105, 0.0), (-0.090, 0.072), (-0.040, 0.082), (0.010, 0.040), (0.110, 0.020), (0.135, 0.0)]
    whole = outline + [(x, -y) for x, y in reversed(outline[1:-1])]
    loops = [[(x * k, y * k, z + (0.010 if x < -0.05 else 0.0)) for x, y in reversed(whole)] for z, k in ((-0.026, 0.94), (-0.010, 1.0), (0.012, 0.95), (0.020, 0.80))]
    still.add(*rings(loops), "walnut", seat)
    stem = Vector(flat(HIGH)) + axis * 0.075
    still.add(*tube([flat(HIGH), stem], 0.0115, 7), METAL, steer)
    for s in (-1, 1):
        bar = [stem, stem + Vector((0.020, s * 0.090, 0.022)), stem + Vector((0.000, s * 0.180, 0.030)), stem + Vector((-0.095, s * 0.212, 0.018))]
        still.add(*tube(bar, 0.0095, 7), METAL, steer)
        still.add(*tube([bar[-1], bar[-1] + Vector((-0.090, s * 0.006, -0.012))], 0.0150, 8), DARK, steer)
    lamp = steer @ Matrix.Translation((HIGH[0] + 0.062, 0, HIGH[1] - 0.010)) @ Matrix.Rotation(math.pi / 2, 4, "Y")
    still.add(*lathe([(0.018, -0.030), (0.036, -0.004), (0.041, 0.020), (0.037, 0.024)], 12, True, False), METAL, lamp)
    still.add(*lathe([(0.037, 0.022), (0.004, 0.030)], 12, False, True), "glass", lamp)
    # The wheel that the feet turn, and the chain that should be on it.
    for a in range(5):
        t = 2 * math.pi * a / 5
        still.add(*tube([(CRANK[0], -0.040, CRANK[1]), (CRANK[0] + 0.080 * math.cos(t), -0.040, CRANK[1] + 0.080 * math.sin(t))], 0.0055, 4), METAL, turned)
    teeth = [(CRANK[0] + 0.086 * math.cos(a), -0.040, CRANK[1] + 0.086 * math.sin(a)) for a in (2 * math.pi * i / 22 for i in range(22))]
    still.add(*tube(teeth, 0.0075, 4, True), METAL, turned)
    for s in (-1, 1):
        a = math.radians(-28 if s < 0 else 152)
        end = (CRANK[0] + 0.150 * math.cos(a), s * 0.058, CRANK[1] + 0.150 * math.sin(a))
        still.add(*tube([(CRANK[0], s * 0.052, CRANK[1]), end], 0.0085, 6), METAL, turned)
        still.add(*block((0.085, 0.070, 0.022), (end[0], s * 0.102, end[2]), 0.005), DARK, turned)
    line = [(REAR[0] + 0.040, REAR[1] + 0.012), (REAR[0], REAR[1] + 0.044), (REAR[0] - 0.040, REAR[1] + 0.006), (REAR[0] - 0.018, REAR[1] - 0.060), (REAR[0] + 0.060, 0.150),
            (REAR[0] + 0.160, 0.058), (REAR[0] + 0.270, 0.018), (REAR[0] + 0.375, 0.016), (REAR[0] + 0.440, 0.046), (REAR[0] + 0.410, 0.088), (REAR[0] + 0.330, 0.070),
            (REAR[0] + 0.230, 0.098), (REAR[0] + 0.130, 0.205)]
    links = []
    for i, a in enumerate(line):
        before, b, after = line[i - 1], line[(i + 1) % len(line)], line[(i + 2) % len(line)]
        for k in range(4):
            t = k / 4
            links.append(tuple(0.5 * (2 * p + (q - o) * t + (2 * o - 5 * p + 4 * q - u) * t * t + (3 * p - o - 3 * q + u) * t ** 3) for o, p, q, u in zip(before, a, b, after)))
    still.add(*tube([(x, -0.046 - 0.012 * (z < 0.08), z) for x, z in links], [0.0085 if i % 2 else 0.0055 for i in range(len(links))], 5, True), "iron", turned)
    # It hangs from the grip that is nearer to those who watch.
    mask(still, steer @ Matrix.Translation((HIGH[0] + 0.012, -0.200, HIGH[1] - 0.060)) @ Matrix.Rotation(math.radians(16), 4, "Z") @ Matrix.Scale(1.18, 4))
    objects = [still.built(50)]
    kit.opened(objects, far=0.06)
    kit.told("bicycle", objects, "bicycle")
