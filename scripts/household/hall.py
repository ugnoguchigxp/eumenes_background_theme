"""What stands and lies in the hall: the umbrella, the shoehorn, the bag, the picture and the letters."""
import math

from kit import TAU, V, Shape, cornered, curve, ease, empty, fit, line, mix, oval, ring, rounds, set_so, steps, table, turned_to


def umbrella():
    """An umbrella, closed and strapped, on its point: eight folds of cloth wound round the stick."""
    root = empty("umbrella")
    tall = 720.0
    s = Shape()
    s.spun(rounds([(0, 0), (3, 0, 1), (4, 6, 1), (4.6, 62, 0.6), (6.4, 64, 0.6), (6.4, 72)]), 10, "steel")
    s.spun(rounds([(4.4, 560), (4.4, tall - 20)]), 8, "steel")
    s.object("stick", parent=root)
    # One of eight folds: it lies over the next one, and its hem ends in the point of a rib.
    wide = table([(66, 7), (90, 11), (160, 18), (300, 26), (430, 30), (470, 27), (486, 26), (502, 29), (560, 38), (600, 41)])
    part = TAU / 8
    f = Shape()
    def fold(z, k):
        a, out = ((0, 0.62), (0.16, 0.7), (0.55, 0.92), (0.86, 1.0), (1.02, 0.98), (1.05, 0.8), (1.0, 0.62))[int(k)]
        if k != int(k):
            p, q = fold(z, int(k)), fold(z, int(k) + 1)
            return p.lerp(q, k - int(k))
        r = wide(z) * out
        t = a * part + z * 0.0042
        # The hem hangs between the ribs.
        hem = 13 * math.sin(math.pi * min(1, a)) * ease(z, 540, 600)
        return V(r * math.cos(t), r * math.sin(t), z - hem)
    zs = [66, 90, 160, 290, 420, 466, 486, 506, 560, 600]
    f.grid(fold, zs, list(range(7)), "umbrella", flip=True)
    # The rib's point.
    tip = line([fold(585, 3), fold(600, 3) + V(0, 0, 3), fold(600, 3) + V(0, 0, 13)])
    f.rod(tip, [0, 1], oval(2, 2), 5, "steel")
    f.many("fold", [(V(), turned_to((0, 0, 1), k * part)) for k in range(8)], root)
    # The strap with its press stud.
    b = Shape()
    turn = [k * TAU / 24 for k in range(25)]
    def strap(a, h):
        r = 28.6 + 0.9 * math.sin(a * 8 + 1)
        return V(r * math.cos(a), r * math.sin(a), 486 + h + 1.5 * math.sin(a))
    b.grid(strap, turn, [-7, 7], "umbrella", shut_u=True)
    tab = lambda t, h: V(29.4 * math.cos(-1.9 + t), 29.4 * math.sin(-1.9 + t), 486 + h - 1.4) + V(math.cos(-1.9 + t), math.sin(-1.9 + t)) * (1.4 + 3 * t * t)
    b.sheet(tab, [0, 0.35, 0.8], [-7, 7], 1.2, "umbrella")
    stud = Shape().spun(curve([(4, 0), (3.6, 1), (0, 1.6)], 2), 10, "steel")
    a = -1.62
    stud.moved(turned_to((0, 0, 1), a).to_matrix().to_4x4() @ turned_to((0, 1, 0), math.pi / 2).to_matrix().to_4x4())
    b.also(stud.shift(V(math.cos(a), math.sin(a), 0) * 31.6 + V(0, 0, 484.8)))
    b.object("strap", parent=root)
    # The crook.
    h = Shape()
    h.spun(rounds([(0, tall - 34), (10.6, tall - 34, 0.8), (10.6, tall - 14, 0.8), (8, tall - 14)]), 14, "dark-plastic")
    crook = line([(0, 0, tall - 16), (0, 0, tall + 60), (0, -5, tall + 104), (0, -32, tall + 134), (0, -66, tall + 130), (0, -86, tall + 100), (0, -88, tall + 66)])
    h.rod(crook, fit(crook, 14, even=0.3), oval(lambda t: 17 + 1.6 * t, lambda t: 17 + 1.6 * t), 10, "bamboo", up=(1, 0, 0))
    h.object("handle", V(0, 0, tall - 34), root)


def shoehorn():
    """A shoehorn of wood: a thin hollow blade that grows into a round handle with a hole for a string."""
    long = 240.0
    half = table([(0, 13.6), (1.6, 17), (6, 19.4), (18, 21), (50, 21), (90, 17.4), (130, 12.4), (170, 10.4), (220, 11.4), (234, 9), (239, 4), (long, 0)])
    deep = table([(0, 6.4), (20, 9.6), (60, 10), (100, 6.4), (140, 2), (170, 0), (long, 0)])
    thick = table([(0, 1.2), (30, 2), (80, 3.4), (130, 8), (170, 11), (220, 12), (238, 8), (long, 4)])
    high = table([(0, 12), (60, 10), (140, 7), (long, 7)])
    def at(x, a):
        w = half(x)
        c, z = math.cos(a), math.sin(a)
        k = mix(0.5, 1.0, ease(x, 90, 170))
        up = math.copysign(abs(z) ** k, z)
        return V(x, w * c, high(x) - deep(x) * (1 - abs(c) ** 2) + thick(x) / 2 * up)
    s = Shape()
    around = [0, 0.4, 0.9, math.pi / 2, math.pi - 0.9, math.pi - 0.4, math.pi, math.pi + 0.4, math.pi + 0.9, math.pi * 1.5, TAU - 0.9, TAU - 0.4, TAU]
    s.grid(at, [0, 1.6, 6, 18, 48, 78, 105, 130, 160, 200, 222, 234, 239, long], around, "walnut", flip=True, shut_v=True)
    end = [s.put(at(0, a), V(-1, 0, 0)) for a in around]
    s.strip(end[:7], end[:5:-1], "walnut", flip=True)
    s.laid(110)
    x = max(p.x for p in s.v) - 14
    top = max(p.z for p in s.v if abs(p.x - x) < 14)
    s.flat([(x + 2.6 * math.cos(a), 2.6 * math.sin(a)) for a in ring(8)[:-1]], top + 0.12, "well")
    s.object("shoehorn")


def handbag():
    """A bag of tan leather that stands on its bottom: soft sides, a sewn-in gusset, two handles on rings."""
    root = empty("bag")
    wide, high = 316.0, 232.0
    deep = table([(0, 104), (0.06, 112), (0.3, 106), (0.7, 78), (1, 46)])
    broad = table([(0, 292), (0.08, 306), (0.4, wide), (1, 300)])
    pts, _ = cornered(2, 2, 0.5, 3)(0)
    # (A third point in the middle of each end, where the gusset folds inward.)
    loop = []
    for i, p in enumerate(pts):
        q = pts[(i + 1) % len(pts)]
        loop.append((*p, 0.0))
        if abs(p[0]) > 0.99 and abs(q[0]) > 0.99:
            loop.append((p[0], 0.0, 1.0))
        elif abs(p[1]) > 0.99 and abs(q[1]) > 0.99:
            loop += [(mix(p[0], q[0], t), p[1], 0.0) for t in (0.35, 0.65)]
    n = len(loop)
    def side(k, v, inward=0.0):
        i = int(math.floor(k)) % n
        a, b = loop[i], loop[(i + 1) % n]
        x, y, fold = (mix(p, q, k - math.floor(k)) for p, q in zip(a, b))
        w, d = broad(v) / 2 - inward, deep(v) / 2 - inward
        belly = 5 * math.sin(math.pi * v) * (1 - x * x) * (1 if y > 0 else -1)
        sag = 5 * (1 - x * x) * ease(v, 0.6, 1)
        return V(x * w - math.copysign(24 * fold * ease(v, 0.25, 1), x), y * d + belly, 4 + v * (high - 4) - sag)
    s = Shape()
    around = list(range(n + 1))
    s.grid(side, around, [0, 0.03, 0.12, 0.35, 0.62, 0.85, 1], "tan", shut_u=True)
    s.grid(lambda k, v: side(k, v, 3.4), around, [1, 0.85, 0.62], "suede", shut_u=True)
    s.grid(lambda k, t: side(k, 1, 3.4 * t), around, [0, 1], "tan-edge", shut_u=True)
    s.flat([tuple(side(k, 0.62, 3.4).xy) for k in range(n)], side(0, 0.62).z, "suede")
    foot = [side(k, 0) for k in range(n)]
    low = [tuple(p.xy * 0.97) for p in foot]
    s.flat(low, 0, "tan", down=True)
    ids = [[s.put(V(*p, 0), V(p[0] * 0.002, p[1] * 0.004, -0.7)) for p in low], [s.put(p, V(p.x * 0.003, p.y * 0.009, -0.3)) for p in foot]]
    for i in range(n):
        j = (i + 1) % n
        s.face((ids[0][i], ids[0][j], ids[1][j], ids[1][i]), "tan")
    s.object("body", parent=root)
    # The piping along the edges of the front and the back.
    pipe = Shape()
    corner = [k for k in range(n) if loop[k][2] == 0 and loop[k][1] < 0 and abs(loop[k][0]) > 0.6]
    left = min(corner, key=lambda k: (loop[k][0], loop[k][1]))
    rise = [side(left, v) for v in (1, 0.8, 0.5, 0.2, 0.06, 0.0)]
    under = [V(p.x * 0.94, p.y - 1.5, 2.6) for p in (V(rise[-1].x * t, rise[-1].y * mix(1, 1, t), 0) for t in (0.9, 0.5, 0, -0.5, -0.9))]
    way = [*[p + V(-1, -1.5, 0) for p in rise], *under, *[V(-p.x, p.y, p.z) + V(1, -1.5, 0) for p in rise[::-1]]]
    path = line(way, dense=6)
    pipe.rod(path, fit(path, 15, even=0.35), oval(4.4, 4.4), 5, "tan-edge", up=(0, 1, 0))
    front = pipe.object("piping", parent=root)
    # Handles: a flat tab sewn on, a ring, and the round strap.
    h = Shape()
    x, y = 74.0, -(deep(0.9) / 2 + 4.4)
    for k in (-1, 1):
        tab = lambda t, w, k=k: V(k * x + w * mix(12, 8, t), side(0, 0.9).y * 0 + y + mix(-2.6, 0.6, t), mix(168, high + 2, t))
        h.sheet(tab, [0, 0.12, 1], [-1, 0, 1], 3, "tan-edge")
        round_ = line([V(k * x + 11 * math.cos(a), y, high + 11 + 11 * math.sin(a)) for a in ring(10)[:-1]], closed=True)
        h.swept(round_, steps(10), oval(3, 3), ring(4), "brass", up=(0, 1, 0), closed=True)
    grip = line([(-x, y, high + 20), (-x - 2, y, high + 34), (-x + 4, y - 2, high + 74), (-44, y - 5, high + 116), (0, y - 7, high + 130), (44, y - 5, high + 116), (x - 4, y - 2, high + 74), (x + 2, y, high + 34), (x, y, high + 20)])
    h.rod(grip, fit(grip, 16, even=0.4), oval(lambda t: 11 - 4 * abs(2 * t - 1) ** 6, lambda t: 11 - 4 * abs(2 * t - 1) ** 6), 7, "tan", up=(0, 1, 0))
    one = h.object("handle", parent=root)
    for o in (front, one):
        copy = o.copy()
        copy.name = f"{o.name}-back"
        root.users_collection[0].objects.link(copy)
        copy.rotation_mode = "QUATERNION"
        copy.rotation_quaternion = turned_to((0, 0, 1), math.pi)


def photo_frame():
    """A picture in a wooden frame that leans on the leg behind it. The picture is of plain fields of colour."""
    root = empty("frame")
    wide, high, thick, rim = 132.0, 178.0, 18.0, 23.0
    lean = turned_to((1, 0, 0), math.pi / 2 - math.radians(12))
    s = Shape()
    # A moulding with a step, mitred at its corners.
    out = cornered(wide, high, 0.06, 1)
    s.walled(out, [(0, 0, 0, "beech"), (0, thick - 1.2, 20, "beech"), (1.4, thick, 80, "beech"), (rim - 6, thick, 90, None)])
    s.walled(out, [(rim - 6, thick, 170, "beech-end"), (rim - 6, thick - 3, 170, None)])
    s.walled(out, [(rim - 6, thick - 3, 90, "beech"), (rim - 1, thick - 3, 90, None)])
    s.walled(out, [(rim - 1, thick - 3, 180, "beech-end"), (rim, thick - 9, 180, None)])
    s.flat(out(0)[0], 0, "card", down=True)
    w, h = wide / 2 - rim + 1, high / 2 - rim + 1
    level = thick - 8.4
    s.flat([(-w, -h), (w, -h), (w, h), (-w, h)], level, "paper")
    a, b = w - 8, h - 9
    hill = lambda x: -16 + 13 * math.sin(x * 0.055 + 0.6)
    ridge = lambda x: 6 + 9 * math.sin(x * 0.08 + 2.4)
    xs = steps(8, -a, a)
    s.grid(lambda x, v: V(x, mix(ridge(x), b, v), level + 0.15), xs, [0, 1], "print-blue")
    s.grid(lambda x, v: V(x, mix(hill(x), ridge(x), v), level + 0.15), xs, [0, 1], "print-orange")
    s.grid(lambda x, v: V(x, mix(-b, hill(x), v), level + 0.15), xs, [0, 1], "print-green")
    s.shift(V(0, high / 2, 0))
    set_so(s.object("frame", parent=root), lean)
    g = Shape()
    g.flat([(-w, -h), (w, -h), (w, h), (-w, h)], thick - 5.6, "lens")
    g.shift(V(0, high / 2, 0))
    set_so(g.object("pane", parent=root), lean)
    # The leg, hinged high on the back, stands as far behind as the frame leans.
    up = 118.0
    hinge = lean @ V(0, up, -2)
    leg = Shape()
    foot = V(0, hinge.y + 34, 1.4)
    d = (foot - hinge)
    normal = d.cross(V(1, 0, 0)).normalized()
    leg.sheet(lambda t, x: hinge + d * t + V(x * mix(11, 19, t), 0, 0) + normal * 0, [0, 1], [-1, 1], 2.4, "card")
    leg.object("leg", hinge, root)


def envelope():
    """An envelope on its face: the flap is folded down over the seams of its back, and springs up a little."""
    wide, deep = 162.0, 114.0
    s = Shape()
    x, y = wide / 2, deep / 2
    full = lambda u, v: 1.5 * (1 - u * u) * (1 - v * v)
    us, vs = [-1, -0.8, -0.35, 0, 0.35, 0.8, 1], [-1, -0.7, 0, 0.7, 1]
    s.grid(lambda u, v: V(u * x, v * y, 0.9 + full(u, v)), us, vs, "paper")
    s.flat([(-x, -y), (x, -y), (x, y), (-x, y)], 0, "paper", down=True)
    edge = [(-x, -y), (x, -y), (x, y), (-x, y)]
    for p, q in zip(edge, [*edge[1:], edge[0]]):
        d = (V(*q) - V(*p)).normalized()
        s.face([s.put(V(*c, z), V(d.y, -d.x)) for c, z in ((p, 0), (q, 0), (q, 0.9), (p, 0.9))], "paper")
    # The lower flap, glued; above it the one that opens.
    for sign, reach, lift in ((-1, 0.60, 0.35), (1, 0.66, 0.9)):
        def flap(u, v, sign=sign, reach=reach, lift=lift):
            # v: from the fold to the point, which is cut off round.
            w = mix(1, 0.16, v ** 1.15)
            py = sign * (y - v * reach * deep)
            z = 0.9 + full(min(1, abs(u * w)), py / y) + lift * (0.35 + v) + (5.5 * v ** 3 if sign > 0 else 0)
            return V(u * w * x, py, z)
        s.sheet(flap, [-1, -0.5, 0, 0.5, 1], [0, 0.04, 0.4, 0.75, 0.94, 1], 0.36, "paper")
    s.object("envelope")
