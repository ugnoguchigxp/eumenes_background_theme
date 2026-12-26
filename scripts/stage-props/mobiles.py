"""Two generations of touchscreen phones and an early mobile with a removable battery and rubber aerial."""

from kit import boxy, lathe, rings, rounded
from phones import FRONT, Part, artwork, keypad, shift, turn


def display(pose, width, height, radius=0, seg=1):
    p = Part("display", pose)
    points = rounded(width, height, radius, seg) if radius else [
        (-width / 2, -height / 2), (width / 2, -height / 2), (width / 2, height / 2), (-width / 2, height / 2)]
    p.add([(x, y, 0) for x, y in points], [range(len(points))], "print",
          uv=[artwork(.5 + x / width, .5 - y / height) for x, y in points])
    return p


def smartphone():
    case = Part("frame", shift(0, 0, 77) @ FRONT)
    case.panel((0, 0, -3.75), 74, 154, 7.5, 11, "titanium", bevel=.55, seg=7)
    case.panel((0, 0, 3.6), 72.7, 152.7, .58, 10.5, "glass-black", bevel=.18, seg=7)
    case.panel((0, 0, -4.05), 72.5, 152.5, .5, 10.5, "frost", seg=7)
    # A charging socket, two screws, loudspeaker and microphone on the bottom edge.
    edge = shift(0, -77, 0) @ FRONT
    case.dash((0, 0, .06), 9.4, 3, "seal", edge)
    case.dash((0, 0, .12), 6.8, .68, "titanium", edge)
    for side in (-1, 1):
        case.spot((side * 7, 0, .06), .72, "smoke", edge)
        for i in range(5):
            case.spot((side * (11 + 2.55 * i), 0, .06), .8, "seal", edge, 10)
        flank = shift(37 * side, 0, 0) @ turn("Y", 90 * side)
        for y in (-55, 55):
            case.dash((0, y, .06), 6.4, 1.2, "enamel-grey", flank, r=.15)
        for y in ([16] if side > 0 else [18, 33]):
            case.panel((0, y, -.15), 2.9, 18 if side > 0 else 12, .95, 1.43, "titanium", flank, .22)
    camera = Part("cameras", shift(18, 4, 134) @ turn("X", -90))
    # Local y points down the back.
    camera.panel((0, 0, 0), 31, 32, 1.85, 8, "frost", bevel=.54, seg=5)
    for x, y in [(-6.8, 7.8), (-6.8, -7.8), (6.4, 0)]:
        at = shift(x, y, 1.8)
        camera.add(*lathe([(7, 0), (7, 1.45), (6.55, 1.86), (6.1, 1.86), (6, 1.57)], 28, False), "titanium", at)
        camera.spot((0, 0, 1.63), 6.05, "glass-black", at, 28)
        camera.spot((0, 0, 1.7), 3.85, "lens", at, 24)
        camera.spot((0, 0, 1.76), 2.42, "glass-black", at, 20)
        camera.spot((1.5, -1.6, 1.82), .86, "titanium", at, 10)
    camera.spot((6.8, -10.6, 1.92), 2.85, "lamp-pale", n=20)
    camera.spot((6.8, 10.6, 1.92), 1.95, "smoke")
    return case, camera, display(shift(0, -4.25, 77) @ FRONT, 69, 149, 9, 8)


def readout(p, to):
    """Four digits made of seven short bars each, behind a dark window."""
    p.panel((0, 0, -.6), 44, 16, 1.4, 2, "glass-black", to, .38)
    for i, bars in enumerate(("bc", "abcdfg", "abcdefg", "acdfg")):
        at = to @ shift(7.4 * i - 6, 0, 1)
        for name, x, y, vertical in [
            ("a", 0, 4.4, False), ("b", 2.5, 2.2, True), ("c", 2.5, -2.2, True),
            ("d", 0, -4.4, False), ("e", -2.5, -2.2, True), ("f", -2.5, 2.2, True), ("g", 0, 0, False),
        ]:
            if name in bars:
                p.dash((x, y, 0), 1 if vertical else 4.3, 3.7 if vertical else 1, "led", at)
    for i in range(3):
        p.dash((-17 + i * 1.5, -2.9 + i, 1), 1, 2 + i * 2, "led", to)


def brick():
    phone = Part("shell")
    # Side profile of the moulding. Projecting ends bring the grille and microphone up to the face.
    rows = [(0, 52, -34), (2, 56, -36), (31, 56, -36), (35, 56, -34),
            (44, 56, -26), (46, 56, -25), (157, 56, -25), (160, 56, -26),
            (171, 56, -35), (174, 56, -36), (206, 56, -36), (210, 55, -34), (212, 51, -30)]
    loops = [[(x, y + (front + 16) / 2, z) for x, y in rounded(w, 16 - front, 4, 3)]
             for z, w, front in rows]
    phone.add(*rings(loops), "shell")
    battery = Part("battery", shift(0, 15.8, 106) @ turn("Z", 180) @ FRONT)
    battery.panel((0, 0, 0), 54, 208, 2, 4, "seal")
    battery.panel((0, 0, 1.7), 55, 210, 20, 5, "enamel-grey", bevel=2)
    battery.panel((0, 0, 21.4), 26, 17, 2, 2, "slate", bevel=.6)
    for y in (-4, 0, 4):
        battery.dash((0, y, 23.6), 19, 1.3, "smoke")
    for side in (-1, 1):
        at = shift(27.5 * side, 0, 0) @ turn("Y", side * 90)
        for i in range(7):
            battery.dash((-11 * side, -58 + i * 4.2, .14), 12, 2, "slate", at)
    for z, height, widths in [(190, 35, (23, 29, 34, 34, 29, 23)), (17, 21, (16, 20, 16))]:
        face = shift(0, -36, z) @ FRONT
        phone.panel((0, 0, -.4), 45, height, 1.8, 5, "enamel-cream", face, .7)
        for i, w in enumerate(widths):
            phone.dash((0, (i - (len(widths) - 1) / 2) * 4.25, 1.6), w, 2.15, "seal", face)
    panel = Part("keys", shift(0, -25, 101.5) @ FRONT)
    panel.panel((0, 0, -.4), 48, 108, 1.6, 3, "slate", bevel=.55)
    readout(panel, shift(0, 43, 1.2))
    keypad(panel, shift(0, 5.5, 1), 14.6, 13.6, 12, 10.6, 3.25, "shell")
    for i, (word, colour) in enumerate([("SND", "enamel-green"), ("CLR", "iron"), ("END", "velvet-wine"),
                                       ("STO", "iron"), ("RCL", "iron"), ("PWR", "iron")]):
        x, y = (i % 3 - 1) * 14.6, -29 - (i // 3) * 13
        panel.panel((x, y, 1), 12, 9, 3.15, 1.8, colour, bevel=.65, seg=2)
        panel.mark((x, y, 4.3), word, 2.9, "enamel-white")
    # A rubber whip on a knurled collar, a rotary switch and the volume rocker.
    rod = Part("aerial", shift(-15, 4, 212))
    rod.add(*lathe([(8, -1), (8, 3), (7.4, 4), (6.8, 4.5), (6.8, 10)], 20), "nickel")
    rod.add(*lathe([(6.9, 8), (6.9, 16), (5.4, 23), (3.8, 132),
                    (4.6, 134), (4.6, 141), (3.3, 143)], 16), "seal")
    for i in range(4):
        rod.add(*lathe([(7.35, 9 + i * 2), (7.35, 10 + i * 2)], 16, False, False), "slate")
    phone.add(*lathe([(7.5, 0), (7.5, 3), (6.5, 4), (6.5, 10), (5.5, 11)], 16), "slate", shift(14, 3, 211))
    phone.dash((14, 0, 222.2), 1.4, 5, "shell")
    phone.panel((0, 0, -.3), 11, 29, 2.4, 2, "slate", shift(28, -5, 143) @ turn("Z", 90) @ FRONT, .8)
    return phone, panel, rod, battery


def iphone(small=False):
    """The 2007 phone, 61 by 115 by 11.6. Its two-piece back rolls up to the bright metal bezel."""
    p = Part("case", shift(0, 0, 57.5) @ FRONT)
    seg = 3 if small else 8
    # Cut the shell at the antenna cover, leaving a straight seam even across the curved edges.
    half = [(-5.8, 5.1), (-5.1, 2.65), (-3.4, .85), (-1, .1), (3.7, .1)]
    for s, colour in [(-1, "seal"), (1, "nickel")]:
        loops = []
        for z, inset in half[::2] if small else half:
            arc = rounded(61 - 2 * inset, 115 - 2 * inset, 10 - inset, seg)
            outline = [(x, y, z) for x, y in arc if s * y > 0]
            ends = [(s * (30.5 - inset), -35, z), (-s * (30.5 - inset), -35, z)]
            loops.append([ends[0], *outline, ends[1]])
        p.add(*rings(loops, True, False), colour)
    p.add(*boxy([(3.45, 61, 115), (4.65, 61, 115), (5.68, 59, 113)], 10, seg, False), "nickel")
    p.add(*boxy([(5.52, 58, 112), (5.76, 57, 111)], 8.3, seg, False), "glass-black")
    # Slotted earpiece and the round Home button, with the old hollow square.
    p.dash((0, 47.3, 5.9), 13, 2.35, "slate")
    p.spot((0, -47.25, 5.91), 6.1, "slate", n=16 if small else 36)
    p.spot((0, -47.25, 6), 5.7, "seal", n=16 if small else 36)
    p.dash((0, -47.25, 6.1), 4.75, 4.75, "shell", r=1)
    p.dash((0, -47.25, 6.18), 3.8, 3.8, "seal", r=.72)
    back = turn("Y", 180)
    p.spot((-21, 47, 5.91), 3.05, "slate", back)
    p.spot((-21, 47, 6), 2.36, "glass-black", back)
    p.spot((-21, 47, 6.1), 1.22, "lens", back, 10)
    # Dark fruit and leaf on the brushed aluminium.
    apple = [(0, 6), (-4, 7), (-7, 5), (-8, 2), (-7, -3), (-4, -7), (-2, -8),
             (0, -7.5), (3, -8), (5, -7), (8, -3), (5.5, -1), (5, 2), (7.1, 5), (4, 7)]
    p.add([(x, y + 20, 5.95) for x, y in apple], [range(len(apple))], "seal", back)
    p.add([(0, 27.6, 5.95), (2.8, 28.5, 5.95), (4.3, 32.5, 5.95), (1.4, 31.2, 5.95)],
          [(0, 1, 2, 3)], "seal", back)
    p.mark((0, -20, 5.97), "iPhone", 3, "slate", back)
    if not small:
        p.mark((0, -26, 5.97), "8 GB", 1.65, "slate", back)
        p.dash((0, 47.3, 6), 11.3, 1.55, "seal")
        p.spot((-18, 0, .08), 2.4, "seal", shift(0, 57.5, 0) @ turn("X", -90))
        p.panel((16, 0, -.25), 10.5, 3, 1, 1.4, "nickel", shift(0, 57.5, 0) @ turn("X", -90), .3)
        for y, length in [(37, 6), (19, 20)]:
            p.panel((0, y, -.3), 3, length, 1.05, 1.4, "nickel", shift(-30.5, 0, 0) @ turn("Y", -90), .32)
        bottom = shift(0, -57.5, 0) @ FRONT
        p.dash((0, 0, .1), 24, 3.4, "glass-black", bottom, r=.5)
        for s in (-1, 1):
            for i in range(5):
                p.spot((s * (14.3 + i * 1.55), 0, .1), .49, "glass-black", bottom, 8)
    return p, display(p.pose @ shift(0, 0, 5.9), 49.3, 74)
