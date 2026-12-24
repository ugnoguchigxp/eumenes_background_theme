"""The stones: schist that stands or lies, broken along its beds, and granite worn round."""
import math
import random

import numpy as np

from kit import Stuff, ink, shade
from solid import block, both, curve, either, modelled, noise, unit, without

# (Where another prop has the share of its placer's paint, these have how sharp their edges are.)
schist = ink(88, 92, 96, tint=0.55, stuff=Stuff.STONE)
granite = ink(114, 110, 102, tint=0.2, stuff=Stuff.STONE)
# How much of a stone lies in the ground.
SUNK = 0.1


def mottled(paint, seed, often=2.6, by=0.16, steps=5):
    """Broad patches, in few shades: what is finer the picture adds itself."""
    def at(p, n):
        level = float(noise(*(np.array([v]) for v in p), often, seed)[0])
        return shade(paint, 1 + by * round(level * steps) / steps)
    return at


def bedded(d, xyz, layer, thick, by, seed):
    """Weathered back bed by bed: `thick` metres to a bed, `by` how far the most."""
    x, y, z = xyz
    n = unit(layer)
    up = (x * n[0] + y * n[1] + z * n[2]) / thick + 0.35 * noise(x, y, z, 2.0, seed + 5)
    bed = np.floor(up)
    chance = np.random.default_rng(seed).random(400)
    own = chance[(bed.astype(int) + 200) % 400]
    after = chance[(bed.astype(int) + 201) % 400]
    t = np.clip((up - bed - 0.8) / 0.2, 0, 1)
    return d + by * (own + (after - own) * t)


def tall(left, right, back, front, layer, seed, corners=2.8, faces=7, beds=(0.17, 0.05), head=(1.0, 0.0, 0.02)):
    """One that stands: how far it reaches to either side and to back and front at each height (all 0 to 1 of the
    picture it is made after, the ground at 0). `head`: its top is broken off so high in the middle, falls so steeply to
    its right, and has an edge worn by so much: without that the beds would wear it to a needle."""
    x0, x1, z0, z1 = curve(left), curve(right), curve(back), curve(front)

    def solid(x, y, z):
        # (In the ground it goes on as it was, a little wider.)
        v = np.maximum(y, 0)
        out = 1 + 0.25 * np.maximum(-y, 0)
        a, b, c, d = x0(v), x1(v), z0(v), z1(v)
        hx, hz = np.maximum((b - a) / 2, 0.012) * out, np.maximum((d - c) / 2, 0.012) * out
        px, pz = np.abs(x - (a + b) / 2) / hx, np.abs(z - (c + d) / 2) / hz
        far = (px ** corners + pz ** corners) ** (1 / corners)
        return np.maximum((far - 1) * np.minimum(hx, hz), np.maximum(y - 1, -SUNK - y))
    high, falls, worn = head
    middle = (x0(high) + x1(high)) / 2
    off = lambda x, y, z: y + falls * (x - middle) + 0.25 * z - high
    return stone(solid, layer, seed, faces, beds, (-0.7, -0.12, -0.45), (0.7, 1.02, 0.45), 0.012, last=(off, worn))


def low(top, back, front, layer, seed, round_=2.6, faces=6, beds=(0.14, 0.05), side=0.0, often=2.6):
    """One that lies: how high it is, and how far it reaches to back and front, along its length (-0.5 to 0.5).
    `side`: how far its ridge lies off to the front."""
    up, z0, z1 = curve(top), curve(back), curve(front)
    end = max(at for at, _ in top)

    def solid(x, y, z):
        h = np.maximum(up(x), 0.02)
        v = np.maximum(y, 0)
        out = 1 + 0.4 * np.maximum(-y, 0)
        a, b = z0(x) * out, z1(x) * out
        hz = np.maximum((b - a) / 2, 0.02)
        pz = np.abs(z - (a + b) / 2 - side * v) / hz
        # (Its ends are worn round too, and not sawn off.)
        far = (pz ** round_ + (v / h) ** round_ + (np.abs(x) / (end * out)) ** 7) ** (1 / round_)
        d = (far - 1) * np.minimum(hz, h)
        return np.maximum(d, -SUNK - y)
    return stone(solid, layer, seed, faces, beds, (-0.6, -0.12, -0.42), (0.6, 0.62, 0.42), 0.009, often)


def stone(form, layer, seed, faces, beds, lo, hi, step, often=2.6, last=None):
    struck = {}

    def solid(x, y, z):
        d = form(x, y, z)
        d = bedded(d, (x, y, z), layer, *beds, seed)
        d = d + 0.018 * noise(x, y, z, 5.5, seed + 1) + 0.012 * noise(x, y, z, 11, seed + 2)
        # (Where the faces are struck is settled on the whole grid, which comes first.)
        chance = random.Random(seed)
        inside = d < 0
        for i in range(faces):
            turn = 2.399963 * i + chance.uniform(-0.6, 0.6)
            n = unit((np.cos(turn), chance.uniform(-0.05, 0.7), np.sin(turn)))
            deep = chance.uniform(0.02, 0.075)
            along = x * n[0] + y * n[1] + z * n[2]
            if i not in struck:
                struck[i] = along[inside].max() - deep
            d = both(d, along - struck[i], 0.01)
        return both(d, last[0](x, y, z), last[1]) if last else d

    def make(size, far):
        struck.clear()
        return modelled(solid, lo, hi, step, 32 if far else 358, mottled(schist, seed, often), size, 0.02, 0.016)
    return make


def picture(points, x0, x1, y0, y1, axis=1):
    """Out of the picture's own numbers: heights from 0 at y0 to 1 at y1, across from the middle, in heights."""
    high = y0 - y1
    middle = (x0 + x1) / 2
    return [((y0 - y) / high, axis * (x - middle) / high) for x, y in points]


def tall_a():
    f = lambda *p: picture(p, 97, 386, 327, 10)
    s = lambda *p: picture(p, 539, 664, 327, 8, -1)
    return tall(
        # (Two shoulders on its steep side, and a blunt head: in the picture that ends in a needle.)
        f((97, 327), (102, 300), (110, 262), (112, 222), (134, 205), (137, 120), (150, 104), (153, 30), (160, 10)),
        f((386, 327), (380, 295), (336, 245), (302, 195), (270, 150), (228, 90), (196, 34), (184, 10)),
        s((664, 327), (662, 290), (642, 195), (632, 130), (624, 32), (613, 8)),
        s((539, 327), (543, 270), (556, 205), (563, 130), (577, 80), (603, 8)),
        (0.62, 0.72, 0.2), 15, faces=13, beds=(0.2, 0.045), head=(0.84, 0.45, 0.02))


def tall_b():
    f = lambda *p: picture(p, 120, 358, 570, 350)
    s = lambda *p: picture(p, 543, 654, 570, 350, -1)
    return tall(
        f((120, 570), (122, 540), (141, 512), (142, 485), (180, 438), (207, 396), (240, 366), (256, 350)),
        # (Its head is broad and nearly level.)
        f((358, 570), (344, 528), (334, 490), (326, 440), (320, 396), (313, 366), (304, 350)),
        s((654, 570), (650, 530), (645, 480), (637, 440), (626, 390), (624, 366), (612, 350)),
        s((543, 570), (546, 530), (553, 485), (554, 440), (569, 400), (592, 368), (603, 350)),
        (-0.5, 0.84, 0.2), 23, beds=(0.17, 0.035), head=(0.86, 0.12, 0.03))


def tall_c():
    f = lambda *p: picture(p, 169, 307, 787, 593)
    s = lambda *p: picture(p, 558, 645, 787, 593, -1)
    return tall(
        f((169, 787), (176, 748), (190, 722), (200, 690), (206, 655), (212, 626), (222, 604), (238, 593)),
        # (Rounded off above.)
        f((307, 787), (298, 745), (288, 700), (281, 660), (276, 628), (268, 606), (254, 593)),
        s((645, 787), (640, 750), (632, 708), (625, 662), (613, 612), (608, 593)),
        s((558, 787), (560, 740), (566, 700), (563, 668), (573, 648), (581, 612), (602, 593)),
        (-0.6, 0.7, 0.3), 37, beds=(0.2, 0.035), head=(0.88, -0.2, 0.12))


def lying(points, x0, x1, y0):
    """The outline of the picture's top, in lengths."""
    long = x1 - x0
    middle = (x0 + x1) / 2
    return [((x - middle) / long, (y0 - y) / long) for x, y in points]


def low_a():
    top = lying([(15, 235), (20, 215), (34, 186), (57, 166), (76, 125), (95, 118), (130, 125), (170, 145), (260, 158),
                 (340, 188), (420, 215), (474, 236), (484, 250)], 15, 484, 265)
    return low(top, [(-0.5, -0.12), (-0.42, -0.21), (-0.15, -0.24), (0.2, -0.19), (0.45, -0.1), (0.5, -0.05)],
               [(-0.5, 0.13), (-0.44, 0.23), (-0.2, 0.26), (0.1, 0.22), (0.4, 0.13), (0.5, 0.06)],
               (0.38, 0.9, 0.2), 5)


def low_b():
    top = lying([(30, 490), (35, 465), (46, 444), (90, 425), (135, 405), (170, 400), (320, 400), (332, 416), (385, 420),
                 (396, 446), (455, 462), (466, 492)], 30, 466, 508)
    return low(top, [(-0.5, -0.15), (-0.4, -0.26), (0, -0.29), (0.35, -0.26), (0.5, -0.14)],
               [(-0.5, 0.17), (-0.35, 0.28), (0.1, 0.3), (0.4, 0.24), (0.5, 0.15)],
               (-0.45, 0.87, 0.2), 17, round_=2.7, beds=(0.14, 0.035), side=-0.1)


def low_c():
    top = lying([(60, 695), (62, 676), (82, 665), (180, 657), (240, 641), (290, 632), (320, 627), (345, 640), (380, 652),
                 (440, 672), (455, 692)], 60, 456, 708)
    return low(top, [(-0.5, -0.14), (-0.42, -0.2), (0.05, -0.27), (0.35, -0.2), (0.5, -0.09)],
               [(-0.5, 0.12), (-0.4, 0.22), (0.1, 0.29), (0.4, 0.2), (0.5, 0.1)],
               (-0.3, 0.93, 0.2), 29, side=0.08, often=4)


def flat(outline, high, seed, dip):
    """Granite worn round, by its outline from above, (x, z) by (x, z) round it, in lengths."""
    a = np.array(outline)
    turn = np.arctan2(a[:, 1], a[:, 0])
    reach = np.hypot(a[:, 0], a[:, 1])
    order = np.argsort(turn)
    turn, reach = turn[order], reach[order]
    turn = np.concatenate([turn - 2 * np.pi, turn, turn + 2 * np.pi])
    reach = np.tile(reach, 3)

    def solid(x, y, z):
        r = np.hypot(x, z)
        edge = np.interp(np.arctan2(z, x), turn, reach) * (1 + 0.05 * np.minimum(y, 0) / SUNK + 0.05 * noise(x, y * 0, z, 5, seed + 3))
        top = high * (1 + dip * x + 0.12 * noise(x, y * 0, z, 2.1, seed))
        side = (r - edge) * 0.9
        d = both(side, y - top, 0.24)
        d = np.maximum(d, -SUNK - y)
        return d + 0.007 * noise(x, y, z, 6, seed + 1) + 0.004 * noise(x, y, z, 14, seed + 2)

    def make(size, far):
        return modelled(solid, (-0.6, -0.12, -0.5), (0.6, 0.35, 0.5), 0.008, 36 if far else 390,
                        mottled(granite, seed, 3.0, 0.12), size, 0.02, 0.012)
    return make


def seen_from_above(points, x0, x1):
    long = x1 - x0
    mx = (x0 + x1) / 2
    ys = [y for _, y in points]
    my = (min(ys) + max(ys)) / 2
    return [((x - mx) / long, (y - my) / long) for x, y in points]


def flat_a():
    return flat(seen_from_above([(752, 265), (775, 222), (825, 196), (890, 193), (955, 190), (1020, 168), (1080, 156), (1135, 172),
                                 (1172, 215), (1174, 265), (1140, 312), (1062, 359), (1000, 345), (935, 336), (850, 341), (780, 315)],
                                752, 1174), 0.25, 3, 0.25)


def flat_b():
    return flat(seen_from_above([(838, 595), (858, 552), (915, 524), (985, 526), (1045, 530), (1078, 575), (1070, 615), (990, 657),
                                 (920, 642), (860, 625)], 838, 1078), 0.27, 9, -0.05)


makers = {
    "stone-tall-a": tall_a(), "stone-tall-b": tall_b(), "stone-tall-c": tall_c(),
    "stone-low-a": low_a(), "stone-low-b": low_b(), "stone-low-c": low_c(),
    "stone-flat-a": flat_a(), "stone-flat-b": flat_b(),
}


def of_granite(solid, lo, hi, step, triangles, seed, paint=granite, by=0.12, dear=None):
    """A thing of granite by its formula. (What it is made after says how far it reaches; the size, what it comes to.)"""
    def make(size, far):
        return modelled(solid, lo, hi, step, 32 if far else triangles, mottled(paint, seed, 3.0, by), size,
                        0.02 if lo[1] < -0.05 else None, 0.012, dear)
    return make


def step_stone():
    """Before the veranda: split square, its top trodden smooth."""
    def solid(x, y, z):
        d = block(x, y, z, (-0.6, -0.2, -0.225), (0.6, 0.25, 0.225), 0.02)
        # (Its corners are gone, more than its long edges.)
        d = both(d, (np.abs(x) + np.abs(z) - 0.755) * 0.707, 0.05)
        d = both(d, (np.abs(z) + y - 0.44) * 0.707, 0.03)
        d = both(d, (np.abs(x) + y - 0.81) * 0.707, 0.03)
        # (Many feet have worn its middle down.)
        d = np.maximum(d, y - 0.25 + 0.009 * np.exp(-(x * x / 0.1 + z * z / 0.02)))
        side = np.clip((0.235 - y) / 0.14, 0, 1)
        d = d + side * (0.013 * noise(x, y, z, 7, 4) + 0.009 * noise(x, y, z, 15, 5)) + 0.004 * noise(x, y, z, 3, 6)
        return np.maximum(d, -SUNK - y)
    return of_granite(solid, (-0.64, -0.12, -0.26), (0.64, 0.28, 0.26), 0.007, 370, 21, granite._replace(tint=0.35), 0.18)


def basin_rough():
    """A boulder broken all over, wider than high, its top dressed level and a round hollow in it for the water."""
    chance = random.Random(12)
    breaks = []
    for row, count, lean, far in ((0, 7, -0.35, 0.88), (1, 10, 0.08, 0.93), (2, 9, 0.6, 0.9)):
        for k in range(count):
            turn = (k + 0.5 * (row % 2) + chance.uniform(-0.28, 0.28)) / count * math.tau
            breaks.append((unit((math.cos(turn), lean + chance.uniform(-0.18, 0.18), math.sin(turn))), far + chance.uniform(-0.07, 0.05)))

    def solid(x, y, z):
        # (Broken as if it were round, then drawn out: 1 is its girth.)
        # (Its belly hangs out below its shoulders.)
        full = 1 + 0.45 * np.maximum(y - 0.24, 0)
        u, v, w = x / 0.4 * full, (y - 0.15) / 0.44, z / 0.335 * full
        d = np.full_like(x, -9.0)
        for (a, b, c), far in breaks:
            # Each break is a shallow hollow with a sharp rim.
            along = u * a + v * b + w * c
            d = both(d, along - far + 0.09 * np.exp(-6 * np.maximum(0, u * u + v * v + w * w - along * along)), 0.035)
        d = 0.33 * d + 0.022 * noise(x, y, z, 8, 31) + 0.012 * noise(x, y, z, 17, 32)
        # The hollow, and the ring dressed round it.
        r = np.hypot(x, z)
        d = either(d, both(r - 0.2, np.abs(y - 0.35) - 0.2), 0.03)
        d = both(d, y - 0.48 - 0.006 * noise(x, y, z, 12, 33) * np.clip((r - 0.19) / 0.03, 0, 1), 0.012)
        d = without(d, both(r - 0.15, np.hypot(r, (y - 0.48) * 1.1) - 0.19, 0.03), 0.008)
        return np.maximum(d, -SUNK - y)

    rough = ink(98, 96, 87, tint=0.75, stuff=Stuff.STONE)
    green = ink(80, 82, 65, tint=0.6, stuff=Stuff.STONE)
    grey = mottled(rough, 33, 4.0, 0.2)

    def paint(p, n):
        r = math.hypot(p[0], p[2])
        if p[1] > 0.4 and r < 0.2:
            return shade(granite, 0.92 if n.y > 0.6 and p[1] > 0.55 else 0.7)
        # What grows on it sits where the wet runs down, and more of it low down.
        grown = float(noise(*(np.array([v]) for v in p), 5.0, 35)[0]) + 0.35 - 0.8 * p[1]
        return shade(green, 0.95 + 0.2 * round(n.y * 2) / 2) if grown > 0.22 else grey(p, n)

    def make(size, far):
        return modelled(solid, (-0.45, -0.12, -0.4), (0.45, 0.56, 0.4), 0.0085, 32 if far else 322, paint, size, 0.02, 0.01,
                        lambda p: abs(math.hypot(p[0], p[2]) - 0.15) < 0.03 and p[1] > 0.4)
    return make


makers.update({"step-stone": step_stone(), "basin-rough": basin_rough()})
