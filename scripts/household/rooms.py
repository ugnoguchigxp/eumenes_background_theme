"""What the rooms themselves are made of: floors, walls, doors, windows, what hangs from the ceiling, and the garden's fixtures.
What goes on and on (a floor, a wall) is one piece that is laid side by side with itself."""
import math


from furniture import SIDEWAYS, UPRIGHT, moved_to, slab
from kit import TAU, V, Shape, again, along, bends, cornered, ease, empty, fit, lathe, line, mirror, oval, rounded, rounds, shaped, turned_to
from fittings import carcass, handle, pair


def upright(s, outline, y0, y1, mat, bevel=1.5, holes=(), at=(0, 0)):
    """Something flat that stands, its face to the front: the outline is (wide, high), its thickness from y0 back to y1."""
    p = Shape().plate(outline, 0, y1 - y0, mat, bevel=bevel, holes=holes)
    return s.also(p.moved(moved_to(at[0], y1, at[1]) @ UPRIGHT))


def frame(s, x0, x1, z0, z1, y0, y1, thick, mat, across=None, bevel=1.2, foot=True):
    """Four bars round an opening; `across`: the wood of the bars that lie."""
    for a, b in ((x0, x0 + thick), (x1 - thick, x1)):
        s.block((a, y0, z0), (b, y1, z1), mat, bevel)
    for a, b in ((z0, z0 + thick), (z1 - thick, z1))[0 if foot else 1:]:
        s.block((x0 + thick, y0, a), (x1 - thick, y1, b), across or mat, bevel, "-x +x")
    return s


# ---- Floors, walls, ceiling --------------------------------------------------------------------------------

def floorboards():
    """Boards of 90 x 910 mm laid with their ends in turn; the next piece fits to this one on every side."""
    b = Shape().block((0, 0, -12), (909.6, 89.6, 0), "oak", 0.7, "-z")
    b.many("board", [(V(x * 910 - 910 + (455 if k % 2 else 0), k * 90 - 450, 12),) for k in range(10) for x in range(2)], None)


def entry_tile():
    """Four tiles of 300 mm with their joints; what one walks on is one level."""
    root = empty("tiles")
    t = Shape()
    t.boxed(cornered(296, 296, 2, 2), rounds([(-1, 0), (0, 0), (0, 10, 1.4), (-3, 10)], 2), "tile", foot=False)
    t.many("tile", [(V(x * 150, y * 150, 0),) for x in (-1, 1) for y in (-1, 1)], root)
    Shape().flat([(-300, -300), (300, -300), (300, 300), (-300, 300)], 8.6, "grout").object("joint", V(0, 0, 0), root)


def entry_step():
    """The step between the tiles and the floorboards: one long timber with its upper edge taken off, and the riser below it."""
    root = empty("step")
    s = Shape()
    bar = Shape().plate(shaped([(-60, 128), (60, 128), (60, 180), (-60, 180, 14)], 3), -900, 900, "oak", bevel=1)
    s.also(bar.moved(SIDEWAYS))
    s.object("timber", V(0, 0, 128), root)
    Shape().block((-900, -46, 0), (900, 60, 128), "oak", 0.8, "+z").object("riser", parent=root)


def wall():
    """A metre of wall with its skirting. Both may be drawn out to any length; `corner` ends the skirting where the wall turns out."""
    root = empty("wall")
    Shape().block((-500, 0, 0), (500, 100, 2400), "plaster", 0).object("plaster", V(-500, 0, 0), root)
    side = [(0, 0), (0, 60), (-6, 60, 2.6), (-9, 56, 2), (-9, 0)]
    s = Shape().plate(shaped(side, 2), 0, 1000, "white-paint", bevel=0)
    s.moved(moved_to(-500, 0, 0) @ SIDEWAYS).object("skirting", V(-500, 0, 0), root)
    c = Shape()
    rows = rounds([(9, 0), (9, 56, 2), (6, 60, 2.6), (0, 60)])
    c.spun(rows, 4, "white-paint", TAU / 4, -TAU / 4)
    c.object("corner", V(500, 0, 0), root)


def ceiling():
    """A square of ceiling, seen from below, and in its middle the socket from which a lamp hangs. Its origin is its underside."""
    root = empty("ceiling")
    Shape().block((-900, -900, 0), (900, 900, 12), "plaster", 0).object("panel", parent=root)
    s = Shape()
    s.spun(rounds([(0, -11), (30, -11, 2), (34, -9, 2), (35, 0)]), 24, "white-body")
    s.object("socket", parent=root)
    k = Shape().flat(rounded(3, 13, 1, 1), 0, "well", down=True)
    k.many("slot", [(V(x, 0, -11.2),) for x in (-13, 13)], root)


# ---- Doors -------------------------------------------------------------------------------------------------

def lever(root, at, plate=(34, 150), keyhole=False, turn=1, through=0.0):
    """A lever on its plate on the front of a door, and the same at its back if the door is `through` thick."""
    x, y, z = at
    s = Shape()
    p = Shape().plate(rounded(plate[0], plate[1], plate[0] / 2 - 1 if keyhole else 6, 4), 0, 5, "nickel", bevel=1.2)
    s.also(p.moved(UPRIGHT))
    if keyhole:
        c = Shape().spun(rounds([(9, 4), (9, 8, 1), (0, 8)]), 16, "steel")
        c.flat(rounded(2.2, 8, 1, 1), 8.1, "well")
        s.also(c.moved(moved_to(0, 0, -plate[1] / 2 + 24) @ UPRIGHT))
    base = empty("handle", V(x, y, z), root)
    plates = s.many("plate", [(V(x, y, z),)], base)
    h = Shape()
    h.post((0, -4, 0), (0, -16, 0), 12, 11, "nickel", 16, 1, (False, True))
    way = along(bends([(0, -10, 0), (0, -50, 0), (turn * 118, -50, 0)], 14, 14))
    fat = lambda t: 1 if t < 0.985 else 0.75
    h.rod(way, [0, *(t for t in fit(way, 6, even=0.1) if 0 < t < 0.98), 0.98, 1], lambda t, a: (6.5 * fat(t) * math.cos(a), (6.5 + 2 * ease(t, 0.3, 0.5)) * fat(t) * math.sin(a)), 10, "nickel", up=(0, 0, 1), ends=(False, True))
    levers = h.many("lever", [(V(x, y, z),)], base)
    if through:
        inside = V(x, y + through, z)
        back = empty("handle-inside", inside, root)
        for one in (plates, levers):
            again(one, inside, scale=(1, -1, 1), parent=back)


def door_handle():
    """The handle of the front door by itself: a long plate with its lever and a keyhole; its origin is on the door's face."""
    root = empty("door-handle")
    lever(root, (0, 0, 0), plate=(46, 240), keyhole=True, turn=-1)


def front_door():
    """The front door in its frame, with a narrow pane of frosted glass beside it. Both faces are made; the handle is a file by itself."""
    root = empty("door")
    s = Shape()
    frame(s, -600, 600, 0, 2150, -70, 70, 40, "oak-up", "oak", foot=False)
    s.block((290, -70, 0), (330, 70, 2110), "oak-up", 1.2, "+z")
    s.block((-560, -70, 0), (560, 70, 18), "grey-body", 2, "-x +x")
    for z in (18, 2080):
        s.block((330, -30, z), (560, 30, z + 30), "oak", 1.2, "-x +x")
    s.object("frame", parent=root)
    Shape().block((330, -5, 48), (560, 5, 2080), "frosted", 0, "-x +x -z +z").object("side-window", V(445, 0, 48), root)
    leaf = empty("leaf", V(-557, -22, 20), root)
    d = Shape()
    # Boards that stand side by side, the joints between them open a little; a rail below and above.
    n = 6
    w = 843 / n
    b = Shape().block((0, -22, 22), (w - 3, 22, 2106), "oak-up", 2.4)
    b.many("plank", [(V(-557 + k * w + 1.5, 0, 0),) for k in range(n)], leaf)
    d.block((-556, -18, 21), (286, 18, 2107), "oak-up", 0)
    d.object("core", V(-557, -22, 20), leaf)
    h = Shape().post((0, -26, 0), (0, -26, 110), 8, 8, "nickel", 10, 1.5)
    h.many("hinge", [(V(-560, 0, z),) for z in (220, 1010, 1800)], root)


def room_door():
    """A plain door of wood in its frame: a lever on both faces, three hinges."""
    root = empty("door")
    s = Shape()
    frame(s, -430, 430, 0, 2070, -60, 60, 35, "white-paint", foot=False)
    for a, b in ((-395, -383), (383, 395)):
        s.block((a, 18, 0), (b, 34, 2035), "white-paint", 0.8, "-x +z" if a < 0 else "+x +z")
    s.object("frame", parent=root)
    leaf = empty("leaf", V(-392, -18, 8), root)
    Shape().block((-392, -18, 8), (392, 18, 2031), "oak-up", 1.6).object("board", V(-392, -18, 8), leaf)
    lever(leaf, (336, -18, 1000), turn=-1, through=36)
    h = Shape().post((0, -22, 0), (0, -22, 90), 6, 6, "nickel", 10, 1.2)
    h.many("hinge", [(V(-394, 0, z),) for z in (200, 990, 1780)], root)


def shoe_cabinet():
    """A cupboard for shoes that seems to float: its bottom board and what is under it are seen from the floor. Two open
    niches beside the doors; keys may lie on its top."""
    root = empty("cabinet")
    wide, deep = 1200.0, 380.0
    front = 20 - deep / 2
    s = Shape()
    s.also(carcass(800, deep - 20, 260, 872, "oak-up", "inside", (460, 660)).shift(V(200, 10, 0)))
    s.also(carcass(400, deep - 20, 460, 872, "oak-up", "oak", (660,)).shift(V(-400, 10, 0)))
    slab(s, wide + 10, deep + 5, 872, 900, corner=6, bevel=3)
    s.block((-590, deep / 2 - 40, 0), (590, deep / 2, 460), "oak", 1, "+z")
    s.object("case", parent=root)
    doors = empty("doors", parent=root)
    pair(doors, 800, 262, 870, front, 330)
    doors.location = V(0.2, 0, 0)


# ---- Windows -----------------------------------------------------------------------------------------------

def sashes(root, x0, x1, z0, z1, y, grip, bar=42.0):
    """Two panes that slide past each other: the left one, and the same turned round behind it."""
    n = empty("pane-left", V(x0, y, z0), root)
    s = frame(Shape(), x0, x1, z0, z1, y - 14, y + 14, bar, "alu", bevel=1.5)
    for side in (-1, 1):
        a, b = sorted((y + side * 13, y + side * 16.5))
        s.block((grip - 9, a, (z0 + z1) / 2 - 60), (grip + 9, b, (z0 + z1) / 2 + 60), "dark-plastic", 0.4)
    s.object("frame", V(x0, y, z0), n)
    Shape().block((x0 + bar, y - 3, z0 + bar), (x1 - bar, y + 3, z1 - bar), "pane", 0, "-x +x -z +z").object("glass", V(x0, y, z0), n)
    mirror(n, "pane-right", V(-x0, -y, z0))


def tracks(s, wide, foot):
    """The channels in which the panes run, below and above."""
    for y in (-34, 0, 34):
        s.block((-wide, y - 2, foot), (wide, y + 2, foot + 9), "alu", 0.6, "-x +x -z")


def window():
    """A window at the height of a table: two panes in a frame, a sill of wood that stands out into the room, and the catch."""
    root = empty("window")
    s = Shape()
    frame(s, -600, 600, 0, 1000, -50, 50, 30, "alu", bevel=1.5)
    tracks(s, 570, 30)
    s.object("frame", parent=root)
    slab(Shape(), 1290, 150, -24, 0, corner=4, bevel=3, at=(0, -65)).object("sill", V(0, -65, -24), root)
    sashes(root, -568, 22, 40, 966, -17, -545)
    catch(root, 480)


def catch(root, high):
    c = Shape()
    c.block((-9, -44, -26), (9, -30, 26), "nickel", 2)
    c.post((0, -44, -6), (0, -52, -6), 8, 8, "nickel", 12, 1, (False, True))
    way = line([(0, -49, -6), (3, -50, 10), (12, -50, 26), (24, -50, 32)])
    c.rod(way, fit(way, 5, even=0.3), oval(9, 4), 8, "nickel", up=(0, 1, 0))
    c.shift(V(1, 0, high)).object("catch", V(1, -44, high), root)


def french_window():
    """The window to the garden: its frame lies in the floor, two high panes slide in it, and a step of metal is seen outside."""
    root = empty("window")
    s = Shape()
    frame(s, -850, 850, 0, 2050, -50, 50, 32, "alu", bevel=1.5)
    tracks(s, 818, 32)
    s.block((-850, 50, 0), (850, 82, 20), "alu", 2, "-y")
    s.object("frame", parent=root)
    sashes(root, -816, 24, 42, 2014, -17, -790, 48)
    catch(root, 960)


def curtain_rail():
    """A rail with its runners and end pieces, on three holders. It hangs from the wall behind it; its origin is the middle of its top."""
    root = empty("rail")
    s = Shape()
    # A channel that is open below.
    side = [(-9, 0, 2), (-9, -22), (-4, -22), (-4, -20), (-7, -20), (-7, -2), (7, -2), (7, -20), (4, -20), (4, -22), (9, -22), (9, 0, 2)]
    s.also(Shape().plate(shaped(side, 2), -900, 900, "white-body", bevel=0).moved(SIDEWAYS))
    s.object("rail", parent=root)
    e = Shape().block((0, -11, -25), (16, 11, 2), "white-body", 2.5)
    e.many("end", [(V(900, 0, 0),), (V(-900, 0, 0), turned_to((0, 0, 1), math.pi))], root)
    h = Shape()
    h.block((-14, -11, 0), (14, 60, 4), "white-body", 1)
    h.block((-14, 56, -30), (14, 60, 26), "white-body", 1)
    h.many("holder", [(V(x, 0, 0),) for x in (-760, 0, 760)], root)
    r = Shape()
    r.block((-5, -3, -26), (5, 3, -12), "white-plastic", 1.2)
    eye = line([(0, 0, -25), (0, 5, -30), (0, 0, -36), (0, -5, -30), (0, 0, -25)])
    r.rod(eye, [0, 0.25, 0.5, 0.75, 1], lambda t, a: (1.2 * math.cos(a), 1.2 * math.sin(a)), 4, "white-plastic", up=(1, 0, 0), ends=(False, False))
    r.many("runner", [(V(-855 + 1710 * k / 18, 0, 0),) for k in range(19)], root)


def sheer_curtain():
    """One curtain of thin cloth as it hangs: folds that are tight above and open out below, a band at the top, a hem at the foot.
    Its origin is the middle of its upper edge."""
    wide, high, folds = 820.0, 1980.0, 9
    s = Shape()

    def at(u, z):
        k = z / high
        a = u * folds * TAU + 0.7 * math.sin(u * 9 + 1) * k
        deep = 22 + 26 * k ** 0.6 * (1 + 0.35 * math.sin(u * 13 + 2 * k))
        x = (u - 0.5) * wide * (1 + 0.05 * k) + 9 * k * math.sin(2 * a + 0.6)
        return V(x, deep * math.sin(a) + 10 * k * math.sin(u * 5), -z)
    us = [i / (folds * 8) for i in range(folds * 8 + 1)]
    # Down and, for the hem, up again on the inner side.
    s.grid(lambda z, u: at(u, z), [0, 70, 500, 1100, 1600, high - 100, high], us, lambda z, u: "sheer-hem" if z < 70 or z > high - 100 else "sheer", flip=True)
    s.object("curtain")


# ---- Light and current -------------------------------------------------------------------------------------

def ceiling_light():
    """A flat lamp for a room: its cover of milky plastic on a shallow case. It hangs from its origin on the ceiling."""
    root = empty("light")
    lathe("case", [(rounds([(0, -26), (226, -26), (232, -24, 2), (232, -8, 5), (90, 0), (0, 0)]), "white-body")], 48, 4, root)
    lathe("cover", [(rounds([(0, -96), (120, -92, 300), (214, -66, 70), (240, -30, 20), (238, -20), (232.6, -20)], 3), "opal")], 48, 4, root)


def entry_light():
    """A small lamp for the entrance: a shade of frosted glass open below, and in it a bulb of its own that is seen by day too."""
    root = empty("light")
    lathe("holder", [(rounds([(0, -44), (17, -44, 2), (19, -14, 3), (52, -10, 3), (55, 0), (0, 0)]), "brass")], 24, 4, root)
    wall = [(74, -168), (76, -166, 1), (72, -70, 26), (19, -34)]
    inner = [(17, -37), (69, -72, 24), (73, -166), (74, -168)]
    lathe("shade", [(rounds(wall, 3), "frosted"), (rounds(inner, 3), "frosted")], 32, 4, root)
    lathe("bulb", [(rounds([(0, -122), (24, -112, 16), (27, -86, 18), (12, -62, 8), (12, -44)], 3), "opal")], 16, 4, root)


def socket():
    """A plate on the wall with two sockets, each of two slots. Its origin is on the wall, in the plate's middle."""
    root = empty("socket")
    s = Shape()
    slots = [rounded(2.6, 9, 0.4, 1, x, z) for z in (22, -22) for x in (-6.4, 6.4)]
    p = Shape()
    p.boxed(cornered(70, 120, 6, 3), rounds([(0, 0), (0, 4.4, 2), (-4, 7, 2), (-14, 7)]), "white-body", foot=False, head=False)
    face = cornered(70, 120, 6, 3)(14)[0]
    p.flat(face, 7, "white-body", slots)
    for hole in slots:
        p.hollow(hole, 7, 6, "well")
    s.also(p.moved(UPRIGHT))
    s.object("plate", parent=root)
    e = Shape()
    e.also(Shape().boxed(cornered(34, 36, 3, 2), rounds([(0, 7), (0, 7.8, 0.5), (-0.8, 7.8), (-0.8, 7)], 1), "white-body", foot=False, head=False).moved(UPRIGHT))
    e.many("rim", [(V(0, 0, z),) for z in (22, -22)], root)


def wall_switch():
    """A plate on the wall with two wide switches, one above the other; each tips on its middle. Its origin is on the wall."""
    root = empty("switch")
    p = Shape()
    out = cornered(70, 120, 6, 3)
    hole = rounded(44, 84, 2, 1)
    p.boxed(out, rounds([(0, 0), (0, 4.4, 2), (-4, 7, 2), (-9, 7)]), "white-body", foot=False, head=False)
    p.flat(out(9)[0], 7, "white-body", [hole])
    p.hollow(hole, 7, 5, "well")
    p.moved(UPRIGHT).object("plate", parent=root)
    k = Shape()
    k.boxed(cornered(43, 41, 1.6, 2), rounds([(0, 2), (0, 9.4, 0.7), (-3, 9.8), (-20, 9)], 1), "white-body", foot=False)
    k.moved(UPRIGHT)
    for n, z in enumerate((20.9, -20.9)):
        k.many("key", [(V(0, 0, z), turned_to((1, 0, 0), 0.03))], root).name = f"key-{n + 1}"
    m = Shape().block((-3, -10.2, -15.6), (3, -9.2, -14.2), "print-green", 0, "+y")
    m.many("mark", [(V(0, 0, z),) for z in (20.9, -20.9)], root)


def air_conditioner():
    """The part of an air conditioner that hangs indoors: slits on its top, the flap over its outlet shut. It is off."""
    root = empty("air-conditioner")
    x = 400.0
    side = shaped([(0, 0, 2), (-120, 0, 30), (-214, 62, 34), (-222, 284, 22), (0, 284, 2)][::-1], 4)
    s = Shape().plate(side, -x, x, "white-body", bevel=5).moved(SIDEWAYS)
    s.object("body", parent=root)
    g = Shape().block((-368, -4, -0.4), (368, 4, 0.6), "well", 0, "-z")
    g.many("slit", [(V(0, y, 284),) for y in range(-186, -30, 17)], root)
    # The line between the front, that opens, and the rest.
    l = Shape().block((-x - 0.3, -223, 77), (x + 0.3, -216, 79), "well", 0, "+y")
    l.object("joint", V(0, -219, 78), root)
    axle = V(0, -124, 5)
    flap = empty("flap", axle, root)
    way = line([V(0, -122, -1.6), V(0, -160, 13), V(0, -206, 50), V(0, -222, 70)])
    f = Shape().sheet(lambda t, v: way(t) + V(v * 362, 0, 0), [0, 0.2, 0.45, 0.7, 0.9, 1], [-1, 1], 3, "white-body")
    f.object("flap", axle, flap)
    d = Shape().block((-2, -1, -2), (2, 0, 2), "print-green", 0, "+y")
    d.object("light", V(330, -222.4, 108), root)


# ---- In the garden -----------------------------------------------------------------------------------------

def drying_rack():
    """Two posts in heavy feet, each with a bracket of two hooks, and two poles that lie in them."""
    root = empty("rack")
    f = Shape()
    f.boxed(cornered(300, 300, 40, 3), rounds([(-2, 0), (0, 70, 12), (-14, 90, 8), (-60, 92)], 2), "concrete")
    f.post((0, 0, 90), (0, 0, 1560), 16, 16, "steel", 12, 2, (False, True))
    way = along(bends([(0, -230, 1512), (0, -230, 1470), (0, 230, 1470), (0, 230, 1512)], 18, 14))
    f.rod(way, [0, *(t for t in fit(way, 8, even=0.1) if 0 < t < 1), 1], lambda t, a: (6 * math.cos(a), 6 * math.sin(a)), 8, "steel", up=(1, 0, 0))
    for y in (-172, 172):
        f.post((0, y, 1470), (0, y, 1512), 6, 6, "steel", 8, 2, (False, True))
    f.many("stand", [(V(x, 0, 0),) for x in (-900, 900)], root)
    p = Shape().post((-1150, 0, 0), (1150, 0, 0), 15, 15, "steel", 12, ends=(False, False))
    for end in (-1, 1):
        p.post((end * 1120, 0, 0), (end * 1165, 0, 0), 16.4, 16.4, "blue-plastic", 12, 3)
    p.many("pole", [(V(0, y, 1491),) for y in (-201, 201)], root)


def outdoor_tap():
    """A tap on a post of its own that stands on a slab: a cross to turn it and a spout that a hose is pushed on."""
    root = empty("tap")
    s = Shape()
    s.boxed(cornered(360, 360, 14, 2), rounds([(-1, 0), (0, 50, 5), (-8, 50)]), "concrete")
    s.boxed(cornered(90, 90, 10, 3), rounds([(0, 48), (0, 760, 8), (-20, 762)]), "stoneware", foot=False)
    s.object("post", parent=root)
    b = Shape()
    b.post((0, -44, 640), (0, -52, 640), 19, 18, "brass", 16, 1.5, (False, True))
    way = along(bends([(0, -48, 640), (0, -128, 640), (0, -128, 584)], 26, 14))
    b.rod(way, [0, *(t for t in fit(way, 10, even=0.1) if 0 < t < 1), 1], lambda t, a: (11 * math.cos(a), 11 * math.sin(a)), 12, "brass", up=(1, 0, 0), ends=(False, False))
    nozzle = rounds([(6.4, 600), (6.4, 552), (9, 552, 1), (9.4, 562), (8, 566), (8.4, 582), (15, 586, 2), (15, 598, 2), (10, 600)], 1)
    b.also(Shape().spun(nozzle, 14, "brass").shift(V(0, -128, 0)))
    b.also(Shape().spun(rounds([(12, 640), (13, 660, 1), (9, 666), (9, 676), (5, 678), (5, 688)]), 14, "brass").shift(V(0, -86, 0)))
    b.object("body", V(0, -44, 640), root)
    h = Shape()
    h.spun(rounds([(9, 684), (10, 690, 2), (8, 697, 3), (0, 698)]), 12, "brass")
    for k in range(2):
        c, d = math.cos(k * math.pi / 2), math.sin(k * math.pi / 2)
        h.post((-29 * c, -29 * d, 690), (29 * c, 29 * d, 690), 5, 5, "brass", 8, 2)
    h.shift(V(0, -86, 0)).object("cross", V(0, -86, 684), root)
