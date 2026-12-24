"""What is put down when one comes home: a key on its ring, and the leather fob that the ring goes through."""
import math

from kit import V, Shape, circle, empty, facing, fit, inset, line, ring, set_so, steps, turned_to

#: The ring: how far its wire runs from its middle, how thick the wire is, how upright it stands (degrees).
RING, WIRE, STANDS = 10.6, 1.7, 68
#: Where on the ring, in degrees from where it touches the ground, the key hangs, and the fob on the other side.
HANGS = 50
#: The middle of the key's hole, and of the fob's, on each of them.
KEY_HOLE, FOB_HOLE = V(-24.4, 0, 1.05), V(-21, 0, 2.4)


def key():
    """A plain key and a split ring. The ring leans, and holds the bow of the key a little off the ground."""
    root = empty("key-and-ring")
    bow = []
    for k in range(19):
        a = math.radians(24 + 312 * k / 18)
        c, s = math.cos(a), math.sin(a)
        r = (abs(c / 10.8) ** 3 + abs(s / 11.6) ** 3) ** (-1 / 3)
        bow.append((-19.2 + r * c, r * s))
    cuts = [(27.6, 1.9), (25.6, 1.9), (23.9, 0.4), (22.5, 0.4), (20.4, 2.7), (18.9, 2.7), (16.4, 0.9), (15, 0.9), (12.6, 3.0), (11.2, 3.0), (8.4, 0.1), (7, 0.1), (3.4, 3.5), (0.6, 4.1)]
    # Anticlockwise: along the back of the blade to the tip, back over the cuts, and round the bow.
    outline = [(-8.4, -5.3), (-6.6, -5.3), (-6.6, -4.1), (27.2, -4.1), (30, -1.3), (30, -0.3), *cuts, (-6.6, 4.1), (-6.6, 5.3), (-8.4, 5.3), *bow]
    s = Shape().plate(outline, 0, 2.1, "nickel", bevel=0.28, holes=[circle(2.9, 12, KEY_HOLE.x, 0)], hard=28, pockets=[([(-5.4, -2.7), (28.4, -2.7), (28.4, -1.2), (-5.4, -1.2)], 0.55)])
    height = RING * math.sin(math.radians(STANDS)) * (1 - math.cos(math.radians(HANGS))) + WIRE / 2 * (1 + math.cos(math.radians(STANDS)))
    lean = math.asin((height - KEY_HOLE.z) / (30 - KEY_HOLE.x))
    turn = turned_to((0, 1, 0), lean)
    lift = V(0, 0, 30 * math.sin(lean))
    set_so(s.object("key", parent=root), turn).location = lift * 0.001
    hole = turn @ KEY_HOLE + lift

    # Two turns of wire beside one another, its ends side by side.
    over = V(0, math.cos(math.radians(STANDS)), math.sin(math.radians(STANDS)))
    along = V(-1, 0, 0)
    a = math.radians(HANGS)
    middle = hole + (over * math.cos(a) + along * math.sin(a)) * RING
    # It is a quarter of a turn, eight times on; what closes its ends is seen at the first and the last.
    turns = empty("ring", parent=root)
    turns.location = middle * 0.001
    set_so(turns, facing(along, along.cross(over)))
    rise = WIRE * 0.98
    r = Shape()
    way = lambda t: V(RING * math.cos(t * math.pi / 2), RING * math.sin(t * math.pi / 2), rise * t / 4)
    round_ = lambda t, k: way(t) + V(math.cos(t * math.pi / 2) * math.cos(k), math.sin(t * math.pi / 2) * math.cos(k), math.sin(k)) * WIRE / 2
    r.grid(round_, steps(6), ring(6), "steel", shut_v=True)
    for t, d in ((0, V(0, -1, 0)), (1, V(-1, 0, 0))):
        r.face([r.put(round_(t, k), d) for k in ring(6)[:-1]], "steel", flip=t == 1)
    r.many("turn", [(V(0, 0, rise * (k / 4 - 1)), turned_to((0, 0, 1), k * math.pi / 2 + 0.4)) for k in range(8)], turns)


def fob():
    """Two layers of leather sewn together, with a steel eyelet that the key's ring goes through."""
    half = [(-27.5, 0), (-26.2, -6.2), (-21, -10.8), (-8, -14.6), (8, -16.8), (19, -16.4), (25, -12.4), (27.3, -5), (27.5, 0)]
    way = line([*half, *[(x, -y) for x, y in half[-2:0:-1]]], closed=True)
    outline = [tuple(way(t)) for t in fit(way, 28, even=0.35)[:-1]]
    root = empty("fob")
    s = Shape().plate(outline, 0, 3.4, "leather", bevel=0.55, holes=[circle(3.2, 10, FOB_HOLE.x, 0)], hard=60, side="leather-edge", rows=[(1.5, 0, "leather-edge"), (1.7, 0.4, "leather-edge"), (1.9, 0, "leather-edge")])
    eye = line([(2.55, 1.7), (2.7, 3.5), (3.4, 4.1), (4.4, 4.0), (5.2, 3.35)], dense=8)
    s.turned(lambda t: eye(1 - t), [0, 0.3, 0.55, 0.78, 1], 12, "steel", x=FOB_HOLE.x)
    s.turned(lambda t: (eye(t).x, 3.4 - eye(t).y), [0, 0.22, 0.45, 0.7, 1], 12, "steel", x=FOB_HOLE.x)
    # (It lies on its eyelet and its seam.)
    rise = V(0, 0, 0.7)
    s.shift(rise).object("leather", parent=root)
    one = Shape()
    one.grid(lambda t, a: V(t * 1.45, 0.45 * math.cos(a) * (1 - 0.6 * t * t), 0.42 * math.sin(a) * (1 - 0.9 * t * t)), [-1, 0, 1], [0, math.pi / 3, 2 * math.pi / 3, math.pi], "stitch", flip=True)
    seam = line(inset(outline, 3.0), closed=True)
    count = round(seam.length / 4.6)
    places = []
    for k in range(count):
        t = (k + 0.5) / count
        p, d = seam(t), seam((t + 0.004) % 1) - seam((t - 0.004) % 1)
        if (V(*p) - V(FOB_HOLE.x, 0)).length > 6.4:
            for z, up in ((3.4, 1), (0, -1)):
                places.append((V(*p, z) + rise, facing(V(*d), V(0, 0, up))))
    one.many("stitch", places, root)
