"""Two rotary sets and a card payphone. The wheel, handset and lead each keep their own object."""
from math import atan, cos, degrees, pi, radians, sin

from mathutils import Vector

from kit import boxy, curve, lathe, rings, rounded, tube
from phones import FRONT, Part, keypad, shift, turn


def handset(at, finish):
    """One moulded grip broadening at either cheek, with screw-on caps inclined towards each other."""
    p = Part("handset", at)
    # Half sections from the middle to one end: x, underside, top, width.
    half = [(0, 35, 57, 34), (23, 34, 56, 35), (40, 31, 54, 36), (49, 27, 53, 39),
            (61, 22, 51, 47), (74, 19, 49, 53), (84, 17, 46, 53), (94, 17, 42, 45),
            (101, 17, 37, 31), (105, 19, 32, 19), (107, 22, 28, 9)]
    sections = [(-x, a, b, w) for x, a, b, w in half[:0:-1]] + half
    loops = [[(x, y, z + (a + b) * .5) for y, z in rounded(w, b - a, (b - a) * .45, 4)]
             for x, a, b, w in sections]
    p.add(*rings(loops), finish)
    for s in (-1, 1):
        ear = shift(75 * s, 0, 0) @ turn("Y", 12 * s)
        p.add(*lathe([(19, 1.6), (23, 0), (27, .6), (29.7, 3), (30, 6),
                      (29.5, 9.5), (28, 10)], 24, False, False), finish, ear)
        p.add(*lathe([(28, 10), (28, 11.3)], 24, False, False), "seal", ear)
        p.add(*lathe([(28, 11.3), (29.1, 12.6), (28.2, 18), (26, 24),
                      (22, 29), (16, 32)], 24, False), finish, ear)
        face = ear @ turn("X", 180)
        p.spot((0, 0, -1.6), 19, finish, face, 24)
        for i in range(9):
            a = 2 * pi * i / 9
            p.spot((11 * cos(a), 11 * sin(a), -1.35), 1.5, "seal", face, 8)
        p.spot((0, 0, -1.35), 2, "seal", face, 10)
    return p


def dial(body, at, public=False):
    """The fixed number ring and finger stop surround a separate wheel with ten through holes."""
    body.add(*lathe([(63, -3), (64, 0), (63.5, 2), (61.5, 3)], 56), "smoke", at)
    body.spot((0, 0, 3.2), 61, "shell", at, 64)
    body.spot((0, 0, 3.5), 49.5, "seal", at, 56)
    wheel = Part("finger-wheel", at)
    # Each 30 degree sector has four edges along each arc and four along each radius.
    for sector in range(12):
        a = 51 + sector * 30
        place = turn("Z", a)
        outer = [(r * cos(radians(t)), r * sin(radians(t)), 9) for r, t in
                 [(48, -15 + i * 7.5) for i in range(4)] + [(48 - i * 6, 15) for i in range(4)] +
                 [(24, 15 - i * 7.5) for i in range(4)] + [(24 + i * 6, -15) for i in range(4)]]
        if sector >= 10:
            wheel.add(outer, [range(16)], "nickel", place)
            continue
        theta = radians(a)
        body.mark((55.1 * cos(theta), 55.1 * sin(theta), 3.45), str((sector + 1) % 10), 8.5, "seal", at)
        hole = [(36.2 + 9.1 * cos(t), 9.1 * sin(t), 9) for t in (pi * (i - 2) / 8 for i in range(16))]
        faces = [(i, (i + 1) % 16, 16 + (i + 1) % 16, 16 + i) for i in range(16)]
        wheel.add(outer + hole, faces, "nickel", place)
        wheel.add(*lathe([(9.1, 9), (8.6, 8.3), (8.6, 4)], 16, False, False), "smoke", place @ shift(36.2, 0, 0))
    wheel.add(*lathe([(48.5, 4), (49, 7), (48, 9)], 48, False, False), "nickel", turn("Z", 6))
    wheel.add(*lathe([(24, 9), (23, 8), (23, 4)], 48, False, False), "smoke", turn("Z", 6))
    # The paper insert stays upright as the wheel turns.
    body.add(*lathe([(22.7, 3.3), (22.7, 8.5), (22, 10), (19.8, 10), (19.5, 9)], 36, False), "smoke", at)
    body.spot((0, 0, 9.2), 19.5, "shell", at, 36)
    body.mark((0, 6.5, 9.4), "10" if public else "TEL", 6.2, "vermilion" if public else "seal", at)
    body.dash((0, 1.1, 9.4), 31, .7, "seal", at)
    body.mark((0, -5, 9.4), "LOCAL" if public else "25-08", 5.5, "seal", at)
    stop = at @ turn("Z", -12)
    body.panel((59, 0, 3), 10, 10, 10, 3, "smoke", stop, 1)
    body.panel((48, 0, 12), 32, 8.5, 3, 3, "nickel", stop, .9)
    body.spot((59, 0, 15.15), 2.2, "smoke", stop)
    return wheel


def feet(p, x, y, h):
    for i in (-1, 1):
        for j in (-1, 1):
            p.add(*lathe([(9, 0), (10, 1), (10, h)], 12), "seal", shift(x * i, y * j, 0))


def cradle(p, seat, colour):
    for x in (-36, 36):
        foot = seat @ shift(x, 0, 0)
        p.add(*boxy([(-7, 26, 63), (3, 24, 60), (25, 17, 49), (29, 16, 48)], 5, 2), colour, foot)
        p.panel((0, 0, 28), 13, 24, 4, 4, "seal", foot, .8)
        for s in (-1, 1):
            p.add(*boxy([(21, 17, 13), (36, 16, 11), (41, 14, 9), (43, 10, 6)], 4, 2),
                  colour, foot @ shift(0, 23 * s, 0))


def coiled(start, spine, end, finish, turns):
    """Wind the lead around the bends, leaving both ends straight to meet their sockets."""
    p = Part("cord", smooth=100)
    axis = curve(spine, 10)
    distance = [0]
    for a, b in zip(axis, axis[1:]):
        distance.append(distance[-1] + (b - a).length)
    path = curve(start, 3)[:-1]
    side = Vector((0, 1, 0))
    k = 1
    for i in range(turns * 8 + 1):
        t = i / (turns * 8)
        d = distance[-1] * t
        while distance[k] < d:
            k += 1
        along = (axis[k] - axis[k - 1]).normalized()
        side = (side - along * side.dot(along)).normalized()
        r = min(1, i / 7, (turns * 8 - i) / 7) * 6.3
        a = i * pi / 4
        # The axis clears the tabletop by the coil radius plus the wire radius.
        point = axis[k - 1] + (d - distance[k - 1]) * along
        point.z = max(point.z, r + 2.15)
        path.append(point + r * (side * cos(a) + along.cross(side) * sin(a)))
    path += curve(end, 3)[1:]
    p.add(*tube(path, 2.05, 5), finish)
    for line in [start[:2], end[-2:]]:
        p.add(*tube(line, 4.3, 9), finish)
    return p


def rotary():
    p = Part("case")
    feet(p, 58, 68, 6)
    p.panel((0, 0, 5), 152, 183, 9, 19, "seal", bevel=2, seg=5)
    # A sloping deck grows out of the case. The radius continues round both ends of the slope.
    profile = [(-93, 11), (92, 11), (95, 15), (94, 55), (90, 79), (85, 89), (78, 94),
               (70, 95), (37, 95), (28, 94), (20, 87), (-84, 29.8), (-91, 24), (-95, 17)]
    # Ease into the sides most at the shoulder and least at the foot, where the plinth fits.
    cheek = [(-79, 14), (77, 14), (81, 17), (80, 54), (77, 74), (73, 81), (69, 84),
             (62, 85), (41, 85), (34, 84), (27, 79), (-71, 25.1), (-78, 21), (-81, 17)]
    ends = [(65, 0), (71, .09), (76, .33), (78, .66), (78.5, 1)]
    loops = []
    for x, t in [(-x, t) for x, t in reversed(ends)] + ends:
        section = [Vector(a).lerp(Vector(b), t) for a, b in zip(profile, cheek)]
        loops.append([(x * (1 - .0008 * z - .00026 * y), y, z) for y, z in section])
    p.add(*rings(loops), "bakelite")
    seat = shift(0, 56, 95)
    cradle(p, seat, "bakelite")
    wheel = dial(p, shift(0, -32, 58.4) @ turn("X", degrees(atan(.55))))
    back = shift(0, 94.625, 30) @ turn("Z", 180) @ turn("X", 90 - degrees(atan(1 / 40)))
    for j in range(6):
        p.dash(((j - 2.5) * 7, 0, .14), 3.4, 24, "seal", back)
    lead = coiled([(-101, 56, 118), (-115, 56, 118), (-133, 52, 110), (-140, 48, 92)],
                  [(-140, 48, 92), (-142, 30, 32), (-137, 0, 9), (-126, -54, 8.7),
                   (-107, -74, 8.7), (-91, -60, 11)],
                  [(-91, -60, 11), (-88, -41, 18), (-85, -30, 21), (-74, -30, 21)], "bakelite", 31)
    return p, wheel, handset(seat, "bakelite"), lead


def coin(p, at, value):
    """A metal escutcheon, a deep slot and the denomination in yen."""
    p.panel((0, 0, 0), 40, 55, 6, 7, "nickel", at, 1.8)
    p.dash((0, -10, 6.15), 33, 8, "smoke", at)
    p.dash((0, -10, 6.3), 29, 4.7, "seal", at)
    p.mark((-6, 10, 6.2), value, 10, "seal", at, width=6.3 * len(value))
    # 円
    for x, y, w, h in [(5, 10, 1.3, 10), (13, 10, 1.3, 10), (9, 12.8, 1.25, 4.3),
                       (9, 14.5, 8, 1.25), (9, 10, 8, 1.25), (12, 5.5, 2.7, 1.25)]:
        p.dash((x, y, 6.2), w, h, "seal", at, r=.15)


def refund(p, at):
    p.panel((0, 0, 0), 72, 44, 5, 6, "nickel", at, 1.5)
    p.panel((0, 0, 4.7), 61, 31, 1, 4, "seal", at)
    p.panel((0, 3, 5), 54, 22, 2, 3, "smoke", at, .6)
    p.panel((0, -15, 5), 63, 6, 9, 2, "nickel", at, 1)
    p.dash((0, 3, 7.2), 25, 1.8, "nickel", at)


def lock(p, at):
    p.add(*lathe([(10, 0), (10, 3), (8, 4)], 16), "nickel", at)
    p.spot((0, 0, 4.2), 6.5, "smoke", at)
    p.dash((0, 0, 4.4), 2.5, 9, "seal", at, r=.3)


def red_payphone():
    p = Part("case")
    feet(p, 81, 61, 7)
    p.panel((0, 0, 6), 209, 163, 12, 17, "seal", bevel=2)
    p.panel((0, 0, 16), 213, 168, 77, 19, "vermilion", bevel=2.6, seg=5)
    p.panel((0, 0, 91), 208, 164, 5, 16, "velvet-wine")
    p.panel((0, 0, 94), 213, 168, 140, 19, "vermilion", bevel=7, seg=5)
    # Cash box, lock and return flap.
    front = shift(0, -84, 0) @ FRONT
    p.panel((0, 54, -.6), 170, 61, 1.5, 8, "velvet-wine", front)
    p.panel((0, 54, .7), 166, 57, 2, 6, "vermilion", front, .85)
    refund(p, front @ shift(-26, 54, 2.5))
    lock(p, front @ shift(51, 54, 2.5))
    wheel = dial(p, front @ shift(-26, 164, 1), public=True)
    coin(p, front @ shift(66, 189, -.5), "10")
    # A return lever on a steel spindle.
    lever = front @ shift(66, 132, -.5)
    p.add(*lathe([(16, 0), (16, 3), (14, 6)], 20), "velvet-wine", lever)
    p.add(*lathe([(12, 5), (12, 11), (10, 12)], 20), "nickel", lever)
    p.panel((0, 0, 11), 7, 28, 7, 3, "smoke", lever @ turn("Z", -32), 1.2)
    seat = shift(0, 9, 239)
    cradle(p, seat, "vermilion")
    lead = coiled([(-102, 9, 262), (-118, 9, 262), (-137, 6, 254), (-145, 1, 230)],
                  [(-145, 1, 230), (-149, -6, 184), (-148, -19, 95), (-136, -19, 64)],
                  [(-136, -19, 64), (-124, -19, 61), (-115, -19, 63), (-104, -19, 63)], "vermilion", 28)
    for s in (-1, 1):
        side = shift(s * 106.5, 0, 180) @ turn("Z", 90 * s) @ FRONT
        for i in range(5):
            p.dash((0, i * 7 - 14, .18), 58, 3.6, "velvet-wine", side)
    return p, wheel, handset(seat, "vermilion"), lead


def payphone():
    """The earpiece hangs in a fork on the left. The steel-sheathed lead loops back under the mouthpiece."""
    p = Part("cabinet")
    feet(p, 85, 57, 7)
    p.panel((0, 0, 6), 216, 148, 16, 17, "slate", bevel=3)
    p.panel((0, 0, 19), 222, 150, 297, 21, "jade", bevel=9, seg=6)
    # The join between the back and the cover follows the outline of the case.
    p.panel((0, 167, -33), 223, 292, 3, 13, "slate", FRONT)
    p.panel((0, 167, 48), 224, 296, 29, 13, "mineral", FRONT, 4, 5)
    p.panel((0, 57, 76.8), 218, 74, 4, 9, "jade", FRONT, 1)
    face = shift(0, -77, 0) @ FRONT
    coin(p, face @ shift(10, 276, -.5), "10")
    coin(p, face @ shift(61, 276, -.5), "100")
    controls = Part("controls", face @ shift(35, 0, 0))
    # Liquid crystal balance, magnetic card slot and yellow direction mark.
    controls.panel((0, 189, -.5), 117, 108, 4.5, 8, "jade", bevel=1)
    controls.panel((0, 222, 3.5), 100, 32, 4, 4, "slate", bevel=1)
    controls.dash((0, 222, 7.7), 86, 22, "lcd", r=2)
    controls.mark((30, 222, 7.95), "0", 16, "slate")
    controls.panel((0, 188, 3.5), 100, 21, 8, 6, "slate", bevel=1)
    controls.dash((0, 188, 11.7), 79, 5, "seal")
    controls.panel((0, 183, 11), 80, 5, 5, 2, "slate", bevel=.8)
    controls.add([(-6, 195, 11.75), (0, 190, 11.75), (6, 195, 11.75)], [(0, 1, 2)], "lamp-pale")
    controls.mark((0, 169, 4.25), "TELEPHONE CARD", 5.4, "shell")
    # Stainless push buttons, and a red emergency button to their right.
    controls.panel((-10, 120, 0), 77, 83, 7, 6, "slate", bevel=1.2)
    keypad(controls, shift(-10, 120, 6.5), 23.5, 19, 20, 16, 5, "nickel")
    switch = shift(48, 113, 0)
    controls.add(*lathe([(13, 0), (13, 6), (11, 8)], 20), "shell", switch)
    controls.add(*lathe([(10, 8), (10, 12), (8, 14)], 20), "vermilion", switch)
    refund(p, face @ shift(26, 48, 3.5))
    lock(p, face @ shift(84, 48, 3.5))

    # The two cups point in towards the cabinet. Space between them leaves room for the fingers.
    mount = shift(-70, -92.4, 184) @ turn("Y", -90) @ turn("X", 90)
    for z in (109, 259):
        p.panel((-70, z, -.5), 74, 72, 10, 22, "slate", face, 3, 5)
        p.panel((-70, z, 9), 62, 60, 1.5, 19, "seal", face)
    for s in (-1, 1):
        p.panel((-70 + s * 23, 235, 7), 12, 26, 37, 4, "slate", face, 3)
    cable = Part("armoured-cord")
    path = [(-70, -115.4, 82), (-70, -115.4, 66), (-75, -114, 44), (-92, -108, 27),
            (-119, -100, 29), (-138, -80, 55), (-141, -55, 93), (-129, -38, 123), (-109, -35, 126)]
    cable.add(*tube(curve(path, 5), 4.8, 10), "nickel")
    for line in [path[:2], path[-2:]]:
        cable.add(*tube(line, 8.4, 12), "slate")
    for s in (-1, 1):
        side = shift(s * 111, 0, 237) @ turn("Z", s * 90) @ FRONT
        for i in range(6):
            p.dash((.5, i * 7, .2), 44, 3.2, "slate", side)
    back = shift(0, 75, 0) @ turn("Z", 180) @ FRONT
    p.panel((0, 169, -.5), 76, 162, 3, 7, "slate", back, 1)
    for z in (104, 234):
        for x in (-22, 22):
            p.spot((x, z, 2.8), 4, "seal", back)
    return p, controls, handset(mount, "jade"), cable
