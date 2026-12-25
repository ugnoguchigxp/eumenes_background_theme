"""The abbey's upper floors from within, as Corroyer drew them (figs. 15, 17, 23, 24, 29, 58, 59, 69, 75): the hall of the
guards, the stairs between the church and the abbots' lodgings, the church, the cloister and the refectory. Places are
metres in the church's frame, heights the survey's."""
import math

import numpy as np

from frame import EAST, church
from fronts import Face, framed, lantern, ringed
from gates import SILL, YARD, gate
from rooms import (Room, arched, barrel, column, fan, flight, glazed, halls, lampstand, notched, passage, pillar, respond, screened,
                   slab, uv_of, vaulted, walled)
from shapes import block, crenels, group, lot, put, right_of, turned, unit

CHURCH, CHOIR, CLOISTER = 80.0, 80.5, 78.8
rooms = {}


def guards():
    """The hall of the guards: two bays, whose floor goes up with the rock."""
    group[0] = "guards"

    def at(u, v):
        """Where the plan's places lie on the survey (./gates.py)."""
        return uv_of(gate(u, v))

    room = rooms["guards"] = Room([at(*q) for q in ((36.6, -3.6), (36.8, -8.2), (42.6, -10.3), (46.6, -12.6), (50.0, -5.4), (47.6, -3.6), (42.6, -3.6))],
                                  SILL, 68.3)
    room.window(at(48.6, -8.6), 0.7, 2.6, 63.0, "pointed")
    room.window(at(40.0, -9.4), 0.7, 1.9, 65.2, "pointed")
    room.niche(at(44.6, -11.4), 2.1, 1.9, 60.1, 0.4, 0.6, "opening")
    # In from the gatehouse's stairs, and out to the great stairs.
    room.hole(at(46.6, -3.6), 2.0, 3.0, SILL, 0.9)
    way_out = room.hole(at(36.7, -6.2), 1.9, 2.9, 63.06, 0.9)
    room.built(floors=False)
    slab("paved", [at(*q) for q in ((45.6, -3.6), (45.6, -12.1), (46.6, -12.6), (50.0, -5.4), (47.6, -3.6))], SILL)
    for u, z in ((45.6, SILL), (41.9, 61.4)):
        for k, high in enumerate(np.linspace(z, z + (2.4 if u > 44 else 1.66), 14 if u > 44 else 10)[:-1]):
            rise = (2.4 / 13) if u > 44 else 1.66 / 9
            a = u - k * (0.27 if u > 44 else 0.31)
            b = a - (0.27 if u > 44 else 0.31)
            south = np.interp(a, [36.8, 42.6, 46.6], [-8.3, -10.4, -12.7])
            put("paved", [(*gate(a, -3.6), high), (*gate(a, south), high), (*gate(a, south), high + rise), (*gate(a, -3.6), high + rise)],
                [(0, 1, 2, 3)])
            end = b if k < (12 if u > 44 else 8) else (41.9 if u > 44 else 36.6)
            put("paved", [(*gate(a, -3.6), high + rise), (*gate(a, south), high + rise), (*gate(end, south), high + rise),
                          (*gate(end, -3.6), high + rise)], [(0, 3, 2, 1)])
    rows = [[at(*q) for q in line] for line in (((36.7, -8.1), (42.6, -10.2), (46.6, -12.4)), ((36.7, -3.7), (42.6, -3.7), (49.0, -4.4)))]
    halls(rows, 65.0, 3.2, deep=0.24)
    for q, out in (((42.6, -10.1), (0.2, 1)), ((42.6, -3.8), (0, -1))):
        respond(at(*q), out, 61.4, 65.0, 0.2)
    lampstand(at(38.0, -7.6), 63.06)
    lampstand(at(47.2, -4.4), SILL)
    return way_out


# Between the church's foot and the abbots' lodgings, the great stairs go up in the open: places and heights.
DEGREES = [(37.3, -6.3, 63.06), (33.6, -6.95, 64.7), (30.0, -9.75, 65.2), (29.4, -11.1, 65.35), (26.3, -13.2, 65.8), (24.15, -15.4, 66.3), (22.2, -17.3, 67.0),
           (20.0, -18.0, 67.2), (13.5, -20.1, 69.7), (8.2, -22.7, 69.9), (4.0, -24.0, 70.5), (0.0, -24.0, 70.9), (-4.0, -24.0, 71.6),
           (-9.0, -23.7, 74.1), (-14.5, -22.7, 75.9), (-19.5, -21.7, 78.0), (-24.3, -20.8, 80.1)]
NORTHERN = [(37.1, -4.9), (31.5, -6.6), (28.0, -7.7), (26.5, -9.8), (24.0, -12.2), (22.6, -14.0), (18.5, -14.6), (8.5, -16.2), (6.0, -20.0),
            (4.0, -21.4), (-7.0, -21.6), (-9.0, -20.9), (-15.0, -20.2), (-18.4, -19.6)]
SOUTHERN = [(37.1, -8.0), (32.5, -10.4), (28.5, -13.5), (24.5, -18.0), (22.0, -19.8), (17.0, -21.8), (10.0, -24.4), (4.0, -26.0),
            (-2.0, -26.6), (-7.0, -26.4), (-15.0, -25.4), (-22.0, -23.9), (-29.4, -22.4)]


def degrees():
    """The great stairs within, open to the sky between two high walls, under two passages that lead across."""
    from street import clear, drawn, ways
    group[0] = "degrees"
    p = drawn([(*church(u, v), z) for u, v, z in DEGREES], 0.5, 2)
    sides = np.array([(church(*a), church(*b)) for line in (NORTHERN, SOUTHERN) for a, b in zip(line, line[1:])])
    d = ways(p)
    left = np.stack([-d[:, 1], d[:, 0]], 1)
    a, b = clear(p, left, sides, 3.2), clear(p, -left, sides, 3.2)
    from gates import stairs
    k = 0
    grade = np.abs(np.gradient(p[:, 2], 0.5))
    steep = np.convolve(np.pad(grade, 2, "edge"), np.ones(5) / 5, "valid") > 0.16
    while k < len(p) - 1:
        end = k + 1
        while end < len(p) - 1 and steep[end] == steep[k]:
            end += 1
        share = np.linspace(0, 1, end - k + 1)
        wide = lambda t, k=k, end=end, share=share: (float(np.interp(t, share, a[k:end + 1])) + 0.05,
                                                    float(np.interp(t, share, b[k:end + 1])) + 0.05)
        if steep[k]:
            stairs("paved", p[k:end + 1], wide, 0.165)
        else:
            rows = [(*(p[j, :2] + s), p[j, 2]) for j in range(k, end + 1) for s in (left[j] * (a[j] + 0.05), -left[j] * (b[j] + 0.05))]
            put("paved", rows, [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(end - k)])
        k = end
    luck = np.random.default_rng(5)
    for line, over, turn in ((NORTHERN, 8.5, 1), (SOUTHERN, 7.5, -1)):
        for q, r in zip(line, line[1:]):
            face = Face(church(*(q if turn > 0 else r)), church(*(r if turn > 0 else q)))
            foot = [float(p[np.hypot(*(p[:, :2] - at).T).argmin(), 2]) - 0.3 for at in (face.a, face.b)]
            top = max(foot) + over
            holes = []
            if turn < 0 and face.long > 3.6:
                many = int(face.long / 3.4)
                for j in range(many):
                    s, sill = face.long * (j + 0.5) / many, max(foot) + 4.6
                    ring = ringed(s, sill, 0.9, 1.7, 0.45, 3)
                    framed(face, "abbey", ring, 0.05, 0.16)
                    face.rim("abbey", ring, 0, -0.35)
                    face.sheet("opening", ring, d=-0.35)
                    holes.append(ring)
                    if j == 0 and luck.random() < 0.75:
                        door = ringed(s, max(foot) + 0.42, 1.1, 2.2, 0.45, 3)
                        framed(face, "abbey", door, 0.05, 0.2)
                        face.rim("abbey", door, 0, -0.3)
                        face.sheet("wood", door, d=-0.3)
                        holes.append(door)
            face.sheet("abbey", [(0, foot[0]), (face.long, foot[1]), (face.long, top), (0, top)], holes)
            if turn > 0 and face.long > 5:
                for s in np.arange(1.2, face.long - 0.5, 4.2):
                    block("abbey", face.at(s, 0, 0.3)[:2], face.way, 1.0, 0.7, min(foot), top - 1.2)
    # The two bridges from the lodgings to the church.
    for u in (3.8, -1.2):
        q, r = church(u, -26.4), church(u, -20.4)
        way = unit(r - q)
        for side in (-1, 1):
            at = [q + right_of(way) * side * 1.1, r + right_of(way) * side * 1.1]
            face = Face(*(at if side > 0 else at[::-1]))
            holes = [ringed(face.long * t, 80.4, 0.7, 1.7, 0.35, 3) for t in (0.3, 0.7)]
            arch = ringed(face.long / 2, 75.0, 4.6, 3.6, 1.6, 6)
            for ring in holes:
                face.sheet("opening", ring, d=-0.2)
                face.rim("abbey", ring, 0, -0.2)
            face.sheet("abbey", [(0, 78.0), *[(s, max(z, 78.0)) for s, z in arch[:1:-1] if z > 78.01], (face.long, 78.0), (face.long, 83.6), (0, 83.6)],
                       holes)
        ends = [q + right_of(way) * 1.15, r + right_of(way) * 1.15, r - right_of(way) * 1.15, q - right_of(way) * 1.15]
        put("lead", [(*e, 83.6) for e in ends], [(0, 1, 2, 3)])
        put("abbey", [(*e, 78.3) for e in ends], [(3, 2, 1, 0)])
    # The terrace at their head, whose wall one looks over to the south.
    slab("paved", [(-18.2, -19.3), (-18.0, -10.9), (-29.4, -11.4), (-29.4, -22.5), (-24.2, -23.6), (-24.2, -19.3)], 80.1)
    # What holds it beside the last of the stairs, with a parapet.
    a, b = church(-18.2, -19.4), church(-24.2, -19.4)
    walled(Face(a, b), "abbey", 77, 80.1)
    block("abbey", (a + b) / 2, unit(b - a), 6.0, 0.3, 80.0, 81.0)
    a, b = church(-18.2, -10.8), church(-18.4, -19.8)
    walled(Face(b, a), "abbey", 78, 86.5)
    # Through the wall of the house at its end one comes out to the west.
    front, _ = screened((-29.4, -23.0), (-29.4, -10.6), 1.2, 80.1, 86.4, [ringed(11.0, 80.1, 1.7, 2.9, 0.85, 5)])
    framed(front, "abbey", ringed(11.0, 80.1, 1.7, 2.9, 0.85, 5), 0.06, 0.26)
    slab("paved", [(-29.3, -11.4), (-29.3, -12.8), (-30.8, -12.8), (-30.8, -11.0)], 80.1)
    lantern(Face(front.a, front.b), 9.0, 83.0)
    passage([(-30.6, -12.1, 80.1), (-34.4, -12.2, 80.1), (-35.6, -11.2, 80.1), (-35.9, -9.5, CHURCH)], 1.7, 2.9, 0.85)
    q, r = church(-22.0, -23.9), church(-29.4, -22.4)
    block("abbey", (q + r) / 2, unit(r - q), np.hypot(*(r - q)), 0.45, 79.6, 81.15)


# ---- The church.
WEST, AXIS = -28.5, -0.5
PIERS = [-23.5, -17.9, -12.2]
BAYS = [-28.5, *PIERS, -6.6]
NORTH_AISLE, SOUTH_AISLE = (5.05, 7.9), (-6.05, -9.6)
SPRING, VAULT = 97.2, 3.9


def arcade(side):
    """One long side of the nave: its arches, the gallery over them, and its high windows."""
    near, far = (3.55, 5.05) if side > 0 else (-4.55, -6.05)
    ends = ((WEST, near), (-7.05, near)) if side > 0 else ((-7.05, near), (WEST, near))
    face = Face(church(*ends[0]), church(*ends[1]))

    def s_of(u):
        return u - WEST if side > 0 else -7.05 - u

    arches, upper = [], []
    for a, b in zip(BAYS, BAYS[1:]):
        left, right = a + (0.55 if a == WEST else 0.86), min(b - 0.86, -7.35)
        middle, wide = (left + right) / 2, right - left
        arches.append(ringed(s_of(middle), CHURCH, wide, 8.2, wide / 2, 8))
        centre = (a + min(b, -7.05)) / 2
        for t in (-1.13, 1.13):
            ring = ringed(s_of(centre + t), 89.25, 1.75, 2.85, 0.87, 5)
            upper.append(ring)
            face.rim("abbey", ring, 0, -0.32)
            s = s_of(centre + t)
            small = [ringed(s + x, 89.35, 0.62, 1.9, 0.31, 3) for x in (-0.41, 0.41)]
            face.sheet("abbey", ring, small, -0.32)
            for one in small:
                face.rim("abbey", one, -0.32, -0.7)
                face.sheet("opening", one, d=-0.7)
            for x in (-0.76, 0, 0.76):
                turned("shaft", face.at(s + x, 0, -0.2)[:2], [(0.13, 89.25), (0.085, 89.4), (0.085, 90.75), (0.15, 90.95), (0.15, 91.05)], 6)
        ring = ringed(s_of(centre), 93.0, 2.3, 4.0, 1.15, 5)
        pane = ringed(s_of(centre), 93.6, 1.45, 3.2, 0.72, 5)
        face.rim("abbey", ring, 0, -1.0, pane)
        glazed(face, pane, -1.0)
        upper.append(ring)
    walled(face, "abbey", CHURCH, SPRING + 0.1, [*(arches if side > 0 else arches[::-1]), *upper])
    for ring in arches:
        # A second arch within the first one.
        framed(face, "abbey", [q for q in ring], 0.05, 0.3)
        n = len(ring)
        put("abbey", [face.at(s, z) for s, z in ring] + [face.at(s, z, -1.5) for s, z in ring],
            [((k + 1) % n, k, n + k, n + (k + 1) % n) for k in range(1, n)])
    other = Face(face.b - face.out * 1.5, face.a - face.out * 1.5)
    walled(other, "abbey", CHURCH, 88.6, [[(face.long - s, z) for s, z in (r[1], r[0], *r[:1:-1])] for r in (arches[::-1] if side > 0 else arches)])
    for z in (88.72, 92.5):
        face.bar("abbey", 0, face.long, z, z + 0.2, 0, 0.16)
    for u in PIERS:
        respond((u, near + 0.02 * side), (0, -side), CHURCH, 95.0, 0.27)
        for t in (-1, 1):
            respond((u + t * 0.8, near + side * 0.75), (t, 0), CHURCH, 85.5, 0.24)
        respond((u, far - 0.02 * side), (0, side), CHURCH, 85.3, 0.24)


def aisle(side):
    near, far = NORTH_AISLE if side > 0 else SOUTH_AISLE
    # (Its inside is on the right of where it goes: southwards for the north one.)
    face = Face(church(-6.6, far), church(WEST, far)) if side < 0 else Face(church(WEST, far), church(-6.6, far))
    holes = []
    for a, b in zip(BAYS, BAYS[1:]):
        middle = (a + b) / 2
        s = middle - WEST if side > 0 else -6.6 - middle
        if side > 0 and b == -6.6:
            continue
        ring = ringed(s, 82.9, 1.75, 3.1, 0.87, 5)
        pane = ringed(s, 83.5, 1.0, 2.3, 0.5, 5)
        face.rim("abbey", ring, 0, -1.1, pane)
        glazed(face, pane, -1.1)
        holes.append(ring)
    if side > 0:
        holes.append(ringed(-10.2 - WEST, CHURCH, 1.7, 2.9, 0.85, 4))
    else:
        s = -6.6 + 25.7
        ring = ringed(s, CHURCH, 1.5, 2.6, 0.75, 4)
        framed(face, "abbey", ring, 0.05, 0.2)
        face.rim("abbey", ring, 0, -0.4)
        face.sheet("wood", ring, d=-0.4)
        holes.append(ring)
    walled(face, "abbey", CHURCH, 88.6, sorted(holes, key=lambda r: r[0][0]))
    line = [(u, near) for u in BAYS], [(u, far) for u in BAYS]
    rows = line if side > 0 else line[::-1]
    for k in range(len(BAYS) - 1):
        vaulted([rows[0][k], rows[0][k + 1], rows[1][k + 1], rows[1][k]], 85.3, 2.75, "groin", rough=0.03)
    for k in range(1, len(BAYS)):
        arched((BAYS[k], near), (BAYS[k], far), 85.3, 1.75 if side < 0 else 1.45, 0.55, 0.3, "plain")
        if k < len(BAYS) - 1:
            respond((BAYS[k], far - 0.02 * side), (0, -side), CHURCH, 85.3, 0.24)


def nave():
    group[0] = "nave"
    lot[0] = 0.5
    slab("paved", [(WEST, SOUTH_AISLE[1]), (-6.0, SOUTH_AISLE[1]), (-6.0, NORTH_AISLE[1]), (WEST, NORTH_AISLE[1])], CHURCH)
    for side in (1, -1):
        arcade(side)
        aisle(side)
    west = Face(church(WEST, SOUTH_AISLE[1]), church(WEST, NORTH_AISLE[1]))
    s = -SOUTH_AISLE[1]
    door = ringed(s + 0.0, CHURCH, 2.1, 3.3, 1.05, 5)
    ring = ringed(s - 0.5, 90.2, 2.6, 6.0, 1.3, 6)
    pane = ringed(s - 0.5, 90.8, 1.8, 5.0, 0.9, 6)
    west.rim("abbey", ring, 0, -1.2, pane)
    glazed(west, pane, -1.2)
    walled(west, "abbey", CHURCH, 101.3, [door, ring])
    framed(west, "abbey", door, 0.05, 0.3)
    passage([(-30.72, 0.0, CHURCH), (WEST, 0.0, CHURCH)], 2.1, 3.3)
    barrel(((WEST, 3.56), (-7.0, 3.56)), ((WEST, -4.56), (-7.0, -4.56)), SPRING, VAULT, "boards", 14, 6)
    for u in PIERS:
        arched((u, 3.6), (u, -4.6), SPRING - 0.02, VAULT - 0.04, 0.26, 0.2, "roll", 8, "boards")
        lampstand((u, 4.9), CHURCH)
        lampstand((u, -5.9), CHURCH)
    transepts()


CROSSING = [(-6.0, -5.3), (4.8, -5.3), (4.8, 4.3), (-6.0, 4.3)]


def transepts():
    """The four great piers, the arches between them, and an arm to each side."""
    for at in CROSSING:
        pillar(at, CHURCH, 94.8, 1.05, foot=0.5)
        for out in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            respond((at[0] + out[0] * 1.03, at[1] + out[1] * 1.03), out, CHURCH, 94.8, 0.3)
    for a, b in zip(CROSSING, [*CROSSING[1:], CROSSING[0]]):
        a, b = np.array(a), np.array(b)
        d = (b - a) / np.hypot(*(b - a))
        n = np.array([-d[1], d[0]])
        long = np.hypot(*(b - a))
        for off, turn in ((0.95, -1), (-0.95, 1)):
            q, r = a + n * off, b + n * off
            face = Face(church(*(r if turn < 0 else q)), church(*(q if turn < 0 else r)))
            ring = ringed(long / 2, 94.78, long - 2.1, (long - 2.1) / 2, (long - 2.1) / 2, 10)
            walled(face, "abbey", 94.78, 103.6, [ring])
        front = Face(church(*(a + n * 0.95)), church(*(b + n * 0.95)))
        ring = ringed(long / 2, 94.78, long - 2.1, (long - 2.1) / 2, (long - 2.1) / 2, 10)
        m = len(ring)
        put("abbey", [front.at(s, z) for s, z in ring] + [front.at(s, z, 1.9) for s, z in ring],
            [((k + 1) % m, k, m + k, m + (k + 1) % m) for k in range(1, m)])
    inner = [(-5.05, -4.35), (3.85, -4.35), (3.85, 3.35), (-5.05, 3.35)]
    vaulted(inner, 98.2, 4.6, sides=(4.4, 4.2), wide=0.34, deep=0.34, boss=0.5, steps=8)
    slab("paved", [(-6.0, -20), (5.2, -20), (5.2, 18.4), (-6.0, 18.4)], CHURCH)
    for side in (1, -1):
        v0, v1 = (5.3, 18.0) if side > 0 else (-6.3, -19.3)
        u0, u1 = (-5.5, 3.3) if side > 0 else (-5.2, 4.5)
        arm = Room([(u0, v0), (u1, v0), (u1, v1), (u0, v1)], CHURCH, 94.6)
        for u in (u0 + 2.3, u1 - 2.3):
            arm.window((u, v1), 1.5, 5.6, 85.6, "round", 1.3, 1.4)
        for u, v in ((u0, v1 - side * 3.6), (u1, v1 - side * 3.6)):
            arm.window((u, v), 1.2, 3.0, 89.6, "round", 1.2, 1.4)
        if side > 0:
            # (Its east wall stands a little beside the pier.)
            block("abbey", church(3.6, 5.15), EAST, 0.8, 0.5, CHURCH, 94.8)
        # What fills the corners between its walls and those of the aisles beside it.
        for from_, to, near, deep in ((u1 + 0.03, 5.7, 8.35 if side > 0 else 9.35, 0.9), (-6.7, u0 - 0.03, 7.86 if side > 0 else 9.6, 0.9)):
            block("abbey", church((from_ + to) / 2, side * (near + deep / 2)), EAST, to - from_, deep, CHURCH, 94.8)
        # The arch to the aisle, and on the other side the one to the walk round the choir.
        aisle_ = NORTH_AISLE if side > 0 else SOUTH_AISLE
        middle, wide = sum(aisle_) / 2, abs(aisle_[1] - aisle_[0]) - 0.35
        arm.hole((u0, middle), wide, 7.0, CHURCH, wide / 2, 5)
        arm.hole((u1, 7.0 if side > 0 else -7.8), 2.5, 7.6, CHURCH, 1.6, 5)
        # A chapel in the thickness of its east wall.
        arm.niche((u1, v1 - side * 4.6), 3.4, 5.4, CHURCH, 1.7, 1.9)
        k = arm.side(((u0 + u1) / 2, v0))[0]
        arm.built(floors=False, without=(k,))
        barrel(((u0, v0), (u0, v1)), ((u1, v0), (u1, v1)), 94.5, 4.4, "abbey", 12, 4, (False, True))
        lampstand((u0 + 0.8, v1 - side * 1.0), CHURCH)
        block("abbey", church(u1 + 0.9, v1 - side * 4.6), (0.2496, -0.9684), 1.8, 0.8, CHURCH, CHURCH + 1.0)


# The choir's piers and those round its walk, from the north side round to the south, as the plan has them.
RING = [(9.8, 4.7), (13.3, 4.7), (16.0, 4.7), (18.4, 3.4), (19.8, 1.4), (19.8, -1.5), (18.4, -3.9), (16.0, -5.3), (13.3, -5.3), (9.8, -5.3)]
WALK = [(9.8, 8.7), (13.3, 8.7), (16.6, 8.7), (21.0, 6.7), (23.5, 2.7), (23.7, -2.3), (21.3, -6.8), (17.2, -9.3), (13.3, -9.5), (9.8, -9.5)]
# How deep the chapel between each two of them is.
DEEP = [3.5, 3.5, 4.2, 4.0, 8.3, 4.0, 4.2, 3.9, 3.9]
END = (15.2, -0.3)


def bay_wall(a, b, middle, low, holes, thick, top):
    """The wall over an arch of the choir, that looks to its middle."""
    a, b, c = (np.array(q, float) for q in (a, b, middle))
    if np.cross(b - a, c - a) > 0:
        a, b = b, a
    face = Face(church(*a), church(*b))
    walled(face, "abbey", low, top, holes(face))
    return face


def choir():
    """Slender and late: arches without capitals, a gallery with light behind it, and windows as high as the wall."""
    group[0] = "choir"
    slab("paved", [(5.6, -13.8), (33, -13.8), (33, 12.6), (5.6, 12.6)], CHOIR)
    for k in range(3):
        u = 5.0 + k * 0.32
        block("paved", church(u + 2, -0.5), (0.9684, 0.2496), 4.0, 28, CHURCH + k * 0.5 / 3 - 0.01, CHURCH + (k + 1) * 0.5 / 3)
    for at in RING:
        turned("shaft", church(*at), [(0.78, CHOIR), (0.78, CHOIR + 0.35), (0.62, CHOIR + 0.6), (0.52, CHOIR + 0.9), (0.52, 86.4)], 12)
        way = np.array(at) - np.array((min(at[0], END[0]), END[1]))
        way = way / np.hypot(*way)
        q = np.array(at) - way * 0.42
        turned("shaft", church(*q), [(0.2, CHOIR), (0.2, CHOIR + 0.5), (0.13, CHOIR + 0.7), (0.13, 98.7)], 8)
    for at in WALK:
        turned("shaft", church(*at), [(0.8, CHOIR), (0.8, CHOIR + 0.35), (0.66, CHOIR + 0.6), (0.6, CHOIR + 0.9), (0.6, 86.4)], 12)
    line = [(5.0, 4.4), *RING, (5.0, -5.2)]
    inner = []
    for at in line:
        way = np.array(at) - np.array((min(at[0], END[0]), END[1]))
        inner.append(np.array(at) - way / np.hypot(*way) * 0.42)
    for k, (a, b) in enumerate(zip(inner, inner[1:])):
        long = float(np.hypot(*(b - a)))
        room = long - (1.0 if k not in (0, len(inner) - 2) else 1.4)

        def holes(face):
            s = face.long / 2
            found = [ringed(s, 86.0, room, 3.4, 3.4, 6)]
            if room > 0.9:
                many = 2 if room > 2.4 else 1
                for j in range(many):
                    x = s + (j - (many - 1) / 2) * room / many
                    ring = ringed(x, 90.6, room / many - 0.22, 4.0, min(0.9, room / many * 0.6), 4)
                    face.rim("abbey", ring, 0, -0.45)
                    glazed(face, ring, -0.45)
                    for t in (1 / 3, 2 / 3):
                        w = room / many - 0.22
                        face.bar("abbey", x - w / 2 + w * t - 0.05, x - w / 2 + w * t + 0.05, 90.6, 94.0, -0.4, 0.14)
                    found.append(ring)
                ring = ringed(s, 95.7, room - 0.1, 6.6, min(2.4, room * 0.8), 6)
                face.rim("abbey", ring, 0, -0.5)
                glazed(face, ring, -0.5)
                for t in np.arange(1, max(2, round(room / 0.75))) / max(2, round(room / 0.75)):
                    x = s - room / 2 + room * t
                    face.bar("abbey", x - 0.055, x + 0.055, 95.7, 100.6 + 1.2 * (1 - abs(2 * t - 1)), -0.42, 0.16)
                face.bar("abbey", s - room / 2, s + room / 2, 99.4, 99.55, -0.42, 0.14)
                found.append(ring)
            return found

        face = bay_wall(a, b, (min((a[0] + b[0]) / 2, END[0]), END[1]), 86.0, holes, 0.5, 104.4)
        for z in (89.9, 95.0):
            face.bar("abbey", 0, face.long, z, z + 0.16, 0, 0.12)
        back = Face(face.b - face.out * 0.84, face.a - face.out * 0.84)
        walled(back, "abbey", 86.0, 89.8, [ringed(back.long / 2, 86.0, min(room, back.long - 0.3), 3.4, 3.4, 6)])
        ring = ringed(face.long / 2, 86.0, room, 3.4, 3.4, 6)
        m = len(ring)
        put("abbey", [face.at(s, z) for s, z in ring] + [face.at(s, z, -0.84) for s, z in ring],
            [((i + 1) % m, i, m + i, m + (i + 1) % m) for i in range(1, m)])
    high = [(5.4, 9.8), (9.8, 13.3), (13.3, 15.9)]
    for u0, u1 in high:
        vaulted([(u0, -4.95), (u1, -4.95), (u1, 4.3), (u0, 4.3)], 98.6, 5.5, wide=0.26, deep=0.3, boss=0.34)
    for u in (9.8, 13.3, 15.9):
        arched((u, -4.95), (u, 4.3), 98.6, 5.4, 0.3, 0.34)
    fan((15.9, -0.3), [tuple(q) for q in inner[3:9]], 98.6, 5.5)
    # The walk round it, and its chapels.
    first = [(5.6, 4.7), *RING, (5.6, -5.3)], [(5.6, 8.7), *WALK, (5.6, -9.5)]
    for k in range(len(first[0]) - 1):
        a, b, c, d = first[0][k], first[0][k + 1], first[1][k + 1], first[1][k]
        vaulted([a, b, c, d] if np.cross(np.subtract(b, a), np.subtract(d, a)) > 0 else [b, a, d, c], 86.2, 3.2, wide=0.2, deep=0.22, boss=0.22)
        if k:
            arched(a, d, 86.2, 2.9, 0.26, 0.26)
    for (u0, v0), (u1, v1), (w0, w1) in (((5.4, 8.7), (9.8, 8.7), (1, 0)), ((9.8, -9.5), (5.4, -9.5), (0, 1))):
        face = Face(church(u0, v0), church(u1, v1))
        ring = ringed(face.long / 2, 83.2, 1.7, 5.0, 1.3, 5)
        glazed(face, ring, -0.6)
        face.rim("abbey", ring, 0, -0.6)
        walled(face, "abbey", CHOIR, 89.6, [ring])
    for k, (a, b) in enumerate(zip(WALK, WALK[1:])):
        chapel(np.array(a, float), np.array(b, float), DEEP[k])
    block("abbey", church(16.4, -0.3), (0.2496, -0.9684), 2.6, 1.0, CHOIR, CHOIR + 1.0)
    block("abbey", church(16.4, -0.3), (0.2496, -0.9684), 3.4, 1.8, CHOIR, CHOIR + 0.16)
    for at in ((12, 3.6), (12, -4.2), (22, 5.4), (22.6, -4.4), (13, 11.6), (13, -12.6), (30.5, -0.2)):
        lampstand(at, CHOIR)


def chapel(a, b, deep):
    out = np.array([-(b - a)[1], (b - a)[0]]) / np.hypot(*(b - a))
    if out @ (a + b - 2 * np.array(END)) < 0:
        out = -out
    narrow = (b - a) * (0.16 if deep > 6 else 0.04)
    c, d = b + out * deep - narrow, a + out * deep + narrow
    ring = [a, b, c, d]
    clockwise = np.cross(b - a, c - a) > 0
    places = ring if clockwise else ring[::-1]
    room = Room(places, CHOIR, 89.6)
    wide = min(2.6, np.hypot(*(d - c)) * 0.62)
    if deep > 6:
        for t in (0.35, 0.72):
            for q, r in ((a, d), (b, c)):
                room.window(q + (r - q) * t, 1.5, 4.8, 82.6, "pointed", 0.5, 1.15)
    face, s = room.window((c + d) / 2, wide, 4.8, 82.6, "pointed", 0.5, 1.12)
    for t in ((1 / 3, 2 / 3) if wide > 1.7 else (0.5,)):
        x = s - wide / 2 + wide * t
        face.bar("abbey", x - 0.055, x + 0.055, 82.6, 87.2, -0.42, 0.14)
    room.built(floors=False, without=(room.side((a + b) / 2)[0],))
    if deep > 6:
        m0, m1 = (a + d) / 2, (b + c) / 2
        for quad in ((a, b, m1, m0), (m0, m1, c, d)):
            vaulted([tuple(q) for q in (quad if clockwise else quad[::-1])], 86.2, 3.1, wide=0.2, deep=0.22, boss=0.2)
    else:
        vaulted([tuple(q) for q in places], 86.2, 3.1, wide=0.2, deep=0.22, boss=0.2)
    arched(tuple(a), tuple(b), 86.2, 3.0, 0.42, 0.3)


# ---- The cloister.
WALLS = [(-21.9, 20.6), (5.7, 19.6), (7.6, 37.4), (-17.7, 41.6)]
OUTSIDE = [(-18.9, 23.2), (2.6, 21.6), (4.7, 35.3), (-15.3, 39.1)]
WITHIN = [(-17.8, 24.1), (1.9, 22.6), (3.8, 34.6), (-14.6, 38.1)]


def cloister():
    group[0] = "cloister"
    z = CLOISTER
    room = rooms["cloister"] = Room(WALLS, z, z + 4.2)
    for a, b, many, skip in (((-21.9, 20.6), (5.7, 19.6), 11, (0, 4, 5)), ((5.7, 19.6), (7.6, 37.4), 7, (3, 4)),
                             ((7.6, 37.4), (-17.7, 41.6), 11, ()), ((-17.7, 41.6), (-21.9, 20.6), 8, (2, 3, 4))):
        a, b = np.array(a), np.array(b)
        for k in range(many):
            if k not in skip:
                # Arches laid on the walls, over a bench.
                room.niche(a + (b - a) * (k + 0.5) / many, 1.5, 2.2, z + 0.55, 0.95, 0.22)
    # In the west it was never closed: three tall openings show the sea.
    a, b = np.array(WALLS[3]), np.array(WALLS[0])
    for k in (2, 3, 4):
        face, s = room.hole(a + (b - a) * (k + 0.5) / 8, 1.5, 2.9, z + 0.4, 1.0, 5)
        ring = room.holes[room.faces.index(face)][-1]
        face.rim("abbey", ring, 0, -1.1)
        for y in (0.9, 1.3):
            face.bar("steel", s - 0.78, s + 0.78, z + y, z + y + 0.03, -0.6, 0.03)
    rooms["cloister-door"] = room.hole((7.0, 30.8), 1.6, 2.8, z, 0.8)
    room.hole((-10.0, 20.2), 1.7, 2.9, z, 0.85)
    room.built()
    n = 4
    for k in range(n):
        j = (k + 1) % n
        a, b, c, d = (np.array(q, float) for q in (WALLS[k], WALLS[j], OUTSIDE[j], OUTSIDE[k]))
        barrel((tuple(a), tuple(b)), (tuple(d), tuple(c)), z + 3.45, 1.35, "boards", 10, 6)
        colonnade(np.array(OUTSIDE[k], float), np.array(OUTSIDE[j], float))
        colonnade(np.array(WITHIN[j], float), np.array(WITHIN[k], float))
        # What both rows stand on, and what they bear.
        p, q, r, s = (np.array(x, float) for x in (OUTSIDE[k], OUTSIDE[j], WITHIN[j], WITHIN[k]))
        for low, high in ((z, z + 0.42), (z + 3.4, z + 4.15)):
            for e, f in ((q, p), (s, r)):
                e2, f2 = (x + 0.16 * outward(e, f) for x in (e, f))
                face = Face(church(*e2), church(*f2))
                walled(face, "abbey", low, high)
            lid = [church(*x) for x in (p, q, r, s)]
            put("abbey", [(*x, high) for x in lid], [(0, 1, 2, 3)])
            if low > z:
                put("abbey", [(*x, low) for x in lid], [(3, 2, 1, 0)])
        lampstand(a + (b - a) * 0.3 + (d - a) * 0.12, z)
        lampstand(a + (b - a) * 0.75 + (d - a) * 0.12, z)
    slab("garden", WITHIN, z + 0.12)
    for t in (0.2, 0.35, 0.5, 0.65, 0.8):
        a, b = (np.array(WITHIN[i]) + (np.array(WITHIN[j]) - np.array(WITHIN[i])) * t for i, j in ((0, 1), (3, 2)))
        p, q = church(*(a + (b - a) * 0.14)), church(*(a + (b - a) * 0.86))
        block("garden", (p + q) / 2, unit(q - p), np.hypot(*(q - p)), 0.5, z + 0.1, z + 0.55)
    # Their roofs, that go up from the garden to the walls.
    for k in range(n):
        j = (k + 1) % n
        a, b, c, d = (church(*q) for q in (WITHIN[k], WITHIN[j], WALLS[j], WALLS[k]))
        middle = (church(*WITHIN[0]) + church(*WITHIN[2])) / 2
        a, b = (x + unit(middle - x) * 0.45 for x in (a, b))
        put("shingle", [(*a, z + 3.95), (*b, z + 3.95), (*c, z + 7.6), (*d, z + 7.6)], [(3, 2, 1, 0)])
        put("abbey", [(*a, z + 3.9), (*b, z + 3.9), (*(b * 0.93 + c * 0.07), z + 4.1), (*(a * 0.93 + d * 0.07), z + 4.1)], [(0, 1, 2, 3)])


def outward(a, b):
    """To the right of the way from a to b, in the church's frame."""
    d = (b - a) / np.hypot(*(b - a))
    return np.array([d[1], -d[0]])


def colonnade(a, b):
    """Slender columns a metre apart, and pointed arches from one to the next: those of the two rows stand by turns."""
    z = CLOISTER
    long = float(np.hypot(*(b - a)))
    many = round(long / 1.04)
    face = Face(church(*a), church(*b))
    holes = []
    for k in range(many):
        ring = ringed(long * (k + 0.5) / many, z + 2.25, long / many - 0.2, 0.86, 0.86, 4)
        holes.append(ring)
    for d in (0.13, -0.13):
        rings = [list(r) for r in holes]
        own = face if d > 0 else Face(face.b, face.a)
        if d < 0:
            rings = [[(long - s, y) for s, y in (r[1], r[0], *r[:1:-1])] for r in rings][::-1]
        outline, others = notched(z + 2.25, z + 3.42, long, rings)
        own.sheet("abbey", outline, others, 0.13)
    m = len(holes[0])
    for r in holes:
        put("abbey", [face.at(s, y, 0.13) for s, y in r] + [face.at(s, y, -0.13) for s, y in r],
            [((i + 1) % m, i, m + i, m + (i + 1) % m) for i in range(1, m)])
    for k in range(many + 1):
        p = face.at(long * k / many, 0)[:2]
        turned("shaft", p, [(0.15, z + 0.42), (0.14, z + 0.52), (0.066, z + 0.6), (0.066, z + 1.86), (0.09, z + 1.88), (0.075, z + 1.93),
                            (0.15, z + 2.14), (0.17, z + 2.17), (0.17, z + 2.25), (0.0, z + 2.25)], 8)


# ---- The refectory.
TABLE = [(10.3, 25.0), (42.0, 19.8), (44.0, 29.6), (11.6, 35.1)]


def refectory():
    """One room without a pillar: on entering one sees light, and no window that it comes from."""
    group[0] = "refectory"
    z = CLOISTER
    room = rooms["refectory"] = Room(TABLE, z, 85.1)
    a, b, c, d = (np.array(q, float) for q in TABLE)
    for k in range(28):
        t = (k + 0.7) / 28.4
        room.window(d + (c - d) * t, 0.5, 4.2, 80.3, "low", 1.35, 1.72, 0.25)
        if 5 < k and k not in (15, 16, 17):
            room.window(a + (b - a) * t, 0.5, 4.2, 80.3, "low", 1.35, 1.72, 0.25)
    # The reader's place, in the thickness of the wall.
    room.niche(a + (b - a) * (16.7 / 28.4), 2.7, 3.2, z + 1.5, 0.6, 1.2)
    middle = (b + c) / 2
    for t in (-0.18, 0.18):
        room.window(middle + (c - b) * t, 1.5, 3.9, 80.6, "pointed", 1.0, 1.35)
    room.hole((11.0, 30.8), 1.6, 2.8, z, 0.8)
    rooms["refectory-out"] = (14.6, 24.3)
    passage([(7.0, 30.8, z), (11.0, 30.8, z)], 1.6, 2.8, 0.8)
    # (The gallery's floor ends a little before its door.)
    slab("paved", [(6.2, 30.0), (7.05, 30.0), (7.05, 31.6), (6.2, 31.6)], z - 0.01)
    barrel((tuple(d), tuple(c)), (tuple(a), tuple(b)), 85.0, 4.6, "boards", 16, 8, (True, True))
    for at in ((13, 27), (22, 25.6), (31, 24), (40.5, 22.6), (14, 33.2), (23, 31.8), (32, 30.4), (41.6, 28.6)):
        lampstand(at, z)
    return room


def link():
    """From the north aisle down to the cloister."""
    group[0] = "cloister"
    passage([(-10.2, 7.9, CHURCH), (-10.2, 14.2, CHURCH), (-10.0, 16.4, CLOISTER), (-10.0, 20.4, CLOISTER)], 1.7, 2.9, 0.85)
