"""What stands by the sink: the mug, the spoon, the drying rack and the cloth."""
import math

from kit import MM, TAU, V, Shape, again, along, bends, ease, empty, fit, line, mix, oval, ring, steps, table, turned_to, wire


def mug():
    """A straight mug, glazed all over but for the ring that it stands on."""
    wall = 40.0
    outside = [(0, 2.6), (24.5, 2.6), (26.2, 0.5), (27.4, 0), (29, 0.5), (30.6, 2.8), (35.5, 6.4), (39, 12.5), (wall, 20), (wall, 45), (wall, 70), (wall, 90.6)]
    lip = [(39.6, 93.6), (38.2, 95), (36.7, 93.4), (36.3, 90)]
    inside = [(36.2, 70), (36.2, 45), (36, 22), (34, 13.5), (28.5, 8.8), (20, 7.6), (0, 7.4)]
    profile = line(outside + lip + inside)
    root = empty("mug")
    # A quarter of the cup, four times.
    s = Shape()

    def cup(t, a):
        r, z = profile(t)
        return V(r * math.cos(a), r * math.sin(a), z)
    s.grid(cup, fit(profile, 20, even=0.03), steps(9, 0, math.pi / 2), "glaze", flip=True)
    s.many("cup", [(V(), turned_to((0, 0, 1), k * math.pi / 2)) for k in range(4)], root)
    # The ear, drawn in the plane that goes through the axis; its ends widen into the wall.
    path = line([(37.8, 0, 79), (46, 0, 81), (57, 0, 80.4), (69, 0, 72.5), (76, 0, 57), (75, 0, 41.5), (66, 0, 28), (55, 0, 23), (46, 0, 23), (37.8, 0, 24.5)])
    wider = lambda t: 1 + 0.6 * (1 - ease(min(t, 1 - t), 0, 0.12))
    ear = Shape()
    ear.swept(path, fit(path, 14, even=0.45), oval(lambda t: 9.4 * wider(t), lambda t: 12.4 * wider(t)), ring(8), "glaze", up=(0, 1, 0))
    ear.object("ear", parent=root)


def spoon():
    """A teaspoon at rest: it touches the table under the bowl and at the end of the handle."""
    long = 145.0
    # Half as wide; how high the middle line runs; how deep the bowl is; how thick the metal.
    half = table([(0, 0), (0.6, 3.6), (3, 8.1), (8, 12.3), (15, 15), (22, 15.7), (30, 14.2), (38, 10.2), (44, 6.2), (49, 3.9), (56, 2.9), (66, 2.8), (85, 3.3), (110, 4.4), (130, 5.6), (138, 5.7), (142.5, 4.3), (144.6, 1.9), (145, 0)])
    high = table([(0, 8.6), (10, 8.3), (25, 8.2), (40, 8.9), (49, 10.4), (60, 13.2), (75, 15.9), (92, 16.6), (110, 14.2), (128, 8.6), (140, 3.2), (145, 1.0)])
    deep = table([(0, 0), (4, 2.6), (12, 6.1), (22, 7.6), (32, 6.6), (41, 3.4), (49, 0.7), (56, -0.35), (80, -0.5), (130, -0.6), (145, 0)])
    thick = table([(0, 0.9), (20, 1.1), (44, 1.9), (56, 2.6), (80, 2.1), (120, 1.6), (145, 1.4)])

    def at(x, a):
        w = max(half(x), 0.0)
        c, z = math.cos(a), math.sin(a)
        # (A thin edge that is round: the metal is as thick as it is but for the last of its width.)
        up = math.copysign(abs(z) ** 0.55, z)
        lie = 1 - abs(c) ** 2.2
        return V(x - long / 2, w * c, high(x) - deep(x) * lie + thick(x) / 2 * up * min(1, w / 2))

    ends = [0, 0.35, 1.6, 4, 8, 13, 19, 25, 31, 36.5, 41.5, 46, 50.5, 56, 64, 75, 88, 101, 114, 126, 134, 139, 142.4, 144.4, 145]
    round_ = [0, 0.32, 0.85, math.pi / 2, math.pi - 0.85, math.pi - 0.32, math.pi, math.pi + 0.32, math.pi + 0.85, math.pi * 1.5, TAU - 0.85, TAU - 0.32, TAU]
    s = Shape()
    s.grid(at, ends, round_, "polished", shut_v=True, flip=True)
    low = min(p.z for p in s.v)
    s.v = [p - V(0, 0, low) for p in s.v]
    s.object("spoon")


#: The rack's rim: how wide, deep and high its wire runs, and where its long sides are.
RIM = (340.0 - 5, 236.0, 150.0)


def rack():
    """A basket of round wire, welded where the wires cross."""
    wide, depth, high = RIM
    floor = 16.0
    root = empty("rack")
    x, y = wide / 2, depth / 2
    top = [V(sx * x, sy * y, high) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    wire("rim", top, 5, "steel", bend=26, closed=True, parent=root, corner=4)
    # Down the front, along under the floor and up the back; the lengthwise ones lie on those.
    lean = 5
    hoop = [V(0, -y, high), V(0, -y + lean, floor), V(0, y - lean, floor), V(0, y, high)]
    n, pitch = 14, 22.0
    first = -pitch * (n - 1) / 2
    bar = wire("upright", hoop, 3, "steel", bend=11, at=V(0, 0, floor), parent=root)
    bar.location.x = first * MM
    for i in range(1, n):
        again(bar, V(first + pitch * i, 0, floor))
    rise = floor + 2.6
    end = [V(-x, 0, high), V(-x + lean, 0, rise), V(x - lean, 0, rise), V(x, 0, high)]
    m, gap = 7, 30.0
    long = wire("lengthwise", end, 3, "steel", bend=11, at=V(0, 0, rise), parent=root)
    long.location.y = -gap * (m - 1) / 2 * MM
    for i in range(1, m):
        again(long, V(0, gap * (i - (m - 1) / 2), rise))
    # What the plates lean on.
    prop = [V(0, -30, rise), V(0, -30, rise + 58), V(0, 30, rise + 58), V(0, 30, rise)]
    stay = wire("divider", prop, 3, "steel", bend=16, at=V(0, 0, rise), parent=root, corner=4)
    stay.location.x = (first + pitch / 2) * MM
    for i in range(1, 9):
        again(stay, V(first + pitch * (i + 0.5), 0, rise))
    # Two runners bent down to four feet.
    beside = 121 + 3.3
    leg = [V(0, -y + 42, floor - 0.4), V(0, -y + 34, floor - 0.6), V(0, -y + 28, 3.5), V(0, -y + 8, 3.5), V(0, -y + 3.4, floor + 4), V(0, -y + 2.2, floor + 34)]
    way = along(bends(leg, 5, 2))
    foot = Shape()
    foot.swept(way, [0, 0.13, 0.17, 0.24, 0.32, 0.61, 0.66, 0.70, 0.74, 1], oval(4, 4), ring(6), "steel")
    pad = [(-8, 0), (-8, 2.4), (-7, 3.5), (7, 3.5), (8, 2.4), (8, 0)]
    pad = along([V(*p) for p in pad])
    foot.grid(lambda t, a: V(pad(t).y * math.cos(a), pad(t).x - y + 18, pad(t).y * math.sin(a) + 3.5), [0, 0.1102, 0.1785, 0.8215, 0.8898, 1], ring(8), "foot", shut_v=True)
    foot.many("leg", [(V(sx, 0, 0), turned_to((0, 0, 1), turn)) for sx in (-beside, beside) for turn in (0, math.pi)], root)


# ---- The cloth ---------------------------------------------------------------------------------------------

SIDE = 350.0
#: Where the blue runs, from the edge of the cloth: a broad band and a fine one.
BLUE = ((26.0, 40.0), (45.0, 48.0))


def sway(x, y, k=1.0):
    """The soft unevenness of cloth that hands have laid down."""
    return k * (math.sin(x * 0.041 + y * 0.023 + 0.6) + 0.6 * math.sin(y * 0.057 - x * 0.031 + 2.1) + 0.35 * math.sin(x * 0.093 + 1.3) * math.cos(y * 0.081))


def cloth():
    """The dish towel folded: once in half, then twice across, as it lies by the sink."""
    across, layer = SIDE / 2, 1.3
    reach = SIDE / 3 - 4
    gap = 3.3
    # The way that the doubled cloth runs, seen from its side: three layers and the two bends between them.
    x0, x1 = -reach / 2, reach / 2
    way = [(x1 - 4, 0), (x0 + 30, 0), (x0 + 5, 0.1), (x0 + 0.9, gap * 0.28), (x0 + 0.9, gap * 0.72), (x0 + 5, gap * 0.98), (x0 + 30, gap), (x1 - 30, gap), (x1 - 5, gap * 1.03), (x1 - 0.8, gap * 1.3), (x1 - 0.8, gap * 1.75), (x1 - 5, gap * 2.03), (x1 - 30, gap * 2.04), (x0 + 30, gap * 2.02), (x0 + 7, gap * 1.98)]

    def lay(p):
        # Fuller at the folds and in the middle, thin where a hand has pressed it down.
        full = 1 + 0.16 * sway(p.x * 1.3, p.y * 1.2) + 0.28 * math.exp(-(((p.x - x1) / 16) ** 2)) + 0.2 * math.exp(-(((p.x - x0) / 14) ** 2))
        return V(p.x + sway(p.y, p.z * 7, 0.8), p.y + sway(p.x, p.z * 5, 0.9), p.z * full)
    draped(line([(x, 0, z + layer) for x, z in way]), 16, across, layer, (100, 158), lay, stands=True)


def hung():
    """The same towel over the long side of the rack, folded lengthwise; its origin is the middle of the rim's wire.
    Outside (+x) it ends above the counter. Inside it follows the wires down, and what is left lies on the floor."""
    across, layer = SIDE / 2, 1.3
    r = 2.5 + layer * 1.1
    out, floor = 142.0, RIM[2] - 22
    # The wires of the side lean inward by 5 mm on their way down.
    side = lambda down: (-3.4 - 5 * down / 134, -down)

    def way(end):
        fall = [(r + 1.5, -out), (r + 1.0, -out * 0.66), (r + 0.4, -out * 0.3), (r, -8), (r * 0.72, r * 0.72), (0, r), (-r * 0.72, r * 0.72), (-r, -8)]
        lie = [side(45), side(85), side(floor - 11), (-11, -floor + 3), (-18, -floor), (-32, -floor), (-end, -floor)]
        return line([(x, 0, z) for x, z in fall + lie])

    def fall(p):
        # Soft folds that open downward, always away from the wires. Inside they are gone where the cloth turns, and
        # on the floor they are low waves.
        down = ease(-p.z, 0, 150)
        inside = p.x < 0
        free, flat = 1 - ease(-p.z, 60, 112), ease(-p.x, 20, 50)
        fold = 0.5 + 0.5 * math.sin(p.y * 0.066 + (-1.1 if inside else 1.1) + 0.004 * p.z)
        fold = max(0.0, 12 * fold + 2.4 * math.sin(p.y * 0.031 + p.z * 0.045)) * down
        swing = -p.z * (0.05 if inside else -0.03)
        hem = 0 if inside else 3.4 * math.sin(p.y * 0.029 + 1) * down
        return V(p.x + (-1.6 * fold * free if inside else fold), p.y * (1 - 0.16 * down) + swing, p.z + hem + (0.45 * fold * flat if inside else 0))
    draped(way(60 + SIDE - way(60).length), 16, across, layer, (78, 106, 134, 162), fall)


def draped(path, rows, wide, layer, inner, lay, stands=False, bands=BLUE, mats=("cotton", "cotton-blue")):
    """Two layers of cloth, joined in a fold at +y and open at -y where their hems are, laid along `path`."""
    half = wide / 2
    blue = [e for band in bands for e in band]
    # (across, how far off the middle between the layers, place on the cloth from the loose edge)
    middle = [(-half + p, 1.0, p) for p in inner]
    upper = [(-half, 0.0, 0.3), (-half, 1.05, 0.0), (-half + 7, 1.14, 7), (-half + 8.6, 0.93, 8.6)] + [(-half + b, 0.95, b) for b in blue] + middle
    lower = [(y, -off, p) for y, off, p in reversed(middle)] + [(-half + 48, -1.0, 48), (-half + 8.6, -0.9, 8.6), (-half, -1.05, 0.0), (-half, 0.0, 0.3)]
    section = upper + [(half, 0.55, wide), (half, -0.55, wide)] + lower
    s = Shape()
    ts = fit(path, rows, even=0.45)
    long = path.length

    def at_(t, k):
        i = min(len(section) - 2, int(k))
        y, off, _ = (mix(a, b, k - i) for a, b in zip(section[i], section[i + 1]))
        h = 1e-3
        p, d = path(t), path(min(1, t + h)) - path(max(0, t - h))
        # The ends are hems too: thicker for 7 mm.
        end = min(t, 1 - t) * long
        thick = layer * (1.12 if 0.5 < end < 7 else 1.0)
        n = V(d.z, 0, -d.x).normalized()
        return lay(V(p.x, y, p.z) + n * off * thick)

    lo = 7 / long
    ts = sorted({0, lo, lo * 1.25, 1 - lo * 1.25, 1 - lo, 1, *(t for t in ts if 1.6 * lo < t < 1 - 1.6 * lo)})
    count = len(section)
    band = lambda t, k: mats[1] if any(lo_ < mix(section[int(k)][2], section[min(count - 1, int(k) + 1)][2], 0.5) < hi_ for lo_, hi_ in bands) and k < len(upper) else mats[0]
    s.grid(at_, ts, list(range(count)), band, uv=lambda t, k: (section[int(k)][2], t * long), flip=True)
    # The two short ends, closed.
    for t, turn in ((0, True), (1, False)):
        rim = [at_(t, k) for k in range(count)]
        d = (path(min(1, t + 0.01)) - path(max(0, t - 0.01))).normalized() * (-1 if t == 0 else 1)
        ids = [s.put(p, d, (section[k][2], t * long)) for k, p in enumerate(rim)]
        s.strip(ids[: len(upper) + 1], ids[: len(upper) : -1], mats[0], flip=turn)
    if stands:
        low = min(p.z for p in s.v)
        s.v = [p - V(0, 0, low) for p in s.v]
    s.object("cloth")
