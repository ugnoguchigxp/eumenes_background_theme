"""What one cooks, eats and washes up with, and what is packed away in the kitchen."""
import math

from mathutils import Matrix

from kit import MM, TAU, V, Shape, again, bends, circle, cornered, curve, ease, empty, fit, lathe, line, mix, oval, ring, rounded, rounds, set_so, steps, table, turned_to, wire


def carved(s, xs, half, thick, middle, mat, sides=12, square=2.0):
    """A long thing along x: at each x how wide it is (half), how thick, and how high its middle runs. `square`: 2 is
    round, more is squarer; all but `sides` and `mat` may be functions of x."""
    def at(x, a):
        k = 2 / (square(x) if callable(square) else square)
        c, z = math.cos(a), math.sin(a)
        return V(x, half(x) * math.copysign(abs(c) ** k, c), middle(x) + thick(x) / 2 * math.copysign(abs(z) ** k, z))
    return s.grid(at, xs, ring(sides), mat, flip=True, shut_v=True)


def rivets(s, places, r, high=None, mat="polished"):
    high = high or r * 0.55
    for p, up in places:
        turn = V(0, 0, 1).rotation_difference(up)
        one = Shape().spun(curve([(r, 0), (r * 0.8, high * 0.73), (0, high)], 2), 8, mat)
        s.also(one.moved(Matrix.Translation(p) @ turn.to_matrix().to_4x4()))


# ---- For cooking -------------------------------------------------------------------------------------------

def cutting_board():
    """A thick board glued up of strips, with a hole to hang it by."""
    wide, deep, high = 320.0, 200.0, 24.0
    outline = cornered(wide, deep, 16, 5)(0)[0]
    s = Shape().plate(outline, 0, high, "beech", bevel=2.2, holes=[circle(11, 14, -wide / 2 + 27, 0)], side=lambda n: "beech-end" if abs(n.x) > 0.75 else "beech")
    s.object("board")


def saucepan():
    """An enamelled pan with a dark edge, a wooden handle held by a riveted shoe, and a lid with a knob."""
    root = empty("pan")
    wall = 75.0
    lathe("pan", [
        (curve([(0, 0.6), (52, 0.6), (56, 0), (64, 2.4), (72, 12), (wall, 26), (wall, 50), (wall, 74)], 11), "enamel"),
        (rounds([(wall, 74), (wall + 3, 76.4, 1.2), (wall + 2, 79, 1.2), (wall - 2.4, 78, 1.4)]), "enamel-edge"),
        (curve([(wall - 2.4, 78), (wall - 2.4, 50), (wall - 2.4, 27), (69, 13.4), (62, 5), (52, 2.8), (0, 2.8)], 10), "enamel")], 40, 4, root)
    h = Shape()
    shoe = line([(wall - 1, 0, 56), (wall + 8, 0, 57), (wall + 22, 0, 60), (wall + 40, 0, 64)])
    h.rod(shoe, fit(shoe, 4, even=0.6), oval(lambda t: 26 - 9 * ease(t, 0, 0.5), lambda t: 13 - 1 * t), 8, "steel", ends=(False, True))
    grip = line([(wall + 28, 0, 61.6), (wall + 60, 0, 69), (wall + 110, 0, 78), (wall + 152, 0, 82)])
    broad = table([(0, 13.6), (0.2, 17), (0.6, 21), (0.88, 22), (0.97, 17), (1, 9)])
    h.rod(grip, [0, 0.2, 0.45, 0.7, 0.88, 0.96, 1], oval(lambda t: broad(t), lambda t: broad(t) * 0.72), 8, "beech")
    rivets(h, [(V(wall + 14, y, 65.2), V(-0.2, 0, 1)) for y in (-5, 5)], 2.6)
    h.object("handle", V(wall, 0, 56), root)
    loop = line([(wall + 146, 0, 82), (wall + 156, -7, 83), (wall + 166, 0, 84), (wall + 156, 7, 83)], closed=True)
    r = Shape().swept(loop, steps(10), oval(2.4, 2.4), ring(4), "steel", closed=True)
    r.object("eye", V(wall + 150, 0, 82), root)
    top = 79.0
    lathe("lid", [
        (curve([(0, top + 13), (40, top + 9), (68, top - 1), (71, top - 3)], 4), "enamel"),
        (rounds([(71, top - 3), (73.4, top - 3), (74, top, 0.8), (wall + 2.6, top, 1), (wall + 2.6, top + 2.6, 1.2), (wall, top + 3)]), "enamel-edge"),
        (curve([(wall, top + 3), (62, top + 7.4), (36, top + 14), (11, top + 17), (9, top + 19), (8, top + 24), (13, top + 30), (16, top + 34), (13.6, top + 38), (0, top + 39.6)], 13), "enamel")], 40, 4, root)


def ladle():
    """A steel ladle, at rest on its bowl and on the hook at its other end."""
    s = Shape()
    r = 38.0
    bowl = curve([(0, -r), (r * 0.42, -r * 0.92), (r * 0.8, -r * 0.62), (r * 0.98, -r * 0.2), (r, -1), (r - 0.4, 0.2), (r - 1.1, -1), (r * 0.95, -r * 0.2), (r * 0.77, -r * 0.6), (r * 0.4, -r * 0.88), (0, -r + 1.1)], 14)
    s.spun(bowl, 28, "polished")
    s.shift(V(0, 0, r))
    way = line([(r - 3.4, 0, r - 14), (r + 1, 0, r + 6), (r + 12, 0, r + 28), (r + 52, 0, r + 66), (r + 122, 0, r + 110), (r + 168, 0, r + 130), (r + 184, 0, r + 128), (r + 188, 0, r + 116)])
    wide = table([(0, 15), (0.08, 17), (0.16, 13), (0.4, 11), (0.75, 17), (0.93, 18), (1, 11)])
    s.rod(way, fit(way, 14, even=0.5), oval(lambda t: wide(t), lambda t: 2.4), 8, "steel")
    s.moved(Matrix.Rotation(math.radians(28), 4, "Y")).laid(r + 90).object("ladle")


def spatula():
    """A turner of beech: its blade is thin at the front and worn a little on one side."""
    half = table([(0, 0), (1.5, 17), (6, 24), (16, 28.6), (40, 30.4), (62, 28), (84, 16), (104, 8.6), (140, 7), (220, 7.4), (280, 8.4), (294, 7), (299, 3.6), (300, 0)])
    thick = table([(0, 1.4), (16, 2.6), (60, 6), (96, 9.6), (140, 12), (240, 13), (292, 12), (300, 5)])
    high = table([(0, 12), (30, 9), (70, 5.6), (110, 6.4), (200, 8), (300, 7)])
    s = Shape()
    carved(s, [0, 1.5, 6, 16, 40, 62, 74, 86, 104, 140, 210, 280, 294, 299, 300], half, thick, high, "beech", 12, square=lambda x: mix(4.5, 2.2, ease(x, 40, 110)))
    s.laid(110).object("spatula")


def whisk():
    """Six loops of thin wire in a handle. It lies on the loops and on the end of the handle."""
    root = empty("whisk")
    h = Shape()
    grip = curve([(0, 0), (7, 0.6), (9.6, 4), (10.4, 14), (9, 40), (10.6, 78), (11, 108), (9, 118), (7.6, 121), (7.4, 130), (6, 131.4), (0, 131.4)], 14)
    h.spun(grip, 14, "steel")
    h.moved(Matrix.Rotation(math.radians(90), 4, "Y"))
    eye = line([(1, 0, 0), (-8, 6, 0), (-15, 0, 0), (-8, -6, 0)], closed=True)
    h.swept(eye, steps(10), oval(2.6, 2.6), ring(5), "steel", closed=True)
    half = [(128, 0, 3.4), (150, 0, 6.6), (184, 0, 21), (216, 0, 31), (246, 0, 30), (268, 0, 18), (276, 0, 0)]
    loop = line([*half, *[(x, 0, -z) for x, _, z in half[-2::-1]]])
    w = Shape().swept(loop, fit(loop, 20, even=0.3), oval(1.7, 1.7), ring(4), "polished", up=(0, 1, 0))
    lean = math.atan2(31 - 10.4, 226 - 14)
    turn = turned_to((0, 1, 0), -lean)
    lift = V(-130, 0, 10.84)
    for o in (h.object("handle", parent=root),):
        set_so(o, turn).location = lift * MM
    w.many("loop", [(lift + turn @ V(), turn @ turned_to((1, 0, 0), k * math.pi / 6)) for k in range(6)], root)


def frying_pan():
    """A coated pan whose handle is held by a riveted steel shoe."""
    root = empty("pan")
    r = 120.0
    lathe("pan", [
        (curve([(0, 1.6), (72, 1.6), (75, 0), (86, 0), (89, 2), (100, 9), (112, 26), (r, 43), (r + 2.4, 45.4)], 14), "pan"),
        (curve([(r + 2.4, 45.4), (r + 1.6, 46.8), (r - 1.4, 45.4), (109, 26.6), (98, 11), (87, 5.2), (76, 4.4), (0, 4.4)], 12), "pan-inside")], 48, 4, root)
    h = Shape()
    shoe = line([(108, 0, 28), (122, 0, 35), (146, 0, 42), (170, 0, 46)])
    h.rod(shoe, fit(shoe, 4, even=0.6), oval(lambda t: 40 - 16 * ease(t, 0, 0.6), lambda t: 9 + 4 * t), 8, "steel")
    grip = line([(160, 0, 44.4), (200, 0, 52), (260, 0, 62), (310, 0, 66)])
    broad = table([(0, 27), (0.1, 28), (0.5, 24), (0.8, 27), (0.95, 23), (1, 13)])
    h.rod(grip, [0, 0.1, 0.35, 0.6, 0.8, 0.92, 0.98, 1], oval(lambda t: broad(t), lambda t: 17 - 3 * t), 10, "dark-plastic")
    h.object("handle", V(112, 0, 30), root)
    inner = Shape()
    rivets(inner, [(V(110.5, y, 29.6), V(-0.84, 0, 0.54)) for y in (-11, 11)], 4)
    inner.object("rivets", parent=root)
    eye = Shape()
    eye.flat(rounded(17, 9, 4.4, 3), 0, "well")
    slope = turned_to((0, 1, 0), -math.radians(5.5))
    set_so(eye.object("eye", parent=root), slope).location = V(293, 0, 73.4) * MM


# ---- To eat with -------------------------------------------------------------------------------------------

def chopsticks():
    """A pair of lacquered chopsticks, square where they are held and round at the tip."""
    root = empty("chopsticks")
    long = 226.0
    half = table([(0, 0), (0.6, 0.9), (2, 1.25), (60, 1.9), (150, 3.1), (222, 3.9), (225, 3.5), (long, 0)])
    s = Shape()
    carved(s, [0, 0.6, 2, 60, 150, 222, 225, long], half, lambda x: half(x) * 2, lambda x: 0, "lacquer", 12, square=lambda x: mix(2, 6, ease(x, 40, 140)))
    s.laid(100)
    for name, y, turn in (("one", 5, 0.016), ("other", -5, -0.03)):
        o = s.object(name, parent=root) if name == "one" else again(root.children[0], V())
        o.name = name
        o.location = V(0, y, 0) * MM
        set_so(o, turned_to((0, 0, 1), turn))


def fork():
    """A fork with four tines, at rest on them and on the end of its handle."""
    long = 186.0
    high = table([(0, 6), (20, 1.6), (44, 1), (60, 5), (76, 11.6), (96, 14), (124, 11.6), (160, 5.4), (186, 1.4)])
    half = table([(44, 11.4), (50, 12.4), (58, 11.2), (68, 6), (78, 3.2), (92, 3), (130, 5), (168, 6.8), (180, 6.2), (185, 3.2), (long, 0)])
    thick = table([(44, 1.7), (70, 2.6), (90, 2.8), (140, 2), (long, 1.4)])
    s = Shape()
    carved(s, [44, 50, 57, 64, 71, 79, 92, 112, 134, 156, 170, 180, 184.6, long], half, thick, lambda x: 0, "polished", 10, square=lambda x: mix(5, 3, ease(x, 60, 90)))
    s.face([s.put(V(44, y, z), V(-1, 0, 0)) for y, z in ((-11.4, -0.8), (-11.4, 0.8), (11.4, 0.8), (11.4, -0.8))], "polished")
    for k in range(4):
        y = (k - 1.5) * 6.4
        slim = table([(0, 0), (0.8, 0.7), (8, 1.35), (30, 1.7), (44, 2), (47, 3.0)])
        t = Shape()
        carved(t, [0, 0.8, 8, 26, 40, 47], slim, lambda x: 1.0 + 0.7 * ease(x, 0, 30), lambda x: 0, "polished", 6, square=2.6)
        s.also(t.shift(V(0, y, 0)))
    s.bent(lambda p: V(p.x, p.y, p.z + high(p.x) - 0.5 * (1 - (p.y / 12) ** 2) * ease(p.x, 36, 50) * (1 - ease(p.x, 60, 74)) * 3))
    s.laid(80).object("fork")


def knife():
    """A kitchen knife that lies on its side: a blade ground to its edge, a wooden handle with three rivets."""
    s = Shape()
    long = 168.0
    back = table([(0, 24), (60, 23.6), (110, 21), (145, 13), (162, 1), (long, -12)])
    edge = table([(0, -22), (40, -22), (100, -21), (140, -18.4), (160, -15), (long, -12.4)])
    xs = [0, 22, 60, 100, 126, 145, 156, 163, 167, long]
    for side in (1, -1):
        # The flat, and the last of it that is ground to nothing.
        thick = lambda x, v: side * (0.95 - 0.5 * x / long) * (1 - 0.35 * v if v <= 0.86 else 0.7 * (1 - v) / 0.14)
        s.grid(lambda x, v: V(x, mix(back(x), edge(x), v), thick(x, v)), xs, [0, 0.86], "steel", flip=side > 0)
        s.grid(lambda x, v: V(x, mix(back(x), edge(x), v), thick(x, v)), xs, [0.86, 1], "polished", flip=side > 0)
    s.grid(lambda x, k: V(x, back(x), (k * 2 - 1) * (0.95 - 0.5 * x / long)), xs, [0, 1], "steel", flip=True)
    s.grid(lambda k, v: V(0, mix(24, -22, v), (k * 2 - 1) * (0.95 * (1 - 0.35 * v) if v < 1 else 0)), [0, 1], [0, 0.86, 1], "steel", flip=True)
    # The neck between the blade and the wood, and the handle, thicker at its butt.
    half = table([(-13, 11), (-10, 11.4), (-4, 10.6), (0, 10), (3, 9.4)])
    carved(s, [-13, -8, -2, 3], half, table([(-13, 17), (-6, 15), (3, 4)]), lambda x: 12, "steel", 12, square=3)
    s.face([s.put(V(3, 9.4 * math.cos(a), 12 + 2 * math.sin(a)), V(1, 0, 0)) for a in ring(8)[:-1]], "steel")
    s.v = [V(p.x, p.y, p.z - 12) if m else p for p, m in zip(s.v, [p.z > 3 for p in s.v])]
    grip = table([(-122, 0), (-121, 8), (-117, 12), (-108, 13.6), (-90, 12.4), (-55, 11), (-30, 11.6), (-13, 11.2)])
    carved(s, [-122, -121, -117, -108, -88, -55, -30, -13], grip, table([(-122, 6), (-119, 14), (-108, 19), (-60, 18), (-13, 17.2)]), lambda x: 0, "walnut", 12, square=3)
    rivets(s, [(V(x, 0, side * (at - 0.1)), V(0, 0, side)) for x, at in ((-30, 8.75), (-62, 9), (-94, 9.3)) for side in (1, -1)], 3, 0.4)
    # (It weighs most in the hand: it lies on the handle, and its blade is just off the board.)
    s.laid(-62).object("knife")


# ---- To wash up with ---------------------------------------------------------------------------------------

def drain_cover():
    """The steel cover of the sink's drain: slots round a low knob, and a rim that is turned down."""
    root = empty("cover")
    s = Shape()
    parts, r = 8, 62.0
    a = TAU / parts
    slots = []
    for k in range(2):
        m = (k + 0.5) * a / 2
        half = lambda q: 3.1 / q
        slots.append([(q * math.cos(m + e * half(q)), q * math.sin(m + e * half(q))) for q, e in ((28, -0.8), (29.4, -1), (52, -1), (53.6, -0.7), (53.6, 0.7), (52, 1), (29.4, 1), (28, 0.8))])
    edge = lambda q, n=5: [(q * math.cos(a * i / n), q * math.sin(a * i / n)) for i in range(n + 1)]
    outline = [*edge(r), *edge(14, 2)[::-1]]
    for z, down in ((7.2, False), (6, True)):
        s.flat(outline, z, "steel", slots, down=down)
    for hole in slots:
        n = len(hole)
        for i in range(n):
            p, q = V(*hole[i]), V(*hole[(i + 1) % n])
            d = (q - p).normalized()
            s.face([s.put(c + V(0, 0, z), V(-d.y, d.x, 0)) for c, z in ((q, 6), (p, 6), (p, 7.2), (q, 7.2))], "steel")
    s.spun(rounds([(r, 6), (r + 3.6, 6, 1), (r + 4.4, 0.4), (r + 5.4, 0, 0.4), (r + 5.4, 6.8, 1.4), (r, 7.2)][:4]), 5, "steel", a)
    s.spun(rounds([(r + 5.4, 0), (r + 5.4, 7.2, 1.8), (r, 7.2)]), 5, "steel", a)
    s.spun(curve([(14, 7.2), (12, 7.6), (9.4, 10), (9, 13), (10.4, 17), (8.8, 19.4), (0, 20)], 8), 4, "steel", a)
    s.spun(rounds([(0, 6), (14, 6)]), 2, "steel", a)
    s.many("part", [(V(), turned_to((0, 0, 1), k * a)) for k in range(parts)], root)


def sponge():
    """A sponge drawn in at its waist, with a scouring pad glued to it."""
    root = empty("sponge")
    waist = lambda p: V(p.x, p.y * (1 - 0.13 * math.exp(-((p.x / 24) ** 2))), p.z)
    outline = lambda grow: ([tuple(p) for p in _denser(cornered(112, 70, 7, 2)(-grow)[0])])
    for name, low, high, mat, r in (("scourer", 0, 8, "scourer", 0.8), ("soft", 8, 33, "sponge", 2.6)):
        s = Shape()
        ring_ = outline(0)
        s.plate(ring_, low, high, mat, bevel=r, hard=50)
        s.bent(lambda p: waist(p) + V(0, 0, 0.8 * math.sin(p.x * 0.07 + 1) * math.sin(p.y * 0.06) * ease(p.z, 10, 33)))
        s.object(name, V(0, 0, low), root)


def _denser(outline):
    """More corners along the two long sides, for what is bent afterwards."""
    out = []
    for i, p in enumerate(outline):
        q = outline[(i + 1) % len(outline)]
        out.append(p)
        if abs(p[0] - q[0]) > 40:
            out += [(mix(p[0], q[0], t), p[1]) for t in (0.2, 0.35, 0.5, 0.65, 0.8)]
    return out


def sponge_holder():
    """A little basket of the rack's wire for the sponge; two hooks hold it on the rim of the rack or the sink."""
    root = empty("holder")
    wide, deep, high = 124.0, 78.0, 44.0
    x, y = wide / 2, deep / 2
    low = 3.4
    wire("rim", [V(-x, -y, high), V(x, -y, high), V(x, y, high), V(-x, y, high)], 4, "steel", bend=12, closed=True, parent=root, corner=3)
    hoop = [V(0, -y, high), V(0, -y + 3, low), V(0, y - 3, low), V(0, y, high)]
    n, pitch = 8, 15.0
    first = -pitch * (n - 1) / 2
    bar = wire("upright", hoop, 2.4, "steel", bend=9, at=V(0, 0, low), parent=root, corner=2)
    bar.location.x = first * MM
    for i in range(1, n):
        again(bar, V(first + pitch * i, 0, low))
    end = [V(-x, 0, high), V(-x + 3, 0, low - 2.4), V(x - 3, 0, low - 2.4), V(x, 0, high)]
    long = wire("lengthwise", end, 2.4, "steel", bend=9, at=V(0, 0, low - 2.4), parent=root, corner=2)
    long.location.y = -22 * MM
    again(long, V(0, 0, low - 2.4))
    again(long, V(0, 22, low - 2.4))
    hook = [V(0, y, high - 22), V(0, y + 2.6, high), V(0, y + 2.6, high + 34), V(0, y + 17, high + 34), V(0, y + 17, high + 14)]
    way = bends(hook, 6, 3)
    s = Shape()
    path = line(way, dense=2)
    s.rod(path, fit(path, 13, even=0.12), oval(3.4, 3.4), 6, "steel", up=(1, 0, 0))
    a = s.object("hook", parent=root)
    a.location = V(-36, 0, 0) * MM
    again(a, V(36, 0, 0))


# ---- Packed away -------------------------------------------------------------------------------------------

def food_bag():
    """A plain paper bag whose top is folded over twice; at the fold there is room for a peg."""
    s = Shape()
    wide, deep, high = 124.0, 66.0, 168.0
    n = 28
    corners = [cornered(wide, deep, 7, 2)(0)[0][k % 12] for k in range(12)]
    way = line([(*p, 0) for p in [*_mid(corners)]], closed=True, dense=8)
    def side(t, v):
        p = way(t)
        z = v * high
        shut = ease(z, 74, 148)
        # The sides fold inward on their way to the seam; what is in it pushes the lower part out.
        belly = 1 + 0.07 * math.sin(math.pi * min(1, v * 1.6)) * (1 - shut) + 0.012 * math.sin(p.x * 0.2 + z * 0.11)
        y = p.y * mix(1, 0.022, shut)
        x = p.x * mix(1, 1.1, shut)
        pinch = 13 * shut * (1 - shut) * 4 * max(0, abs(p.x) / (wide / 2) - 0.72) / 0.28
        lean = 5 * ease(v, 0.4, 1)
        crease = 1.6 * math.sin(p.x * 0.14 + 3 * v + (1 if p.y > 0 else 2.2)) * math.sin(math.pi * v) * (1 if p.y > 0 else -1)
        return V((x - math.copysign(pinch, p.x)) * belly, y * belly + lean + crease, z)
    s.grid(side, steps(n), [0, 0.03, 0.16, 0.32, 0.46, 0.58, 0.7, 0.82, 0.91, 1], "kraft", shut_u=True)
    s.flat([tuple(side(t, 0).xy) for t in steps(n)[:-1]], 0, "kraft", down=True)
    # The fold, which hangs over the front.
    fold = line([(0, 5.6, high - 1), (0, 5, high + 2.6), (0, 1.6, high + 3.4), (0, -1.8, high), (0, -4.6, high - 14), (0, -6.6, high - 32), (0, -5.4, high - 34), (0, -3.6, high - 32), (0, -1.4, high - 14)])
    half = wide * 0.55 * 1.0
    s.sheet(lambda x, t: fold(t) + V(x, 0.9 * math.sin(x * 0.07) * t, 1.4 * math.sin(x * 0.05 + 1)), steps(6, -half, half), fit(fold, 11, even=0.35), 0.9, "kraft")
    s.object("bag")


def _mid(points):
    """The points of an outline with one more in the middle of each long side."""
    out = []
    for i, p in enumerate(points):
        q = points[(i + 1) % len(points)]
        out.append(p)
        if math.dist(p, q) > 20:
            out += [(mix(p[0], q[0], t), mix(p[1], q[1], t)) for t in (0.33, 0.67)]
    return out
