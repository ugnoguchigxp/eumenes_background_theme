"""What is on the desk and beside the bed: books, glasses, paper and what one writes with, and the clock."""
import math

from mathutils import Matrix, Vector

from kit import MM, TAU, V, Shape, again, along, bends, cornered, curve, ease, empty, fit, grounded, lathe, line, mirror, mix, oval, ring, rounds, set_so, shaped, steps, turned_to

#: Stands a flat outline up: its y becomes the height, its thickness goes along y.
UPRIGHT = Matrix.Rotation(math.pi / 2, 4, "X")


# ---- Books -------------------------------------------------------------------------------------------------

def boards(way, long, mat, bevel=0.7, round_=0.9):
    """A cover seen from its end: `way` are the points (x, z, how thick) down its middle, from one edge to the other."""
    pts = [Vector(p[:2]) for p in way]
    low, high = [], []
    for i, p in enumerate(pts):
        a, b = (p - pts[i - 1]).normalized() if i else None, (pts[i + 1] - p).normalized() if i < len(pts) - 1 else None
        a, b = a or b, b or a
        n1, n2 = Vector((-a.y, a.x)), Vector((-b.y, b.x))
        m = (n1 + n2) / max(0.5, (n1 + n2).dot(n1))
        half = way[i][2] / 2
        r = round_ if i in (0, len(pts) - 1) else way[i][3] if len(way[i]) > 3 else 0
        low.append((*(p - m * half), r))
        high.append((*(p + m * half), r))
    outline = shaped([*low, *high[::-1]], 2)
    area = sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(outline, [*outline[1:], outline[0]]))
    return Shape().plate(outline if area > 0 else outline[::-1], -long / 2, long / 2, mat, bevel=bevel, hard=50).moved(UPRIGHT)


def leaves(outline, long, top="paper"):
    """A block of pages of that section, white where one reads."""
    return Shape().plate(outline, -long / 2, long / 2, "pages", bevel=0, side=lambda n: top if n.y > 0.3 else "pages", hard=40).moved(UPRIGHT)


#: Of the book that is closed as of the one that is open: how wide its pages are, how long, how thick all of them
#: are, its boards, and how far these stand out.
WIDE, LONG, THICK, BOARD, OVER = 130.0, 190.0, 22.4, 2.8, 3.0


def book_closed():
    root = empty("book")
    t, b = THICK, BOARD
    x = WIDE / 2
    m, top = b / 2, b + t + b / 2
    way = [(x + OVER, m, b), (-x + 9, m, b), (-x + 5.4, m + 0.5, b * 0.55), (-x + 1.6, m, b), (-x - m, m, b, 1.6), (-x - m - 1.2, b + t / 2, b), (-x - m, top, b, 1.6), (-x + 1.6, top, b), (-x + 5.4, top - 0.5, b * 0.55), (-x + 9, top, b), (x + OVER, top, b)]
    boards(way, LONG + 2 * OVER, "book-cloth").object("cover", parent=root)
    hollow = [(x - 2.6 * math.sin(math.pi * k), b + 0.05 + (t - 0.1) * k) for k in steps(6)]
    leaves([(-x + 0.2, b + 0.05), *hollow, (-x + 0.2, b + t - 0.05)], LONG, "pages").object("pages", parent=root)


def half_open(side, thick, wide=WIDE, board=BOARD, high=9.0):
    """One half of a book lying open: its pages rise out of the middle and run down to the edge."""
    way = line([(0.4, board + 1.2), (2.4, board + thick * 0.72), (9, board + thick + high * 0.5), (26, board + thick + high * 0.72), (wide * 0.55, board + thick + high * 0.16), (wide - thick * 0.42, board + thick)])
    upper = [tuple(way(t)) for t in fit(way, 14, even=0.35)]
    outline = [(0.4, board), (wide * 0.5, board), (wide, board), (wide - thick * 0.1, board + thick * 0.4), *upper[::-1]]
    if side < 0:
        outline = [(-x, z) for x, z in outline[::-1]]
    return way, outline


def book_open():
    """The same book open: more of it lies on the right, and one leaf has not settled."""
    root = empty("book")
    x, b = WIDE + 5, BOARD
    way = [(-x - OVER, b / 2, b), (-12, b / 2, b), (-9.4, b / 2 + 0.3, b * 0.5), (-7, b / 2, b), (7, b / 2, b), (9.4, b / 2 + 0.3, b * 0.5), (12, b / 2, b), (x + OVER, b / 2, b)]
    boards(way, LONG + 2 * OVER, "book-cloth").object("cover", parent=root)
    p = Shape()
    for side, thick in ((-1, 9.0), (1, 13.4)):
        path, outline = half_open(side, thick)
        p.also(leaves(outline, LONG))
    p.object("pages", parent=root)
    loose = lambda t, v: V(path(t).x - 5 * ease(t, 0.3, 1), v * LONG / 2, path(t).y + 0.2 + (9 + 3 * v) * ease(t, 0.12, 1) ** 1.5)
    Shape().sheet(loose, [0.05, 0.14, 0.24, 0.36, 0.5, 0.75, 1], [-1, 0, 1], 0.14, "paper").object("leaf", parent=root)


#: The picture book: its page, the thickness of all its pages and of a board.
PICTURE = (176.0, 206.0, 5.2, 2.2)


def field(s, on, folds, lo, hi, low, high, mat, n=1, flip=False):
    """A field of colour printed on the surface on(x, y), from low(x) up to high(x). It has corners wherever that
    surface has a fold (at x in `folds`), so that it lies on it."""
    xs = sorted({round(x, 4) for x in (*steps(n, lo, hi), *(f for f in folds if lo + 0.2 < f < hi - 0.2))})
    s.grid(lambda x, v: on(x, mix(low(x), high(x), v)), xs, [0, 1], mat, flip=flip)


def disc(s, on, folds, x, y, r, mat, n=12, squash=1.0, half=False, flip=False):
    """A round field, or the upper half of one."""
    tall = lambda q: r * squash * math.sqrt(max(0.0, 1 - ((q - x) / r) ** 2))
    xs = [x - r * math.cos(math.pi * k / n) for k in range(n + 1)]
    field(s, on, [*xs, *folds], x - r, x + r, lambda q: y if half else y - tall(q), lambda q: y + tall(q), mat, flip=flip)


def picture(s, on, folds, wide, deep, side):
    """A hill, a sun and a tree of plain shapes; the other page has the same land and a house."""
    left, right = sorted((side * 8, side * (wide - 4)))
    span = right - left
    foot = lambda x: -deep / 2 + 3
    field(s, on, folds, left, right, foot, lambda x: -deep * (0.16 + 0.06 * math.sin(3.4 * (x - left) / span + side)), "print-green", 6)
    middle = (left + right) / 2
    floor = -deep * 0.14
    if side < 0:
        disc(s, on, folds, middle - span * 0.2, deep * 0.27, 19, "print-orange")
        disc(s, on, folds, middle + span * 0.18, deep * 0.02, 27, "print-blue", squash=1.25)
    else:
        field(s, on, folds, middle - 30, middle + 30, lambda x: floor, lambda x: floor + 46, "print-orange")
        field(s, on, folds, middle - 38, middle + 38, lambda x: floor + 46, lambda x: floor + 46 + 32 * (1 - abs(x - middle) / 38), "print-dark", 2)
        disc(s, on, folds, middle + span * 0.3, deep * 0.32, 11, "memo", 8)


def picture_cover(s, on, folds, x, deep):
    """What is on the front: a big round sun over two hills."""
    disc(s, on, folds, x, deep * 0.08, 44, "memo", 16)
    # (Each lies a little higher than what it covers.)
    above = lambda k: lambda q, y: on(q, y) + V(0, 0, k)
    disc(s, above(0.1), folds, x - 26, -deep * 0.26, 34, "print-green", 10, 0.8, half=True)
    disc(s, above(0.2), folds, x + 24, -deep * 0.26, 42, "print-green", 10, 0.8, half=True)


def picture_book_closed():
    root = empty("picture-book")
    wide, deep, t, b = PICTURE
    x = wide / 2
    way = [(x + 2, b / 2, b), (-x + 6, b / 2, b), (-x + 3.6, b / 2 + 0.3, b * 0.55), (-x + 1.2, b / 2, b), (-x - b / 2, b / 2, b, 1.2), (-x - b / 2, b * 1.5 + t, b, 1.2), (-x + 1.2, b * 1.5 + t, b), (-x + 3.6, b * 1.5 + t - 0.3, b * 0.55), (-x + 6, b * 1.5 + t, b), (x + 2, b * 1.5 + t, b)]
    c = boards(way, deep + 4, "print-blue", 0.5, 0.7)
    picture_cover(c, lambda x_, y: V(x_, y, 2 * b + t + 0.1), [], 6, deep)
    c.object("cover", parent=root)
    leaves([(-x + 0.2, b + 0.05), (x, b + 0.05), (x - 0.6, b + t / 2), (x, b + t - 0.05), (-x + 0.2, b + t - 0.05)], deep, "pages").object("pages", parent=root)


def picture_book_open():
    """The picture book open: few leaves, thick ones, that keep a bend."""
    root = empty("picture-book")
    wide, deep, t, b = PICTURE
    way = [(-wide - 6, b / 2, b), (-8, b / 2, b), (-6, b / 2 + 0.3, b * 0.55), (-4, b / 2, b), (4, b / 2, b), (6, b / 2 + 0.3, b * 0.55), (8, b / 2, b), (wide + 6, b / 2, b)]
    boards(way, deep + 4, "print-blue", 0.5, 0.7).object("cover", parent=root)
    p = Shape()
    for side in (-1, 1):
        path, outline = half_open(side, t / 2, wide, b, 13)
        p.also(leaves(outline, deep))
        rows = [path(t_) for t_ in fit(path, 14, even=0.35)]
        def on(x, y, rows=rows):
            q = abs(x)
            a, c = next((a, c) for a, c in zip(rows, rows[1:]) if c.x >= q)
            return V(x, y, mix(a.y, c.y, (q - a.x) / (c.x - a.x)) + 0.14)
        picture(p, on, [side * r.x for r in rows], wide, deep, side)
    p.object("pages", parent=root)


def picture_book_facedown():
    """The picture book put down open on its face: its back stands up a little, its boards lean on the floor."""
    root = empty("picture-book")
    wide, deep, t, b = PICTURE
    high = 27.0
    def half(k):
        return [(k * (wide + 5), 1.2, b), (k * wide * 0.5, 10.4, b), (k * 14, high - 3.4, b), (k * 9.4, high - 1.7, b * 0.55), (k * 6.4, high - 0.2, b)]
    c = boards([*half(-1), *half(1)[::-1]], deep + 4, "print-blue", 0.5, 0.7)
    board = [Vector(p[:2]) for p in half(1)[:3]]
    def on(x, y):
        a, e = (board[1], board[0]) if x > board[1].x else (board[2], board[1])
        d = (e - a).normalized()
        q = a + d * ((x - a.x) / d.x)
        return V(x, y, q.y + (b / 2 + 0.14) / d.x)
    picture_cover(c, on, [board[1].x], wide * 0.52, deep)
    c.object("cover", parent=root)
    p = Shape()
    for k in (-1, 1):
        top = [(x * k, z - b / 2 - 0.1) for x, z in ((3, high - 1), (14, high - 3.4), (wide * 0.5, 10.4), (wide * 0.8, 4.6))]
        low = [(k * (wide - 6), 0.1), (k * wide * 0.5, 10.4 - b / 2 - t / 2 - 1.6), (k * 14, high - 3.4 - b / 2 - t / 2 - 1), (k * 3, high - 2.6 - b / 2 - t / 2)]
        outline = [*top, *low]
        p.also(leaves(outline if k < 0 else outline[::-1], deep, "pages"))
    p.object("pages", parent=root)


# ---- The glasses -------------------------------------------------------------------------------------------

def glasses(folded):
    """Round spectacles of thin metal, 140 mm wide. The temples are parts of their own, that turn at the hinges."""
    root = empty("glasses")
    r, apart, wire = 23.0, 34.5, 1.7
    front = empty("front", V(), root)
    side = empty("side", V(), front)
    s = Shape()
    rim = lambda t: V(apart + r * math.cos(t * TAU), 0.02 * (r * math.cos(t * TAU)) ** 2 * 0.6, r * math.sin(t * TAU))
    s.swept(rim, steps(26), oval(2.2, wire), ring(5), "brass", closed=True, up=(0, 1, 0))
    # The end piece that the hinge is on, and the arm of the pad.
    end = bends([(apart + r + 0.2, 5.6, 6.5), (66.8, 5.0, 6.5), (66.8, 10, 6.5)], 3)
    s.rod(along([Vector(p) for p in end]), [0, 0.45, 0.6, 0.75, 1], oval(2.4, 3.4), 6, "brass")
    arm = line([(apart - r + 1.4, 5.4, 2), (apart - r - 1.6, 8.4, 1.2), (apart - r - 1.4, 10.2, -1.4)])
    s.rod(arm, steps(5), oval(1, 1), 4, "brass")
    s.object("rim", parent=side)
    glass = Shape()
    bulge = lambda p, k: V(p.x + apart, 0.012 * p.x ** 2 - 1.0 * (1 - (p.x ** 2 + p.z ** 2) / 520) + k, p.z)
    for k, flip in ((-0.8, True), (0.8, False)):
        glass.grid(lambda q, a, k=k: bulge(V(q * 22.4 * math.cos(a), 0, q * 22.4 * math.sin(a)), k), [0, 0.6, 1], ring(20), "lens", shut_v=True, flip=not flip)
    glass.object("lens", parent=side)
    pad = Shape().spun(curve([(0, -1), (0.72, -0.7), (1, 0), (0.72, 0.7), (0, 1)], 5), 9, "clear")
    pad.moved(Matrix.Translation(V(apart - r - 1.6, 11, -2.4)) @ Matrix.Rotation(0.5, 4, "Z") @ Matrix.Rotation(0.2, 4, "Y") @ Matrix.Diagonal((1.4, 2.9, 6, 1)))
    pad.object("pad", parent=side)
    mirror(side, "other-side", V())
    bridge = line([(-apart + r - 0.4, 4.4, 9), (-9.4, 2.4, 13), (0, 1.2, 15.2), (9.4, 2.4, 13), (apart - r + 0.4, 4.4, 9)])
    Shape().rod(bridge, steps(10), oval(2, 2.2), 6, "brass").object("bridge", parent=front)
    # A temple, from its hinge backwards and down behind the ear.
    way = line([(0, 0, 0), (0.6, 30, -1), (0.6, 74, -3), (-1, 92, -5.4), (-4, 108, -13), (-7, 124, -27)])
    t = Shape().rod(way, fit(way, 13, even=0.35), oval(lambda t: mix(1.5, 2.3, ease(t, 0.55, 0.8)), lambda t: mix(3.2, 2.6, t) + 0.8 * ease(t, 0.7, 1)), 6, "brass")
    t.spun(rounds([(0, -2.6), (1.7, -2.6), (1.7, 2.6), (0, 2.6)]), 8, "brass")
    for name, k in (("temple-right", 1), ("temple-left", -1)):
        holder = empty(name, V(), root)
        t_ = t if k > 0 else None
        o = t.object("bar", parent=holder) if t_ else again(first, V())
        if k > 0:
            first = o
        else:
            o.parent = holder
            holder.scale = (-1, 1, 1)
        holder.location = V(k * 66.8, 11.6 + (3.2 if folded and k < 0 else 0), 6.5) * MM
        # Folded, one lies on the other; open, they stand a little apart.
        set_so(holder, turned_to((0, 0, 1), k * math.radians(91 if folded else -1.6)))
    # Open, it stands on its rims and the ends of its temples; folded, it lies on its temples.
    grounded(root, turned_to((1, 0, 0), -math.pi / 2 if folded else 0.035))


def glasses_open():
    glasses(False)


def glasses_folded():
    glasses(True)


# ---- Paper -------------------------------------------------------------------------------------------------

def ring_notebook():
    """A ring notebook, open: each leaf 148 by 210, the back board standing out under them, and a row of double rings."""
    root = empty("notebook")
    wide, deep, count = 148.0, 210.0, 17
    pitch = deep / count
    inner, strip, lift = 3.6, 13.0, 1.5
    s, unit = Shape(), Shape()
    for side, thick in ((-1, 2.2), (1, 6.4)):
        turn = lambda pts, side=side: pts if side > 0 else [(-x, z) for x, z in pts[::-1]]
        # (It rests on the rings at its inner edge.)
        card = turn([(strip, lift), (wide + 6, 0), (wide + 6, 1.1), (strip, lift + 1.1)])
        s.also(Shape().plate(card, -deep / 2 - 2, deep / 2 + 2, "card", bevel=0, hard=20).moved(UPRIGHT))
        top = lift + 1.1 + thick
        block = turn([(strip, lift + 1.1), (wide + 3.6, 1.1), (wide + 3.6 - thick * 0.2, 1.1 + thick), (strip, top)])
        s.also(leaves(block, deep))
        hole = [(side * x, y) for x, y in ((6.6, -2), (10.6, -2), (10.6, 2), (6.6, 2))]
        hole = hole if side > 0 else hole[::-1]
        edge = [(side * x, y) for x, y in ((inner, -pitch / 2), (strip, -pitch / 2), (strip, pitch / 2), (inner, pitch / 2))]
        edge = edge if side > 0 else edge[::-1]
        unit.flat(edge, top, "paper", [hole])
        unit.flat(edge, lift, "card", [hole], down=True)
        x = side * inner
        unit.face([unit.put(V(x, y, z), V(-side, 0, 0)) for y, z in ((-pitch / 2, lift), (-pitch / 2, lift + 1.1), (pitch / 2, lift + 1.1), (pitch / 2, lift))], "card", flip=side < 0)
        unit.face([unit.put(V(x, y, z), V(-side, 0, 0)) for y, z in ((-pitch / 2, lift + 1.1), (-pitch / 2, top), (pitch / 2, top), (pitch / 2, lift + 1.1))], "pages", flip=side < 0)
        for a, b in zip(hole, [*hole[1:], hole[0]]):
            e = V(b[0] - a[0], b[1] - a[1], 0).normalized()
            unit.face([unit.put(V(*p, z), V(-e.y, e.x, 0)) for p, z in ((a, lift), (a, top), (b, top), (b, lift))], "pages")
    s.object("leaves", parent=root)
    ends = Shape()
    for side, thick in ((-1, 2.2), (1, 6.4)):
        for y in (-deep / 2, deep / 2):
            ids = [ends.put(V(side * x, y, z), V(0, math.copysign(1, y), 0)) for x, z in ((inner, lift), (strip, lift), (strip, lift + 1.1 + thick), (inner, lift + 1.1 + thick))]
            ends.face(ids, "pages", flip=(side > 0) == (y > 0))
    ends.object("ends", parent=root)
    # Two wires side by side through each hole.
    for y in (-0.9, 0.9):
        loop = line([(8.6, y, lift + 4), (8.7, y, 2), (6.6, y, 0.76), (0, y, 0.76), (-6.6, y, 0.76), (-8.7, y, 2), (-8.6, y, lift + 4), (-7, y, 11), (0, y, 14.4), (7, y, 11)], closed=True)
        unit.swept(loop, fit(loop, 13, even=0.6), oval(1.1, 1.1), ring(4), "black-steel", closed=True, up=(0, 1, 0))
    unit.many("hole", [(V(0, (k - (count - 1) / 2) * pitch, 0),) for k in range(count)], root)


def paper_sheet():
    """A sheet of letter paper, whose upper edge does not lie quite flat."""
    wide, deep = 148.0, 210.0
    at = lambda u, v: V(u * wide / 2, v * deep / 2, 0.1 + 3.4 * ease(v, 0.35, 1.1) * (0.75 + 0.25 * u) + 1.1 * ease(-u * v, 0.45, 1))
    Shape().sheet(at, [-1, -0.7, 0, 0.7, 1], [-1, -0.7, -0.3, 0.1, 0.4, 0.62, 0.82, 1], 0.16, "paper").set_down().object("sheet")


def paper_stack():
    """A stack of the same paper; the upper sheets lie a little askew and stand up where a clip goes."""
    root = empty("stack")
    wide, deep, high = 148.0, 210.0, 4.6
    s = Shape().boxed(cornered(wide, deep, 0.4, 1), rounds([(0, 0), (0, high)]), "pages", head=False)
    s.flat(cornered(wide, deep, 0.4, 1)(0)[0], high, "paper")
    s.object("block", parent=root)
    for k, (a, x, y) in enumerate(((0.011, 0.8, 0.6), (-0.02, -1.4, -0.8), (0.034, 1.2, 1.6))):
        rise = 0.22 + k * 0.42
        at = lambda u, v, k=k: V(u * wide / 2, v * deep / 2, (0.5 + 0.9 * k) * ease(v, 0.62, 1.05) + 0.7 * k * ease(-u - v, 1.0, 2))
        p = Shape().sheet(at, [-1, -0.6, 1], [-1, -0.6, 0.6, 0.8, 1], 0.16, "paper")
        o = p.object(("lower", "middle", "upper")[k], parent=root)
        o.location = V(x, y, high + rise) * MM
        set_so(o, turned_to((0, 0, 1), a))


def sticky_notes():
    """A block of sticky notes, its uppermost curling up from the side without glue."""
    root = empty("notes")
    size, high = 75.0, 8.4
    out = cornered(size, size, 0.5, 1)
    s = Shape().boxed(out, rounds([(0, 0), (0, high)]), "memo-edge", foot=False, head=False)
    s.flat(out(0)[0], high, "memo").flat(out(0)[0], 0, "card", down=True)
    s.object("block", parent=root)
    top = lambda u, v: V(u * size / 2 + 0.3, -v * size / 2 - 0.2 + 2.6 * ease(v, 0.2, 1) ** 2, high + 0.14 + 13 * ease(v, -0.35, 1.25) ** 1.7 * (0.86 + 0.14 * u))
    Shape().sheet(top, [-1, 0, 1], [-1, -0.4, 0, 0.3, 0.55, 0.78, 1], 0.14, "memo", ).object("note", parent=root)


def bookmark():
    """A strip of thin card with round corners, and fields of colour on it."""
    wide, long, r = 38.0, 148.0, 6.0
    ends = [(long / 2 - r + r * math.sin(a), wide / 2 - r + r * math.cos(a)) for a in steps(3, 0, math.pi / 2)]
    ys = [-y for y, _ in ends[::-1]] + [-40, 0, 40] + [y for y, _ in ends]
    half = {round(abs(y), 6): x for y, x in ends}
    bent = lambda y: 0.2 + 4.2 * (y / (long / 2)) ** 2
    def lift(y):
        a, b = next((a, b) for a, b in zip(ys, ys[1:]) if b >= y)
        return mix(bent(a), bent(b), (y - a) / (b - a))
    at = lambda u, y: V(u * half.get(round(abs(y), 6), wide / 2), y, lift(y))
    s = Shape().sheet(at, [-1, 0, 1], ys, 0.4, "print-green")
    on = lambda x, y: V(x, y, lift(y) + 0.24)
    # (It bends along its length: here x is along it.)
    lengthwise = lambda x, y: on(y, x)
    disc(s, lengthwise, ys, 36, 2, 12, "memo", flip=True)
    for lo, hi, m in ((-60, -36, "print-dark"), (-31, -25, "print-orange")):
        field(s, lengthwise, ys, lo, hi, lambda x: -17.6, lambda x: 17.6, m, flip=True)
    s.set_down().object("bookmark")


# ---- To write with -----------------------------------------------------------------------------------------

def pencil():
    """A sharpened pencil with six sides; the paint ends in a scallop on each. It is one side, six times."""
    root = empty("pencil")
    flat, long, tip, lead = 3.55, 175.0, 21.0, 1.1
    corner = flat / math.cos(math.pi / 6)
    slope = corner / tip
    s = Shape()
    turns = steps(4, -math.pi / 6, math.pi / 6)
    out = lambda a: flat / math.cos(a)
    polar = lambda r, a, z: V(r * math.cos(a), r * math.sin(a), z)
    # The paint, up to where the knife went.
    edge = [polar(out(a), a, long - out(a) / slope) for a in turns]
    n = V(1, 0, 0)
    s.face([s.put(p, n) for p in (polar(corner, turns[0], 0.3), polar(corner, turns[-1], 0.3), *edge[::-1])], "paint-green")
    s.face([s.put(p, V(0.7, 0, -0.7)) for p in (polar(corner - 0.3, turns[0], 0), polar(corner - 0.3, turns[-1], 0), polar(corner, turns[-1], 0.3), polar(corner, turns[0], 0.3))], "paint-green")
    look = lambda a: V(math.cos(a), math.sin(a), slope)
    wood = [s.put(p, look(a)) for p, a in zip(edge, turns)]
    bare = [s.put(polar(lead, a, long - lead / slope), look(a)) for a in turns[::2]]
    s.strip(wood, bare, "beech")
    point = [polar(lead, a, long - lead / slope) for a in turns[::2]]
    blunt = [polar(0.24, a, long - 0.24 / slope) for a in turns[::2]]
    s.strip([s.put(p, look(a)) for p, a in zip(point, turns[::2])], [s.put(p, look(a)) for p, a in zip(blunt, turns[::2])], "graphite")
    s.face([s.put(p, V(0, 0, 1)) for p in (*blunt, V(0, 0, long - 0.6))], "graphite")
    # The other end: wood round the lead.
    core = [polar(lead, a, 0) for a in turns[::2]]
    down = V(0, 0, -1)
    s.strip([s.put(p, down) for p in (polar(corner - 0.3, turns[0], 0), polar(corner - 0.3, turns[-1], 0))], [s.put(p, down) for p in core], "beech-end", flip=True)
    s.face([s.put(p, down) for p in (V(0, 0, 0), *core[::-1])], "graphite")
    lies = empty("lies", parent=root)
    lies.location = V(-long / 2, 0, flat) * MM
    set_so(lies, turned_to((0, 1, 0), math.pi / 2))
    s.many("side", [(V(), turned_to((0, 0, 1), k * TAU / 6)) for k in range(6)], lies)


ALONG = Matrix.Rotation(math.pi / 2, 4, "Y")


def eraser():
    """An eraser in its sleeve of card, one end of it worn round. The sleeve is a part of its own."""
    root = empty("eraser")
    wide, high = 18.0, 11.0
    s = Shape().boxed(cornered(high, wide, 1.4, 2), rounds([(-0.9, 0), (0, 0, 0.9), (0, 45, 3.4), (-4.2, 45)]), "sole")
    s.moved(ALONG).shift(V(-22.5, 0, high / 2 + 0.6)).object("rubber", parent=root)
    p = Shape()
    rows = [(-0.1, 0, 180, "paper"), (-0.1, 0, -90, "paper"), (-0.6, 0, -90, None), (-0.6, 0, 0, "print-blue"), (-0.6, 13, 0, "paper"), (-0.6, 16.4, 0, "print-dark"), (-0.6, 30, 0, None), (-0.6, 30, 90, "paper"), (-0.1, 30, 90, None), (-0.1, 30, 180, "paper"), (-0.1, 0, 180, None)]
    p.walled(cornered(high, wide, 1.4, 2), rows)
    p.moved(ALONG).shift(V(-18, 0, high / 2 + 0.6)).object("sleeve", parent=root)


def paper_clip():
    """A paper clip: one wire, bent three times, its tongue a little above the rest."""
    path = [(-4, -3.2, 0), (13.5, -3.2, 0), (13.5, 3.2, 0), (-13.5, 3.2, 0), (-13.5, -2.0, 0.1), (9.6, -2.0, 0.5), (9.6, 2.05, 0.9), (-5.4, 2.05, 1.3)]
    way = along([Vector(p) for p in bends(path, 3.1, 5)])
    ts = sorted({0.0, 1.0, *[k / way.length for k in lengths(path, 3.1, 5)]})
    Shape().rod(way, ts, oval(0.95, 0.95), 6, "polished").set_down().object("clip")


def lengths(path, bend, corner):
    """How far along it each of the points of such a wire is."""
    rows = [Vector(p) for p in bends(path, bend, corner)]
    out = [0.0]
    for a, b in zip(rows, rows[1:]):
        out.append(out[-1] + (b - a).length)
    return out


def ballpoint():
    """A ballpoint pen that one clicks: its tip, the clip and the knob are parts of their own."""
    root = empty("pen")
    lies = empty("lies", parent=root)
    b = Shape()
    b.spun(rounds([(3.4, 12), (4.4, 12, 0.4), (5.1, 24, 6), (5.1, 48), (4.9, 48.4), (5.1, 48.8)]), 16, "key-rubber")
    b.spun(rounds([(5.1, 48.8), (5.1, 122), (4.9, 122)]), 16, "blue-plastic")
    b.spun(rounds([(4.9, 122), (5.2, 122, 0.3), (5.2, 126, 0.5), (4.6, 134, 1.4), (2.4, 134.4)]), 16, "polished")
    b.object("barrel", parent=lies)
    Shape().spun(rounds([(0, 0), (0.45, 0.2), (0.6, 3), (1.3, 3.2), (2.9, 9.5), (4, 12.2), (3, 12.2)]), 14, "polished").object("tip", parent=lies)
    Shape().spun(rounds([(2.3, 131), (2.3, 143, 1), (0, 143.4)]), 12, "polished").object("knob", parent=lies)
    c = Shape()
    way = line([(4.4, 0, 131), (7.4, 0, 131.4), (8.4, 0, 126), (8, 0, 104), (6.9, 0, 90), (7.6, 0, 84)])
    c.rod(way, [0, 0.07, 0.13, 0.2, 0.55, 0.8, 0.92, 1], lambda t, a: (1.9 * math.copysign(abs(math.cos(a)) ** 0.6, math.cos(a)), 0.5 * math.copysign(abs(math.sin(a)) ** 0.6, math.sin(a))), 8, "polished", up=(1, 0, 0))
    c.object("clip", parent=lies)
    # It has rolled until its clip touches the desk.
    set_so(lies, turned_to((1, 0, 0), math.radians(60)) @ turned_to((0, 1, 0), math.pi / 2))
    grounded(root)


def binder_clip():
    """A binder clip of black spring steel on its back; its two handles turn in their eyes, one is folded down."""
    root = empty("clip")
    wide, back, deep = 25.0, 11.0, 13.0
    # From one eye down the side, across the back and up again; open enough for a few sheets.
    points = [(1.1, deep + 1.9), (2.6, deep + 1.2), (2.4, deep - 0.4), (0.5, deep - 0.9), (1.0, deep - 2.4), (back / 2, 0.6), (back / 2 - 0.8, 0.25)]
    path = [(0, *p) for p in points] + [(0, -y, z) for y, z in points[::-1]]
    way = along([Vector(p) for p in bends(path, 0.6, 2)])
    ts = [min(1, k / way.length) for k in lengths(path, 0.6, 2)]
    s = Shape().sheet(lambda x, t: way(t) + V(x, 0, 0), [-wide / 2, wide / 2], ts, 0.5, "black-steel")
    low = min(p.z for p in s.v)
    s.shift(V(0, 0, -low)).object("body", parent=root)
    eye = deep + 0.6 - low
    path = line([(-10.6, 0, 0), (-7.8, 0, 1), (-3.7, 0, 12), (-4.7, 0, 19), (0, 0, 23.6), (4.7, 0, 19), (3.7, 0, 12), (7.8, 0, 1), (10.6, 0, 0)])
    h = Shape().rod(path, fit(path, 20, even=0.4), oval(1.3, 1.3), 6, "polished", up=(0, 1, 0))
    one = h.object("handle", parent=root)
    other = again(one, V())
    other.name = "other-handle"
    for o, y, turn in ((one, -1.7, math.radians(9)), (other, 1.7, -math.acos((0.65 - eye) / 24.2) + 0.012)):
        o.location = V(0, y, eye) * MM
        set_so(o, turned_to((1, 0, 0), turn))


# ---- The clock ---------------------------------------------------------------------------------------------

def alarm_clock():
    """A round alarm clock on two feet: strokes and no figures on its face, its hands and its knobs parts of their own."""
    root = empty("clock")
    r, deep, up = 44.0, 38.0, 52.0
    body = empty("body", parent=root)
    body.location = V(0, 0, up) * MM
    set_so(body, turned_to((1, 0, 0), math.pi / 2 - 0.09))
    # Its axis is z here, the face at the top.
    lathe("case", [(rounds([(0, -deep / 2), (r - 6, -deep / 2, 2), (r, -deep / 2 + 7, 5), (r, deep / 2 - 1)]), "paint-blue"),
                   (rounds([(r, deep / 2 - 1), (r + 1, deep / 2 - 1, 0.5), (r + 1, deep / 2 + 1.4, 1), (r - 3.4, deep / 2 + 2, 0.8), (r - 3.6, deep / 2 - 3)]), "nickel"),
                   (rounds([(r - 3.6, deep / 2 - 3), (0, deep / 2 - 3)]), "paper")], 40, 4, body)
    cover = Shape().spun(rounds([(r - 3.5, deep / 2 + 0.8), (r * 0.5, deep / 2 + 1.7), (0, deep / 2 + 2)]), 20, "lens")
    cover.object("glass", parent=body)
    z = deep / 2 - 3
    tick = Shape()
    tick.flat([(-0.7, 33), (0.7, 33), (0.7, 38.4), (-0.7, 38.4)], z + 0.1, "print-dark")
    tick.many("stroke", [(V(), turned_to((0, 0, 1), -k * TAU / 12), (1.7, 1, 1) if k % 3 == 0 else (1, 1, 1)) for k in range(12)], body)
    def hand(name, long, wide, height, turn, mat):
        # (Pointed, and its origin is the axle.)
        s = Shape().plate([(-wide / 2, -6), (wide / 2, -6), (wide / 2, long - 5), (0, long), (-wide / 2, long - 5)], 0, 0.5, mat, bevel=0.12)
        s.spun(rounds([(2.4, 0), (2.4, 0.9), (0, 0.9)]), 10, mat)
        o = s.object(name, parent=body)
        o.location = V(0, 0, z + height) * MM
        set_so(o, turned_to((0, 0, 1), -math.radians(turn)))
    hand("alarm-hand", 20, 1.2, 0.3, 195, "brass")
    hand("hour-hand", 23, 2.6, 1.1, 215, "black-steel")
    hand("minute-hand", 34, 2, 1.9, 60, "black-steel")
    # The button that stops it, on the top.
    top = Shape().spun(rounds([(3.4, r - 1.5), (3.4, r + 3), (8.4, r + 3, 0.6), (8.4, r + 7, 1.6), (0, r + 7.8)]), 16, "nickel")
    top.moved(Matrix.Rotation(-math.pi / 2, 4, "X")).object("stop", parent=body)
    knob = Shape().spun(rounds([(1.6, -6), (1.6, -2.4), (5, -2.4, 0.5), (5.4, 3, 0.6), (0, 3.2)]), 10, "nickel")
    first = None
    for name, x, y, size in (("wind", 0, 12, 1.5), ("set-time", 15, -10, 1), ("set-alarm", -15, -10, 1)):
        o = again(first, V()) if first else knob.object(name, parent=body)
        first = first or o
        o.name, o["own"] = name, True
        o.location = V(x, y, -deep / 2 - 5) * MM
        set_so(o, turned_to((1, 0, 0), math.pi), (size, size, 1))
    # Two feet, splayed, and a third behind.
    f = Shape().spun(rounds([(0, 0), (2.2, 0, 1), (3.8, 17), (0, 17)]), 10, "nickel")
    f.many("foot", [(V(x, y, abs(a) * 2), turned_to((0, 1, 0), a)) for x, y, a in ((-30, -6, 0.42), (30, -6, -0.42), (0, 17, 0))], root)
    grounded(root)
