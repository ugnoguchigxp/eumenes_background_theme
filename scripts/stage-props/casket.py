"""A casket upon its stand, for something to be found in: of gold, of silver or of lead. The lid turns on the side of
those who watch. What it says is on a plate on the stand, in signs that nobody can read."""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, block, boxy, lathe, rings, spiral, tube

WIDE, DEEP = 0.50, 0.30
STAND, FEET, SIDE = 0.40, 0.03, 0.20
FOOT = STAND + FEET
RIM = FOOT + SIDE


def stand(part, cloth, plate):
    """A baluster of stone with a slab on it, and a cloth over that with a tassel at each corner."""
    part.add(*boxy([(0, 0.36, 0.27), (0.028, 0.36, 0.27), (0.040, 0.325, 0.235), (0.052, 0.30, 0.21)], r=0.012, seg=2), "stone")
    turned = [(0.088, 0.050), (0.092, 0.066), (0.066, 0.082), (0.052, 0.098), (0.074, 0.140), (0.088, 0.180), (0.080, 0.225),
              (0.056, 0.275), (0.050, 0.300), (0.072, 0.314), (0.076, 0.328)]
    part.add(*lathe(turned, 16, False, False), "stone")
    slab = STAND - 0.006
    part.add(*boxy([(0.326, 0.40, 0.25), (0.340, 0.47, 0.31), (0.350, 0.50, 0.33), (slab, 0.50, 0.33)], r=0.012, seg=2), "stone")
    # The cloth lies on the slab and falls over it before and behind, longest in the middle.
    n = 12
    for s in (-1, 1):
        top, low = [], []
        for i in range(n + 1):
            x = (i / n - 0.5) * 0.34
            fold = 0.0035 * math.sin(i * 1.9)
            fall = 0.085 + 0.035 * (1 - abs(2 * i / n - 1))
            top.append((x, s * 0.1665, STAND))
            low.append((x, s * (0.1725 + fold), STAND - fall))
        middle = [(x, s * 0.1705, STAND - 0.006) for x, _, _ in top]
        places = top + middle + low
        faces = []
        for row in range(2):
            for i in range(n):
                a = row * (n + 1) + i
                quad = (a, a + n + 1, a + n + 2, a + 1)
                faces.append(quad if s < 0 else quad[::-1])
        part.add(places, faces, cloth)
        inner = [(x, y - s * 0.002, z) for x, y, z in places]
        part.add(inner, [f[::-1] for f in faces], cloth)
        for i in (0, n // 2, n):
            x, y, z = low[i]
            part.add(*lathe([(0.001, -0.034), (0.009, -0.032), (0.006, -0.010), (0.008, -0.004), (0.002, 0.004)], 8), plate, Matrix.Translation((x, y, z)))
    part.add([(-0.17, -0.1665, STAND), (0.17, -0.1665, STAND), (0.17, 0.1665, STAND), (-0.17, 0.1665, STAND)], [(0, 1, 2, 3)], cloth)
    # What it says of itself, on the cloth: a plate with lines of signs.
    front = -0.1815
    part.add(*block((0.150, 0.007, 0.052), (0, front, STAND - 0.050), 0.003), plate)
    for row, signs in enumerate(((0.012, 0.022, 0.009, 0.017, 0.012, 0.020), (0.020, 0.010, 0.016, 0.024, 0.010))):
        x = -(sum(signs) + 0.006 * (len(signs) - 1)) / 2
        for long in signs:
            part.add(*block((long, 0.003, 0.0055), (x + long / 2, front - 0.0045, STAND - 0.041 - 0.018 * row)), plate + "-deep")
            x += long + 0.006


def lined(part, rows, of, r):
    """The inside of a hollow: rows from its rim inward, seen from within."""
    places, faces = boxy(rows, r=r, seg=4, low=False, high=True)
    part.add(places, [f[::-1] for f in faces] if rows[0][0] < rows[-1][0] else faces, of)


def beads(part, z, w, d, r, of, apart, size):
    """A string of beads round a box."""
    line = kit.rounded(w, d, r, 5)
    far = [0.0]
    for i, (x, y) in enumerate(line):
        u, v = line[(i + 1) % len(line)]
        far.append(far[-1] + math.hypot(u - x, v - y))
    many = round(far[-1] / apart)
    for k in range(many):
        at = far[-1] * k / many
        i = next(i for i in range(len(line)) if far[i + 1] >= at)
        t = (at - far[i]) / max(1e-9, far[i + 1] - far[i])
        (x, y), (u, v) = line[i], line[(i + 1) % len(line)]
        part.add(*ball(size, (x + (u - x) * t, y + (v - y) * t, z), n=4, m=3), of)


def on_front(x, z, y, s=-1):
    """From the plane of x and z to a face of the box, before (-1) or behind (1)."""
    return Matrix.Translation((x, y * -s if s > 0 else y, z)) @ (Matrix() if s < 0 else Matrix.Rotation(math.pi, 4, "Z"))


def gold(still, lid):
    metal, deep = "gold", "gold-deep"
    z = FOOT
    outer = [(0, 0.500, 0.300), (0.012, 0.500, 0.300), (0.020, 0.480, 0.280), (0.028, 0.466, 0.266), (0.055, 0.480, 0.280), (0.095, 0.488, 0.288),
             (0.135, 0.480, 0.280), (0.165, 0.462, 0.262), (0.174, 0.476, 0.276), (0.186, 0.494, 0.294), (SIDE, 0.494, 0.294)]
    still.add(*boxy([(z + h, w, d) for h, w, d in outer], r=0.035, seg=4, high=False), metal)
    still.add(*rim(RIM, (0.494, 0.294), (0.452, 0.252), 0.035), metal)
    lined(still, [(RIM, 0.452, 0.252), (FOOT + 0.03, 0.445, 0.245), (FOOT + 0.016, 0.42, 0.22)], "velvet-wine", 0.03)
    beads(still, z + 0.181, 0.494, 0.294, 0.035, deep, 0.030, 0.0062)
    for x in (-1, 1):
        for y in (-1, 1):
            foot = Matrix.Translation((x * 0.215, y * 0.115, STAND)) @ Matrix.Rotation(math.atan2(y, x), 4, "Z")
            still.add(*ball(0.026, (0, 0, 0.018), (1.25, 1, 0.75), 8, 5), metal, foot)
            for t in (-1, 0, 1):
                still.add(*ball(0.010, (0.028, t * 0.013, 0.009), (1.3, 0.8, 0.9), 5, 3), metal, foot)
    # On either long side a stone in the middle, and scrolls that roll away from it.
    for s in (-1, 1):
        face = on_front(0, z + 0.095, -0.1455, s)
        still.add(*ball(0.030, scale=(1.05, 0.42, 0.80), n=12, m=6), "garnet", face)
        ring = [(0.038 * math.cos(a), 0, 0.030 * math.sin(a)) for a in (2 * math.pi * i / 18 for i in range(18))]
        still.add(*tube(ring, 0.0048, 5, True), deep, face)
        for x in (-1, 1):
            for up in (-1, 1):
                mirror = face @ Matrix.Diagonal((x, 1, up, 1)) @ Matrix.Translation((0.044, 0.002, 0.005))
                still.add(*scroll(0.038, 1.5, 0.0072), deep, mirror)
                still.add(*scroll(0.030, 1.4, 0.0062), deep, mirror @ Matrix.Translation((0.079, 0, 0.003)))
                still.add(*ball(0.0085, (0.152, 0, 0.012), (1, 0.6, 1), 6, 4), deep, mirror)
    dome = [(0, 0.500, 0.300), (0.014, 0.500, 0.300), (0.022, 0.482, 0.282), (0.045, 0.470, 0.270), (0.075, 0.432, 0.236), (0.102, 0.368, 0.184),
            (0.124, 0.270, 0.112), (0.134, 0.190, 0.060)]
    lid.add(*boxy([(RIM + h, w, d) for h, w, d in dome], r=0.035, seg=4, low=False), metal)
    lid.add(*under(RIM, (0.500, 0.300), (0.452, 0.252), 0.035), metal)
    lined(lid, [(RIM, 0.452, 0.252), (RIM + 0.035, 0.444, 0.244), (RIM + 0.070, 0.400, 0.205), (RIM + 0.098, 0.330, 0.150), (RIM + 0.118, 0.220, 0.075)], "velvet-wine", 0.03)
    beads(lid, RIM + 0.007, 0.502, 0.302, 0.035, deep, 0.030, 0.0058)
    for x in (-0.150, -0.052, 0.052, 0.150):
        rib = [(x * (0.62 + 0.38 * w / 0.5), s * d / 2, RIM + h + 0.001) for s, rows in ((-1, dome[2:]), (1, dome[:1:-1])) for h, w, d in rows]
        lid.add(*tube(rib, 0.0062, 5), deep)
    lid.add(*lathe([(0.030, 0.130), (0.032, 0.138), (0.016, 0.146), (0.013, 0.152), (0.024, 0.162), (0.027, 0.174), (0.020, 0.186), (0.007, 0.193), (0.006, 0.199), (0.001, 0.203)], 14), metal, Matrix.Translation((0, 0, RIM)))


def scroll(r, turns, thick):
    line = spiral(r, turns)
    return tube(line, [thick * (0.45 + 0.75 * math.sin(math.pi * min(1, 0.12 + i / len(line)))) for i in range(len(line))], 5)


def rim(z, out, within, r):
    """The edge of a hollow, seen from above."""
    a, b = (kit.rounded(*it, r - i * 0.005, 4) for i, it in enumerate((out, within)))
    return rings([[(x, y, z) for x, y in a], [(x, y, z) for x, y in b]], False, False)


def under(z, out, within, r):
    """And that of a lid, seen from below."""
    places, faces = rim(z, out, within, r)
    return places, [f[::-1] for f in faces]


def silver(still, lid):
    metal, deep = "silver", "silver-deep"
    z = FOOT
    still.add(*boxy([(z, 0.500, 0.300), (z + 0.012, 0.500, 0.300), (z + 0.022, 0.478, 0.278), (z + 0.030, 0.470, 0.270)], r=0.016, seg=3, high=False), metal)
    still.add(*boxy([(z + 0.030, 0.470, 0.270), (z + 0.168, 0.470, 0.270)], r=0.016, seg=3, low=False, high=False), metal)
    still.add(*boxy([(z + 0.168, 0.470, 0.270), (z + 0.176, 0.484, 0.284), (z + 0.188, 0.494, 0.294), (RIM, 0.494, 0.294)], r=0.016, seg=3, low=False, high=False), metal)
    still.add(*rim(RIM, (0.494, 0.294), (0.452, 0.252), 0.016), metal)
    lined(still, [(RIM, 0.452, 0.252), (FOOT + 0.03, 0.445, 0.245), (FOOT + 0.016, 0.42, 0.22)], "velvet-navy", 0.012)
    # Slender columns stand round it, and between them it is deeper.
    for s in (-1, 1):
        for i in range(11):
            x = (i - 5) * 0.0425
            if abs(x) < 0.07:
                continue
            still.add(*lathe([(0.0085, 0.030), (0.0062, 0.042), (0.0070, 0.100), (0.0058, 0.156), (0.0088, 0.169)], 6), metal, Matrix.Translation((x, s * 0.1385, z)))
        for i in range(5):
            y = (i - 2) * 0.052
            still.add(*lathe([(0.0085, 0.030), (0.0062, 0.042), (0.0070, 0.100), (0.0058, 0.156), (0.0088, 0.169)], 6), metal, Matrix.Translation((s * 0.2385, y, z)))
        # A moon on its shield.
        face = on_front(0, z + 0.099, -0.1375, s)
        still.add(*lathe([(0.056, 0), (0.058, 0.004), (0.052, 0.008), (0.048, 0.006)], 22), metal, face @ Matrix.Rotation(math.pi / 2, 4, "X"))
        moon = []
        for i in range(17):
            a = math.radians(50 + 260 * i / 16)
            moon.append((0.028 * math.cos(a), -0.0085, 0.028 * math.sin(a)))
        still.add(*tube(moon, [0.0012 + 0.0085 * math.sin(math.pi * i / 16) for i in range(17)], 6), deep, face)
        for a, r in ((20, 0.022), (-28, 0.020), (0, 0.004)):
            still.add(*ball(0.0042, (r * math.cos(math.radians(a)) + 0.004, -0.009, r * math.sin(math.radians(a))), n=6, m=4), deep, face)
    for x in (-1, 1):
        for y in (-1, 1):
            still.add(*lathe([(0.012, 0), (0.020, 0.008), (0.014, 0.020), (0.022, 0.030)], 10), metal, Matrix.Translation((x * 0.222, y * 0.122, STAND)))
    hip = [(0, 0.500, 0.300), (0.018, 0.500, 0.300), (0.026, 0.480, 0.280), (0.034, 0.470, 0.270), (0.112, 0.330, 0.130), (0.118, 0.336, 0.136), (0.126, 0.336, 0.136), (0.132, 0.320, 0.120)]
    lid.add(*boxy([(RIM + h, w, d) for h, w, d in hip], r=0.012, seg=2, low=False), metal)
    lid.add(*under(RIM, (0.500, 0.300), (0.452, 0.252), 0.016), metal)
    lined(lid, [(RIM, 0.452, 0.252), (RIM + 0.030, 0.444, 0.244), (RIM + 0.104, 0.318, 0.118)], "velvet-navy", 0.010)
    beads(lid, RIM + 0.009, 0.503, 0.303, 0.014, metal, 0.029, 0.0060)
    for s in (-1, 1):
        for x in (-1, 0, 1):
            low = Vector((x * 0.150, s * 0.137, RIM + 0.036))
            high = Vector((x * 0.108, s * 0.068, RIM + 0.111))
            lid.add(*tube([low, high], 0.0050, 6), deep)
    lid.add(*lathe([(0.012, 0.132), (0.013, 0.150), (0.008, 0.156)], 10), metal, Matrix.Translation((-0.05, 0, RIM)))
    lid.add(*lathe([(0.012, 0.132), (0.013, 0.150), (0.008, 0.156)], 10), metal, Matrix.Translation((0.05, 0, RIM)))
    grip = [(0.05 * math.cos(a), 0, RIM + 0.154 + 0.030 * math.sin(a)) for a in (math.pi * i / 14 for i in range(15))]
    lid.add(*tube(grip, 0.0065, 8), metal)


def lead(still, lid):
    metal, deep = "lead", "lead-deep"
    z = FOOT
    still.add(*boxy([(z, 0.496, 0.296), (z + 0.022, 0.496, 0.296), (z + 0.030, 0.478, 0.278), (RIM, 0.478, 0.278)], r=0.006, seg=2, high=False), metal)
    still.add(*rim(RIM, (0.478, 0.278), (0.440, 0.240), 0.007), metal)
    lined(still, [(RIM, 0.440, 0.240), (FOOT + 0.016, 0.440, 0.240)], "velvet-moss", 0.006)
    for x in (-0.150, 0.150):
        for s in (-1, 1):
            still.add(*block((0.036, 0.008, SIDE - 0.024), (x, s * 0.1415, z + 0.022 + (SIDE - 0.024) / 2), 0.0025), deep)
            for h in (0.050, 0.100, 0.150):
                still.add(*ball(0.0075, (x, s * 0.1455, z + h), (1, 0.7, 1), 7, 4), metal)
    for x in (-1, 1):
        for y in (-1, 1):
            still.add(*block((0.070, 0.050, FEET + 0.004), (x * 0.200, y * 0.115, STAND + FEET / 2), 0.004), deep)
        hold = [(x * (0.240 + 0.030 * math.sin(a)), 0.055 * math.cos(a), z + 0.120 - 0.022 * math.sin(a)) for a in (math.pi * i / 10 for i in range(11))]
        still.add(*tube(hold, 0.0070, 7), deep)
    # As a coffin is: it grows narrower towards its flat top.
    tall = [(0, 0.500, 0.300), (0.044, 0.500, 0.300), (0.118, 0.396, 0.196), (0.132, 0.396, 0.196), (0.136, 0.388, 0.188)]
    lid.add(*boxy([(RIM + h, w, d) for h, w, d in tall], r=0.006, seg=2, low=False), metal)
    lid.add(*under(RIM, (0.500, 0.300), (0.440, 0.240), 0.007), metal)
    lined(lid, [(RIM, 0.440, 0.240), (RIM + 0.036, 0.440, 0.240), (RIM + 0.110, 0.370, 0.170)], "velvet-moss", 0.006)
    for x in (-0.150, 0.150):
        q = x * 0.86
        strap = [(-0.1525, 0.004), (-0.1525, 0.046), (-0.1005, 0.120), (-0.1005, 0.1385), (0.1005, 0.1385), (0.1005, 0.120), (0.1525, 0.046), (0.1525, 0.004)]
        wide = 0.018
        a = [(q - wide, y, RIM + h) for y, h in strap]
        b = [(q + wide, y, RIM + h) for y, h in strap]
        faces = [(i, i + 1, len(strap) + i + 1, len(strap) + i) for i in range(len(strap) - 1)]
        inner = [(p[0], p[1] * 0.965, p[2] - 0.004) for p in a + b]
        n = len(strap)
        lid.add(a + b, [f[::-1] for f in faces], deep)
        lid.add(a + [inner[i] for i in range(n)], [(i, n + i, n + i + 1, i + 1) for i in range(n - 1)], deep)
        lid.add(b + [inner[n + i] for i in range(n)], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], deep)
        for y, h in ((-0.1545, 0.025), (0.1545, 0.025), (-0.050, 0.139), (0.050, 0.139)):
            lid.add(*ball(0.0075, (q, y, RIM + h), n=7, m=4), metal)
    lid.add(*block((0.110, 0.012, 0.014), (0, 0, RIM + 0.154), 0.004), deep)
    for x in (-0.044, 0.044):
        lid.add(*block((0.014, 0.012, 0.016), (x, 0, RIM + 0.142), 0.002), deep)


def built(of):
    kit.fresh()
    still, lid = Part("still"), Part("lid")
    cloth, plate, make = {"gold": ("velvet-wine", "gold", gold), "silver": ("velvet-navy", "silver", silver), "lead": ("velvet-moss", "lead", lead)}[of]
    stand(still, cloth, plate)
    make(still, lid)
    objects = [still.built(62), lid.built(62)]
    kit.opened(objects)
    kit.told(f"casket-{of}", objects, f"casket-{of}")
