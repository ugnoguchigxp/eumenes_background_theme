"""The stage meshes. One draw per rigid part: the shell colours are on the vertices and only
the small print has a picture. The full-size sources have their parts and finishes separately."""
from math import cos, pi, sin

from mathutils import Vector

import kit
import mobiles
from kit import boxy, curve, lathe, rings, rounded, tube
from phones import FRONT, Part, artwork, shift, turn


def pack(parts, image, name="phone", pivot=None):
    """Put all parts into one coordinate frame and one material. A white patch takes the solid colours."""
    web = Part(name, smooth=92 if pivot else 82)
    material = kit.picture("print", image) if image else kit.stuff("print")
    material.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = .375
    colours = []
    for part in parts:
        first = len(web.faces)
        web.add(part.places, part.faces, material.name, part.pose)
        for i, name in enumerate(part.stuffs):
            web.uvs[first + i] = part.uvs.get(i, [(.5, .055)] * len(part.faces[i]))
            rgb = (1, 1, 1) if name == "print" else kit.STUFFS[name][0]
            colours.append(rgb)
    if pivot is None:
        lo, hi = (Vector([fn(v[i] for v in web.places) for i in range(3)]) for fn in (min, max))
        centre = Vector(((hi.x + lo.x) / 2, (hi.y + lo.y) / 2, lo.z))
    else:
        web.pose = shift(*pivot)
        centre = Vector(pivot)
    for v in web.places:
        v -= centre
    mesh = web.built().data
    layer = mesh.color_attributes.new(name="Color", type="BYTE_COLOR", domain="POINT")
    mesh.color_attributes.active_color = layer
    for face, rgb in zip(mesh.polygons, colours):
        for i in face.vertices:
            layer.data[i].color_srgb = (*rgb, 1)


def printed(p, to, w, h, disc=False, area=(0, 0, 1, 1)):
    u, v, du, dv = area
    pts = [(cos(i * pi / 12) / 2, sin(i * pi / 12) / 2) for i in range(24)] if disc else [
        (-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)]
    uv = [artwork(u + (x + .5) * du, v + (.5 - y) * dv) for x, y in pts]
    p.add([(x * w, y * h, 0) for x, y in pts], [range(len(pts))], "print", to, uv)


def iphone(image):
    pack(mobiles.iphone(small=True), image)


def smartphone(image):
    p = Part("frame", shift(0, 0, 77) @ FRONT)
    p.add(*boxy([(-4.1, 74, 154), (4.1, 74, 154)], 11, 4, False, False), "titanium")
    edge = [(x, y, 4.1) for x, y in rounded(74, 154, 11, 4)]
    p.add(edge, [range(len(edge))], "glass-black")
    back = turn("Y", 180)
    p.add(edge, [range(len(edge))], "frost", back)
    camera = back @ shift(-18, 57, 4)
    p.panel((0, 0, 0), 31, 32, 2, 7, "titanium", camera, seg=2)
    for x, y in [(-6.8, 7.8), (-6.8, -7.8), (6.4, 0)]:
        at = camera @ shift(x, y, 2)
        p.add(*lathe([(7, 0), (6.6, 1.6)], 12, False), "glass-black", at)
        p.spot((0, 0, 1.72), 4, "lens", at, 10)
        p.spot((0, 0, 1.81), 2.4, "glass-black", at, 8)
    p.spot((6.8, 10.6, 2.1), 2.8, "lamp-pale", camera, 10)
    for s in (-1, 1):
        p.panel((0, 0, 0), 3, 19, .8, 1.3, "titanium", shift(37 * s, 17, 0) @ turn("Y", s * 90), seg=1)
    pack([p, mobiles.display(shift(0, -4.25, 77) @ FRONT, 69, 149, 9, 4)], image)


def brick(image):
    p = Part("brick")
    side = [(-34, 0), (16, 0), (16, 212), (-31, 212), (-36, 206), (-36, 174),
            (-25, 157), (-25, 46), (-36, 32), (-36, 2)]
    p.add(*rings([[(x, y, z) for y, z in side] for x in [-28, 28]]), "shell")
    p.panel((0, 27, 1), 55, 22, 210, 4, "enamel-grey", seg=2)
    p.panel((0, 16, 3), 54, 2, 206, .5, "seal", seg=1)
    p.panel((0, 101.5, 24.9), 49, 109, 2.2, 1, "slate", FRONT, seg=1)
    printed(p, FRONT @ shift(0, 101.5, 27.3), 48, 108)
    for z, count in [(190, 6), (17, 3)]:
        for i in range(count):
            offset = i - (count - 1) / 2
            w = (34 if count == 6 else 20) - abs(offset) * 4
            p.add([(s * w / 2, -36.3, z + offset * 4.2 + t * 1.1) for s, t in [(-1, -1), (1, -1), (1, 1), (-1, 1)]],
                  [(0, 1, 2, 3)], "seal")
    rod = shift(-15, 4, 212)
    p.add(*lathe([(8, -1), (8, 8)], 10, False), "nickel", rod)
    p.add(*lathe([(7, 8), (6.8, 16), (5, 24), (3.8, 133), (4.6, 135), (4.6, 143)], 8, False), "seal", rod)
    p.add(*lathe([(6, 0), (6, 10)], 8, False), "slate", shift(14, 3, 212))
    p.panel((0, 0, 0), 11, 29, 2, 2, "slate", shift(28, -5, 143) @ turn("Z", 90) @ FRONT, seg=1)
    pack([p], image)


def receiver(p, seat, colour):
    # A continuous section along the handle, and a flared cap on either end.
    half = [(0, 35, 57, 34), (43, 30, 54, 36), (70, 20, 50, 51), (89, 17, 45, 53),
            (102, 18, 36, 35), (107, 22, 29, 12)]
    sections = [(-x, a, b, w) for x, a, b, w in half[:0:-1]] + half
    p.add(*rings([[(x, y, z + (a + b) / 2) for y, z in rounded(w, b - a, (b - a) * .35, 1)]
                  for x, a, b, w in sections]), colour, seat)
    for s in (-1, 1):
        ear = seat @ shift(75 * s, 0, 0) @ turn("Y", s * 12)
        p.add(*lathe([(25, 0), (30, 8), (23, 28)], 10, True, False), colour, ear)


def wheel(p, at, public):
    p.add(*lathe([(64, -1), (62, 9)], 24, False, False), "smoke", at)
    printed(p, at @ shift(0, 0, 9), 124, 124, True, (0, 0, 128 / 176 if public else 1, 1))
    p.add(*kit.block((32, 9, 6), (48, 0, 11.5)), "nickel", at @ turn("Z", -12))


def fork(p, seat, colour):
    for x in (-36, 36):
        p.add(*boxy([(-6, 25, 57), (36, 14, 48)], 3, 0), colour, seat @ shift(x, 0, 0))


def rotary(image):
    p = Part("rotary")
    side = [(-93, 7), (92, 7), (95, 16), (90, 79), (78, 94), (37, 95), (20, 87), (-89, 27), (-95, 16)]
    p.add(*rings([[(x, y * s, z) for y, z in side] for x, s in [(-76, .86), (-65, 1), (65, 1), (76, .86)]]), "bakelite")
    p.panel((0, 0, 0), 143, 174, 9, 15, "seal", seg=1)
    seat = shift(0, 56, 95)
    receiver(p, seat, "bakelite")
    fork(p, seat, "bakelite")
    wheel(p, shift(0, -32, 58) @ turn("X", 29), False)
    line = [(-101, 56, 118), (-131, 52, 110), (-144, 28, 35), (-139, 0, 8),
            (-127, -52, 7), (-106, -72, 7), (-89, -57, 11), (-75, -30, 21)]
    p.add(*tube(curve(line, 2), [3, 4, 4] + [5.8] * 10 + [4, 3], 5), "bakelite")
    pack([p], image)


def cashbox(p, at):
    p.add(*kit.block((70, 42, 11)), "nickel", at)
    p.add([(-29, -15, 6), (29, -15, 6), (29, 15, 6), (-29, 15, 6)], [(0, 1, 2, 3)], "seal", at)
    p.add([(-27, -6, 6.5), (27, -6, 6.5), (27, 14, 6.5), (-27, 14, 6.5)], [(0, 1, 2, 3)], "smoke", at)
    p.spot((58, 0, .6), 10, "nickel", at, 8)
    p.spot((58, 0, 1), 6, "seal", at, 6)


def red_payphone(image):
    p = Part("counter")
    p.panel((0, 0, 0), 208, 160, 17, 16, "seal", seg=1)
    p.panel((0, 0, 16), 213, 168, 218, 18, "vermilion", seg=2)
    p.add(*boxy([(90, 214, 169), (95, 214, 169)], 18, 2, False, False), "velvet-wine")
    seat = shift(0, 9, 239)
    receiver(p, seat, "vermilion")
    fork(p, seat, "vermilion")
    front = shift(0, -84, 0) @ FRONT
    wheel(p, front @ shift(-26, 164, 0), True)
    p.add(*boxy([(0, 40, 55), (6, 40, 55)], .1, 0, False, False), "nickel", front @ shift(66, 189, 0))
    printed(p, front @ shift(66, 189, 6.2), 40, 55, area=(134 / 176, 0, 40 / 176, 55 / 128))
    p.add(*lathe([(15, 0), (13, 10)], 8, False), "smoke", front @ shift(66, 132, 0))
    cashbox(p, front @ shift(-26, 54, 0))
    line = [(-102, 9, 262), (-136, 6, 253), (-151, -6, 184), (-148, -19, 95), (-135, -19, 66), (-104, -19, 63)]
    p.add(*tube(curve(line, 2), [3, 4, 4, 6, 6, 6, 6, 6, 5, 4, 3], 5), "vermilion")
    pack([p], image)


def payphone(image):
    p = Part("card")
    p.panel((0, 0, 0), 216, 148, 22, 13, "slate", seg=1)
    p.panel((0, 0, 20), 222, 150, 296, 19, "jade", bevel=7, seg=2)
    face = shift(0, -75, 0) @ FRONT
    p.panel((0, 167, -7), 224, 296, 9, 13, "mineral", face, seg=2)
    p.add(*boxy([(1, 118, 224), (7, 118, 224)], .1, 0, False, False), "jade", face @ shift(35, 192, 0))
    printed(p, face @ shift(35, 192, 7.2), 118, 224)
    cashbox(p, face @ shift(26, 48, 2))
    for z in (109, 259):
        p.panel((-70, z, 1), 74, 72, 12, 21, "slate", face, seg=1)
    seat = shift(-70, -92.4, 184) @ turn("Y", -90) @ FRONT
    receiver(p, seat, "jade")
    line = [(-70, -115, 82), (-75, -114, 44), (-92, -108, 27), (-119, -100, 29),
            (-138, -80, 55), (-141, -55, 93), (-129, -38, 123), (-109, -35, 126)]
    p.add(*tube(curve(line, 2), 5, 5), "nickel")
    pack([p], image)
