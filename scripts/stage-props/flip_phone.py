"""A clamshell with a shared horizontal axle. Each part is drawn flat, relative to that axle."""
from kit import block, boxy, lathe, rounded
from phones import FRONT, Part, shift, turn
from phone_web import pack, printed

AXLE = (0, 0, 95)
SEAT = shift(*AXLE) @ FRONT


def panel(p, matrix, wide, high, y, height):
    # The main display, keys and cover clock share the print. Leave the bottom ninth white.
    printed(p, matrix, wide, high, area=(2 / 96, y / 288, 92 / 96, height / 288))


def shell(p, sign, fine):
    # Both shells meet the barrel just short of its tangent. The trim faces the other half.
    side = shift(0, -50.6, 0) @ turn("X", 180 if sign < 0 else 0)
    n = 6 if fine else 2
    p.add(*boxy([(2.3, 49, 88.8), (7.6, 49, 88.8), (10, 45, 85)], 6, n, False), "berry", side)
    p.add(*boxy([(.8, 47.5, 87.6), (2.3, 49, 88.8)], 6, n, True, False), "pearl", side)
    if fine:
        p.add(*boxy([(2.25, 49.25, 88.7), (2.7, 49.25, 88.7)], 6, n, False, False), "nickel", side)
    # Interleaved knuckles. The centre barrel turns between the two outer ones.
    axle = turn("Y", 90)
    spans = [(-14, 14)] if sign > 0 else [(-23, -14.25), (14.25, 23)]
    for left, right in spans:
        p.add(*lathe([(6, left), (6, right)], 32 if fine else 8, fine or sign < 0, fine or sign < 0), "nickel" if sign > 0 else "berry", axle)
        p.add(*block((right - left - .8, 8, 3.8), ((left + right) / 2, -6.1, 3.25 * sign)), "berry")
    if sign < 0 and fine:
        for s in [-1, 1]:
            cap = shift(s * 23, 0, 0) @ turn("Y", 90 * s)
            p.spot((0, 0, .08), 4.25, "nickel", cap, 16)
            p.spot((0, 0, .12), 2, "smoke", cap)


def parts(fine):
    def stripe(p, to, x, y, z, w, h, finish):
        if fine:
            p.dash((x, y, z), w, h, finish, to)
        else:
            points = [(x + a * w / 2, y + b * h / 2, z) for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
            p.add(points, [(0, 1, 2, 3)], finish, to)

    keys = Part("keypad", SEAT)
    lid = Part("lid", SEAT)
    shell(keys, -1, fine)
    shell(lid, 1, fine)
    # On the inside of the cover the picture is upside down until the phone opens.
    inner = turn("X", 180)
    outline = rounded(43, 62, 3.4, 3 if fine else 1)
    lid.add([(x, y + 49, -.57) for x, y in outline], [range(len(outline))], "glass-black", inner)
    panel(lid, inner @ shift(0, 49, -.48), 39, 53, 2, 122)
    stripe(lid, inner, 0, 85, -.58, 15, 2.3, "slate")
    # A smoked window and a camera with a metallic rim on the outside.
    cover = shift(0, -33, 10.05)
    panel(lid, cover, 29, 11.4, 250, 36)
    eye = shift(0, -18, 10.05)
    lid.spot((0, 0, 0), 6.5, "nickel", eye, 24 if fine else 8)
    lid.spot((0, 0, .12), 5.15, "glass-black", eye, 24 if fine else 8)
    lid.spot((0, 0, .22), 2.5, "lens", eye, 16 if fine else 6)
    lid.spot((9, 0, 0), 1.75, "lamp-pale", eye, 6)
    if fine:
        lid.dash((0, -78, 10.05), 13, 1.7, "pearl")
    # Direction ring, OK button, soft keys and keypad.
    wheel = shift(0, -23, -.68)
    keys.spot((0, 0, 0), 11.65, "smoke", wheel, 24 if fine else 12)
    keys.spot((0, 0, .15), 10.4, "enamel-white", wheel, 24 if fine else 12)
    keys.spot((0, 0, .3), 6.3, "berry", wheel, 24 if fine else 12)
    for s in (-1, 1):
        stripe(keys, wheel, 16.5 * s, 0, .12, 8, 11, "slate")
        stripe(keys, wheel, 16.5 * s, 0, .2, 5, 1.1, "pearl")
    stripe(keys, turn("Y", 180), 0, -39, 10.27, 39, .48, "velvet-wine")
    panel(keys, shift(0, -61.5, -.57), 42, 50, 130, 116)
    if fine:
        for i in range(5):
            for j in range(3):
                x, y = (j - 1) * 13.7, -41.7 - i * 9.9
                keys.panel((x, y, -.86), 12.6, 8.5, .65, 1.5, "pearl", bevel=.15)
                panel_at = shift(x, y, -.15)
                printed(keys, panel_at, 12, 8, area=((4 + j * 30) / 96, (132 + 23 * i) / 288, 28 / 96, 20 / 288))
        for s in (-1, 1):
            lid.spot((s * 18, 85, -.62), 1.8, "rubber", inner)
        keys.spot((0, -89.5, -.55), .9, "seal")
        keys.panel((0, 0, -.3), 3.2, 18, 1.1, 1.5, "nickel", shift(-24.5, -38, -5.5) @ turn("Y", -90))
        for i in range(-2, 3):
            lid.spot((i * 2.4, 85, -.52), .59, "seal", inner, 10)
    return keys, lid


def detailed():
    return parts(True)


def web(image):
    keys, lid = parts(False)
    pack([keys], image, "keys", (0, 0, 0))
    pack([lid], None, "lid", AXLE)
