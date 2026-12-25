"""The town's three gates, one behind the other, as Corroyer drew them (figs. 93 to 98); and the abbey's: the great stairs
outside it, the yard before its gatehouse (fig. 82), and the way in between the two towers (figs. 15, 75, 78). The survey
has the two outer gates not at all, only the ground before and behind them."""
import math

import numpy as np

from frame import GROUND, church
from fronts import Face, footlight, framed, lantern, ringed
from shapes import block, crenels, group, prism, put, right_of, turned, unit
from street import DOWN, RISER, drawn

# The floor of the yard before the gatehouse: from there Corroyer measured the abbey's heights.
YARD = 51.7
# The survey has the entrance further out than fig. 15 does, once that lies right on the church: by so much, along the
# church and across it.
ALONG, ACROSS = ((30, 44, 58), (0, 1.3, 1.0)), ((-12.5, -4, 6.8, 18), (-0.5, 0.45, 1.7, 0))


def gate(u, v):
    """A place at the entrance, as the plan has it, in the island's frame."""
    return church(u + np.interp(u, *ALONG), v + np.interp(v, *ACROSS))


# The yard itself.
YARDS = [gate(*q) for q in ((46.6, 8.8), (52.0, 5.8), (52.2, -1.4), (56.9, -1.3), (56.0, 8.4), (57.7, 13.0), (58.9, 19.4), (55.0, 20.6),
                            (50.8, 20.8), (47.4, 17.4))]
# So high over it lie the sill of the hall of the guards, and that hall's own floors.
SILL = YARD + 7.3
# What one goes up from the yard: along the church's own frame, places and heights.
CLIMB = [(50.6, 9.2, YARD), (50.1, 8.5, YARD), (49.2, 5.6, YARD + 1.78), (48.3, 0.5, YARD + 4.81), (46.8, -3.8, SILL)]


def screen(a, b, thick, foot, top, holes, kind="rubble", stone="abbey", ring=0.34, rim=None):
    """A wall of its own with openings through it, seen from both sides."""
    front, back = Face(a, b), Face(np.array(b, float) - right_of(unit(np.subtract(b, a))) * thick,
                                   np.array(a, float) - right_of(unit(np.subtract(b, a))) * thick)
    long = front.long
    outline = [(0, foot), (long, foot), (long, top), (0, top)]
    mirrored = [[(long - s, z) for s, z in hole][::-1] for hole in holes]
    front.sheet(kind, outline, holes)
    back.sheet(kind, outline, mirrored)
    for hole, other in zip(holes, mirrored):
        front.rim(stone, hole, 0, -thick)
        framed(front, stone, hole, 0.05, ring)
        framed(back, stone, other, 0.05, ring)
    for s in (0, long):
        put(kind, [front.at(s, foot, 0), front.at(s, foot, -thick), front.at(s, top, -thick), front.at(s, top, 0)], [(0, 1, 2, 3)])
    put(rim or kind, [front.at(s, top, d) for s, d in ((0, 0), (long, 0), (long, -thick), (0, -thick))], [(0, 1, 2, 3)])
    return front


def outer_gates(street):
    """The first gate, beside the guard house of the burghers, and the second, through the old outwork."""
    a, b = np.array((-42.6, -105.6)), np.array((-26.0, -107.9))
    # (From outside its right is the town's left.)
    k = street.near(-37.4, -106.5)
    z = street.high[k]
    face = Face(a, b)
    s = float(np.dot(street.at[k] - a, face.way))
    out = np.array((-0.14, -1.0))
    a, b = a + out * 0.6, b + out * 0.6
    screen(a, b, 1.2, 5.2, z + 5.0, [ringed(s, z - 0.4, 3.3, 3.9, 1.65, 6), ringed(s - 3.0, z - 0.4, 1.0, 2.5, 0.5)])
    crenels("rubble", a - right_of(face.way) * 0.25, b - right_of(face.way) * 0.25, z + 4.95, 0.8, 1.4, 0.6, 0.45)
    k = street.near(-20.6, -98.9)
    way, z, p = street.way[k], street.high[k], street.at[k]
    side = right_of(way)
    a, b = p + side * 2.6, p - side * 3.4
    screen(a, b, 1.5, z - 1.5, z + 5.2, [ringed(2.6, z - 0.4, 3.5, 4.0, 1.5, 6)])
    lantern(Face(b - way * -1.5, a - way * -1.5), 1.2, z + 3.2)


def kings_gate(face, s, z):
    """On the king's lodging: a tall panel between two slender buttresses, from which the drawbridge hung, the row of
    corbels over it, the iron teeth of the portcullis under its arch; beside it the postern."""
    for x in (-1.95, 1.95):
        face.bar("abbey", s + x - 0.24, s + x + 0.24, z + 0.1, z + 8.1, 0, 0.3)
        # The slots that the drawbridge's arms lay in.
        face.bar("opening", s + x * 0.82 - 0.09, s + x * 0.82 + 0.09, z + 4.0, z + 7.6, 0.0, 0.012)
    face.bar("abbey", s - 1.7, s + 1.7, z + 4.0, z + 4.22, 0, 0.16)
    # What is left of the arms of the king, of the abbey and of the town: only that there was something.
    face.bar("abbey", s - 0.42, s + 0.42, z + 5.0, z + 6.1, 0, 0.1)
    for x in (-0.95, 0.95):
        face.bar("abbey", s + x - 0.24, s + x + 0.24, z + 4.75, z + 6.3, 0, 0.12)
    face.bar("abbey", s - 1.4, s + 1.4, z + 4.4, z + 4.68, 0, 0.12)
    for k in range(9):
        x = s - 2.2 + 4.4 * k / 8
        for n in range(3):
            face.bar("abbey", x - 0.11, x + 0.11, z + 7.5 + 0.28 * n, z + 7.8 + 0.28 * n, 0, 0.2 + 0.2 * n)
    face.bar("abbey", s - 2.35, s + 2.35, z + 8.36, z + 9.5, 0, 0.62)
    for k in range(7):
        x = s - 1.17 + 2.34 * k / 6
        face.bar("steel", x - 0.03, x + 0.03, z + 2.5, z + 3.6, -0.55, 0.05)
    for y in (2.72, 3.1):
        face.bar("steel", s - 1.3, s + 1.3, z + y, z + y + 0.05, -0.55, 0.06)


def under(faces, wide, high):
    """The passage between the openings through which one goes under a house: its two sides, and its vault or its beams."""
    for (one, s, z), (other, t, y) in zip(faces, faces[1:]):
        rise = min(0.7, wide * 0.24)
        a, b = np.array(one.at(s, 0)[:2]), np.array(other.at(t, 0)[:2])
        rings = []
        for face, x, foot in ((one, s, z), (other, t, y)):
            # (Which end of the opening lies to the left as one goes.)
            turn = 1 if np.dot(face.way, right_of(b - a)) > 0 else -1
            rings.append([(*face.at(x + turn * q, 0)[:2], up + foot) for q, up in ringed(0, -0.4, wide, high + 0.4, rise, 5)])
        n = len(rings[0])
        put("rubble", [*rings[0], *rings[1]], [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(1, n)])


def stairs(kind, places, wide, riser=RISER, side=0.0, foot=None, before=0):
    """Steps along places (x, y, height), so wide to each side, or to its left and its right; `foot`: how far down their sides go, if those
    are seen; `before`: so many of the first lie in the street, before the door."""
    p = np.array(places, float)
    along = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]
    many = max(1, round(abs(p[-1, 2] - p[0, 2]) / riser))
    way = np.gradient(p[:, :2], along, axis=0) if len(p) > 2 else np.repeat([p[1, :2] - p[0, :2]], 2, 0)
    way = way / np.linalg.norm(way, axis=1)[:, None]
    heights = np.linspace(p[0, 2], p[-1, 2], many + 1)
    up = 1 if p[-1, 2] > p[0, 2] else -1

    def edge(z):
        d = np.interp(up * z, up * p[:, 2], along)
        q = np.array([np.interp(d, along, p[:, k]) for k in (0, 1)])
        w = wide(d / along[-1]) if callable(wide) else wide
        return q, unit([np.interp(d, along, way[:, k]) for k in (0, 1)]), w if isinstance(w, tuple) else (w - side, w + side)

    own = group[0]
    for k, (a, b) in enumerate(zip(heights, heights[1:])):
        group[0] = "street" if k < before else own
        (p0, d0, w0), (p1, d1, w1) = edge(a), edge(b)
        l0, r0 = p0 - right_of(d0) * w0[0], p0 + right_of(d0) * w0[1]
        l1, r1 = p1 - right_of(d1) * w1[0], p1 + right_of(d1) * w1[1]
        tread = max(a, b)
        put(kind, [(*l0, tread), (*r0, tread), (*r1, tread), (*l1, tread)], [(0, 1, 2, 3)])
        l, r = (l0, r0) if up > 0 else (r1, l1)
        put(kind, [(*l, min(a, b) - 0.02), (*r, min(a, b) - 0.02), (*r, tread), (*l, tread)], [(0, 1, 2, 3)])
        if foot is not None:
            for q0, q1 in ((l0, l1), (r0, r1)):
                put(kind, [(*q0, min(a, b) - foot), (*q1, min(a, b) - foot), (*q1, tread), (*q0, tread)], [(0, 1, 2, 3)])
    group[0] = own


def great_stairs(street, first, last, gaps):
    """The walls on both sides of the great stairs: on the west what holds the rock under the Merveille, on the east a
    parapet with its teeth, that goes up with them. `gaps`: where one comes in from the gardens, and goes to the ramparts."""
    for a in range(first, last, 8):
        b = min(a + 8, last)
        for side, thick, over, foot in ((-1, 0.8, 4.4, 1.5), (1, 0.9, 1.5, 7.0)):
            if side < 0 and any(a - 3 < gap < b + 3 for gap in gaps):
                continue
            line = [street.at[k] + street.left[k] * side * WIDE for k in (a, b)]
            z0, z1 = street.high[a], street.high[b]
            out = [street.left[k] * side * thick for k in (a, b)]
            near, far = line, [q + o for q, o in zip(line, out)]
            top = max(z0, z1) + over
            corners = [(*q, z) for q, z in ((near[0], z0 - 0.4), (near[1], z1 - 0.4), (near[1], top), (near[0], top),
                                            (far[0], z0 - foot), (far[1], z1 - foot), (far[1], top), (far[0], top))]
            put("rubble", corners, [(0, 1, 2, 3), (4, 5, 6, 7), (3, 2, 6, 7), (0, 3, 7, 4), (1, 2, 6, 5)])
            if side > 0:
                q0, q1 = ((n + f) / 2 for n, f in zip(near, far))
                block("rubble", q0 * 0.5 + q1 * 0.5, unit(q1 - q0), np.linalg.norm(q1 - q0) * 0.55, 0.5, top, top + 0.75)


# Metres from the middle of the great stairs to their walls.
WIDE = 1.65


def yard(street):
    """The yard before the gatehouse, behind its wall with teeth, and the door by which one comes in from the great stairs."""
    prism("rubble", YARDS, YARD - 9, YARD - 0.02, "paved")
    # Outside: the line of its wall from the south round to the great stairs.
    line = [gate(*q) for q in ((52.0, -1.8), (57.4, -1.7), (56.5, 8.4), (58.2, 12.9), (59.4, 19.6))]
    for a, b in zip(line, line[1:]):
        front = screen(a, b, 0.9, YARD - 10, YARD + 1.35, [])
        crenels("rubble", front.a - front.out * 0.25, front.b - front.out * 0.25, YARD + 1.3, 0.95, 1.5, 0.65, 0.5)
    # Towards the great stairs, with a door through it.
    a, b = gate(59.4, 19.6), gate(50.0, 21.0)
    face = Face(a, b)
    s = float(np.dot(np.array(gate(56.2, 20.2)) - face.a, face.way))
    screen(a, b, 0.9, YARD - 6, YARD + 3.9, [ringed(s, YARD - 0.4, 1.9, 3.0, 0.75, 5)])
    lantern(Face(b - right_of(face.way) * 0.9, a - right_of(face.way) * 0.9), face.long - s + 1.7, YARD + 2.7)
    # On the west the rock and the foot of the hall of the poor.
    screen(gate(46.4, 8.6), gate(47.2, 17.6), 0.8, YARD - 3, YARD + 5.2, [])
    screen(gate(47.2, 17.6), gate(50.2, 21.2), 0.8, YARD - 3, YARD + 5.2, [])


def gatehouse():
    """Between its two towers: a door as high as a church's, and the steep stairs behind it, in half darkness."""
    west, east = gate(46.9, 6.4), gate(52.0, 5.0)
    face = Face(east, west)
    middle = float(np.dot(np.array(gate(49.45, 5.7)) - face.a, face.way))
    top = YARD + 21
    screen(east, west, 1.3, YARD - 3, top, [ringed(middle, YARD + 1.2, 2.3, 5.0, 1.75, 6)], "abbey")
    # Its towers: rows of warm and of grey stone, one over the other.
    for at in (gate(46.6, 5.4), gate(52.3, 3.9)):
        turned("abbey", at, [(2.05, YARD - 4), (1.95, YARD + 2), (1.85, YARD + 20.4), (2.15, YARD + 21), (2.15, YARD + 22.3),
                             (1.5, YARD + 22.3)], 18)
    return face


def gate_stairs():
    """From the yard up to the sill of the hall of the guards: thirty-three steps, as Corroyer counted them."""
    before, group[0] = group[0], "guards"
    places = [(*gate(u, v), z) for u, v, z in CLIMB[1:]]

    def wide(t):
        return 2.0 - 0.7 * min(1, t / 0.24) + 0.35 * max(0, min(1, (t - 0.3) / 0.2)) if t < 0.86 else 1.75 if t < 0.96 else 1.3

    stairs("paved", places, wide, 7.3 / 33, before=8)
    # What one goes between: the inside of the gatehouse, and then the walls that carry the hall.
    left = [gate(*q) for q in ((50.9, 4.4), (50.5, 1.0), (49.9, -0.4), (48.6, -4.2))]
    right = [gate(*q) for q in ((47.4, 5.2), (46.2, 1.4), (46.0, -0.2), (44.9, -3.6))]
    for line in (left, right):
        for a, b in zip(line, line[1:]):
            put("abbey", [(*a, YARD), (*b, YARD), (*b, SILL + 5.4), (*a, SILL + 5.4)], [(0, 1, 2, 3)])
    # A pointed vault that goes up with them.
    span = 7
    for (a, b), (c, d), z0, z1 in zip(zip(left, right), zip(left[1:], right[1:]), (57.4, 58.6, 60.4), (58.6, 60.4, 62.2)):
        rows = []
        for (p, q), z in (((a, b), z0), ((c, d), z1)):
            half = np.linalg.norm(q - p) / 2
            for k in range(span + 1):
                t = k / span * 2 - 1
                rows.append((*(p + (q - p) * (t + 1) / 2), z + 1.25 * half * math.sqrt(max(0, 1 - abs(t) ** 1.7))))
        put("abbey", rows, [(k, k + 1, span + 2 + k, span + 1 + k) for k in range(span)])
    lantern(Face(right[1], right[0]), 1.4, YARD + 6.2)
    lantern(Face(right[2], right[1]), 0.8, YARD + 9.2)
    lantern(Face(left[3], left[2]), 1.6, YARD + 11.0)
    group[0] = before


# From the cellar's west door down to the gardens; from there through the wall to the great stairs; from them up on the
# ramparts; and at the end down from those: places (x, y, height), and how wide to a side.
def slopes(street):
    k = street.near(9.0, 62.8)
    j = street.near(27.9, 76.7)
    top = len(street.at) - 16
    return [
        ([(*church(-20.6, 35.6), 62.1), (*church(-24.4, 36.2), 62.1), (*church(-31.0, 37.2), 58.25)], 1.1, 5.5),
        ([(*church(-37.0, 37.9), 58.2), (*church(-45.4, 39.6), 54.2), (*church(-50.6, 41.8), 51.2), (*church(-51.8, 44.8), 49.6), (*church(-49.0, 46.9), 49.0)],
         1.1, 2.4),
        ([(-6.0, 59.9, 49.0), (0.0, 60.4, 48.8), (5.0, 61.7, 45.9), (*(street.at[k] - street.left[k] * 1.3), street.high[k])], 1.3, 4.0),
        ([(28.6, 78.2, street.high[j]), (31.4, 82.4, 35.7), (33.4, 86.4, 36.0), (34.4, 88.0, 36.0)], 1.2, 2.5),
        (DOWN, 0.8, 6.8),
        # The last of the great stairs, up to the door of the yard.
        ([(*street.at[top], street.high[top]), (10.6, 45.6, YARD), (*gate(56.2, 20.2), YARD)], 1.5, 2.5),
    ]


def lights(street, walk, foot, garden):
    """Beside the great stairs, which begin at the street's place `foot`, the way through the garden and the walk on the ramparts, by
    turns on this side and that."""
    path = drawn(np.array(garden, float), 0.5, 2)
    stairs_ = np.c_[street.at[foot:-6], street.high[foot:-6]]
    for line, wide, apart in ((stairs_, WIDE - 0.25, 9), (path, 0.95, 13), (walk, 0.85, 14)):
        far = np.r_[0, np.cumsum(np.hypot(*np.diff(line[:, :2], axis=0).T))]
        for n, k in enumerate(np.searchsorted(far, np.arange(apart / 2, far[-1] - 2, apart))):
            way = unit(line[min(k + 1, len(line) - 1), :2] - line[max(k - 1, 0), :2])
            footlight(line[k, :2] + right_of(way) * wide * (1 if n % 2 else -1), line[k, 2])


def trodden(street):
    """The same for the ground (./land.py), which lies under them."""
    out = []
    for places, wide, _ in [*slopes(street)[1:4], slopes(street)[5]]:
        p = np.array(places, float)
        long = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]
        t = np.linspace(0, long[-1], int(long[-1] / 0.5) + 2)
        line = np.stack([np.interp(t, long, p[:, k]) for k in range(3)], 1)

        def at(x, y, line=line, wide=wide):
            x, y = np.asarray(x, float), np.asarray(y, float)
            best, high = np.full(x.shape, 99.0), np.zeros(x.shape)
            for px, py, pz in line:
                off = np.hypot(x - px, y - py)
                high = np.where(off < best, pz, high)
                best = np.minimum(best, off)
            return np.clip((wide + 2.2 - best) / 1.2, 0, 1), high
        out.append(at)
    return out


def descents(street):
    from ramparts import railed
    for places, wide, foot in slopes(street):
        for a, b in zip(places, places[1:]):
            way = np.subtract(b[:2], a[:2])
            run = np.hypot(*way)
            d = right_of(unit(way)) * wide
            if abs(b[2] - a[2]) > 0.09 * run:
                stairs("paved", [a, b], wide, 0.165, 0.0, foot)
            else:
                q = [(*(np.array(p[:2]) + d * s), p[2]) for p, s in ((a, -1), (a, 1), (b, 1), (b, -1))]
                put("paved", q, [(0, 1, 2, 3)])
                for i, j in ((0, 3), (2, 1)):
                    put("rubble", [q[i], q[j], (*q[j][:2], q[j][2] - foot), (*q[i][:2], q[i][2] - foot)], [(0, 1, 2, 3)])
            many = max(1, round(run / 2))
            line = np.linspace(np.array(a, float), np.array(b, float), many + 1)
            for side in (-1, 1):
                # A rail where one could fall.
                fall = line[:, 2] - GROUND.at(*(line[:, :2] + d * side * (1 + 0.8 / wide)).T) > 1.2
                for k in range(many):
                    if fall[k] and fall[k + 1]:
                        railed(line[k, :2] + d * side * 0.95, line[k + 1, :2] + d * side * 0.95, line[k, 2], line[k + 1, 2])
