"""The abbey's middle and low floors from within, as Corroyer drew them (figs. 15, 16, 34 to 37, 58, 59): the guests' hall,
the crypt of the great pillars, Saint Martin, the ossuary with its wheel, Saint Stephen, the passage from south to north, the
promenade, the knights' hall, the cellar and the almonry. Places are metres in the church's frame, heights the survey's."""
import math

import numpy as np

from frame import EAST, NORTH, church
from fronts import Face, ringed
from rooms import (Room, arched, barrel, column, fan, flight, glazed, halls, lampstand, passage, pillar, respond, slab, vaulted, walled)
from shapes import block, group, lot, put, turned, unit
from upper import CLOISTER, RING, WALK, rooms

GUESTS, KNIGHTS, LOW, PROMENADE, CRYPT = 69.6, 70.55, 62.1, 74.7, 72.45


def between(a, b, t):
    return tuple(np.array(a, float) + (np.array(b, float) - np.array(a, float)) * t)


def guests():
    """The guests' hall: two naves, whose vaults six thin columns bear."""
    group[0] = "guests"
    lot[0] = 0.5
    z, spring = GUESTS, 74.6
    room = rooms["guests"] = Room([(9.2, 24.4), (42.9, 19.0), (44.2, 28.7), (10.2, 34.3)], z, 78.3)
    north = [(10.2, 34.2), (15.0, 33.5), (19.8, 32.7), (24.6, 31.9), (29.4, 31.1), (34.2, 30.3), (39.0, 29.5), (44.1, 28.6)]
    middle = [(9.7, 29.9), (14.3, 29.2), (19.0, 28.3), (23.7, 27.5), (28.7, 26.7), (33.5, 25.9), (38.5, 25.1), (43.5, 24.2)]
    south = [(9.3, 24.4), (13.6, 23.7), (18.2, 23.0), (23.0, 22.2), (28.0, 21.4), (32.7, 20.7), (37.6, 19.9), (42.9, 19.1)]
    halls([south, middle, north], spring, 3.45, deep=0.24, wide=0.2)
    for at in middle[1:-1]:
        column(at, z, spring, 0.24, 12, 8)
    for line, out in ((north, (-0.16, -0.99)), (south, (0.16, 0.99))):
        for at in line[1:-1]:
            respond(at, out, z, spring, 0.2)
    for k in range(7):
        at = between(north[k], north[k + 1], 0.5)
        if k in (2, 3):
            # The two great hearths.
            room.niche(at, 3.4, 2.7, z, 0.5, 1.7, "rubble")
        else:
            for t in (-0.75, 0.75):
                room.window((at[0] + t, at[1] - 0.16 * t), 0.75, 3.0, z + 1.9, "pointed", 1.5, 1.35)
    for k in (3, 4, 6):
        room.window(between(south[k], south[k + 1], 0.5), 0.7, 2.1, z + 3.6, "pointed", 1.2, 1.4)
    for v in (0.28, 0.72):
        room.window(between((42.9, 19.0), (44.2, 28.7), v), 1.0, 3.6, z + 2.4, "pointed", 1.2, 1.4)
    for at in ((12, 25), (22, 23.4), (32, 21.8), (41.5, 20.4), (11.4, 33), (27, 30.8), (37, 29.2), (42.6, 27.6)):
        lampstand(at, z)
    # Down from the refectory by the stairs in the wall.
    passage([(14.6, 24.3, CLOISTER), (14.4, 21.6, CLOISTER), (22.4, 20.3, 75.0), (24.0, 19.7, 75.0), (24.5, 18.4, 75.0), (23.7, 17.2, 75.0), (22.2, 16.9, 75.0),
             (13.0, 18.4, 70.9),
             (11.3, 19.8, 70.9), (11.4, 21.2, 70.9), (11.6, 24.0, z)], 1.5, 2.5, 0.75, rooms["refectory"], room)


def magdalene():
    """A chapel for the guests, and from it up to the crypt."""
    group[0] = "guests"
    z = GUESTS
    room = Room([(27.4, 14.4), (35.2, 13.0), (36.2, 18.0), (28.2, 19.4)], z, 74.4)
    halls([[(27.5, 14.4), (31.4, 13.7), (35.2, 13.0)], [(28.2, 19.4), (32.2, 18.7), (36.2, 18.0)]], z + 2.3, 2.3, deep=0.2, wide=0.18)
    room.window((35.7, 15.5), 0.7, 2.0, z + 1.5, "pointed", 1.0, 1.5)
    room.window((31.4, 13.6), 0.7, 2.0, z + 1.5, "pointed", 1.0, 1.5)
    passage([(31.2, 20.9, z), (31.0, 18.8, z)], 1.5, 2.5, 0.75, rooms["guests"], room)
    rooms["magdalene"] = room
    lampstand((28.7, 18.5), z)
    lampstand((35.2, 14.0), z)


def out_to(poly, middle, at):
    """Where one who goes from the middle through there comes to the polygon's edge."""
    way = np.array(at) - middle
    found = []
    for a, b in zip(poly, [*poly[1:], poly[0]]):
        a, along = np.array(a) - middle, np.subtract(b, a)
        cross = way[0] * along[1] - way[1] * along[0]
        if abs(cross) < 1e-9:
            continue
        t, s = (a[0] * along[1] - a[1] * along[0]) / cross, (a[0] * way[1] - a[1] * way[0]) / cross
        if t > 0 and -1e-6 <= s <= 1 + 1e-6:
            found.append(t)
    return tuple(middle + way * max(min(found), 1.05))


def crypt():
    """The crypt of the great pillars: ten of them, each five metres round, bear the choir."""
    group[0] = "crypt"
    lot[0] = 0.5
    z, spring = CRYPT, 76.0
    places = [(8.6, -9.9), (13.3, -9.9), (17.4, -13.4), (21.6, -10.6), (26.6, -8.6), (27.2, -3.4), (32.2, -2.8), (33.0, -0.2), (32.2, 2.6),
              (27.0, 3.4), (26.2, 9.2), (21.2, 10.4), (17.2, 9.0), (8.6, 9.0)]
    room = rooms["crypt"] = Room(places, z, 78.9)
    for at in RING:
        turned("abbey", church(*at), [(0.98, z), (0.98, z + 0.16), (0.86, z + 0.28), (0.82, z + 0.4), (0.82, spring + 1.4)], 20)
    for at in ((12.2, 1.5), (12.2, -2.1)):
        turned("abbey", church(*at), [(0.62, z), (0.62, z + 0.2), (0.5, z + 0.36), (0.5, spring + 1.4)], 16)
    for at in WALK:
        turned("abbey", church(*at), [(0.74, z), (0.74, z + 0.2), (0.64, z + 0.4), (0.64, spring + 1.2)], 14)
    first, second = [(5.9, 4.7), *RING, (5.9, -5.3)], [(5.9, 8.7), *WALK, (5.9, -9.5)]
    for k in range(1, len(first) - 2):
        vaulted([second[k + 1], second[k], first[k], first[k + 1]], spring, 2.7, wide=0.24, deep=0.2, boss=0.2)
        if k > 1:
            arched(first[k], second[k], spring, 2.5, 0.4, 0.26)
    for a, b in zip(RING, RING[1:]):
        arched(a, b, spring, 2.5, 0.5, 0.3)
    # Within them, about two more that are thinner.
    slim = [(12.2, 1.5), (12.2, -2.1)]
    for quad in ([(9.8, -5.3), (12.2, -5.3), slim[1], (8.7, -2.1)], [(8.7, -2.1), slim[1], slim[0], (8.7, 1.5)], [(8.7, 1.5), slim[0], (12.2, 4.7), (9.8, 4.7)],
                 [slim[1], (12.2, -5.3), (16, -5.3), (16.2, -2.1)][::-1], [slim[1], (16.2, -2.1), (16.2, 1.5), slim[0]],
                 [slim[0], (16.2, 1.5), (16, 4.7), (12.2, 4.7)]):
        vaulted(quad if np.cross(np.subtract(quad[1], quad[0]), np.subtract(quad[3], quad[0])) > 0 else quad[::-1], spring, 2.6,
                wide=0.22, deep=0.2, boss=0.18)
    fan((16.2, -0.3), [(16.0, 4.7), (18.4, 3.4), (19.8, 1.4), (19.8, -1.5), (18.4, -3.9), (16.0, -5.3)], spring, 2.65, 0.22, 0.2)
    # Over the chapels, and what is left between all of these.
    middle = np.array((14.0, -0.3))
    edge = [out_to(places, middle, at) for at in WALK]
    for k in range(2, len(WALK) - 2):
        vaulted([edge[k + 1], edge[k], WALK[k], WALK[k + 1]], spring, 2.5, "groin", steps=5)
    slab("vault", places, 78.85)
    for at in ((29.8, 3.0), (29.8, -3.1), (32.8, 0.8), (23.0, -10.0), (20.0, -11.7), (22.6, 10.1), (27.0, -6.0), (26.7, 6.4)):
        room.window(at, 1.2, 3.0, z + 1.9, "pointed", 0.9, 1.35)
    for at in ((10, 8), (22.4, 8.8), (26, 0.8), (22.6, -8.6), (10, -8.8), (14, -0.3)):
        lampstand(at, z)
    z0 = GUESTS
    passage([(27.7, 16.6, z0), (21.0, 16.2, z0), (15.6, 14.6, 71.6), (15.0, 13.2, 72.0), (15.0, 9.0, z)], 1.6, 2.6, 0.8, rooms["magdalene"], room)


def martin():
    """Saint Martin, under the south arm of the church: one round vault as wide as the room, a thousand years old."""
    group[0] = "martin"
    z = KNIGHTS
    room = rooms["martin"] = Room([(-4.2, -19.0), (4.3, -19.0), (4.3, -10.4), (-4.2, -10.4)], z, 74.2)
    barrel(((-4.2, -10.4), (4.3, -10.4)), ((-4.2, -19.0), (4.3, -19.0)), 74.15, 4.3, "vault", 16, 5, (True, True))
    arched((0.0, -10.45), (0.0, -18.95), 74.15, 4.25, 0.9, 0.35, "plain", 10)
    for at, out in (((0.0, -10.5), (0, -1)), ((0.0, -18.9), (0, 1))):
        block("abbey", church(*at), EAST, 0.9, 0.7, z, 74.15)
    for u in (-2.2, 2.2):
        room.window((u, -19.0), 0.9, 2.1, z + 1.6, "round", 1.9, 1.7)
    # Its apse: half a round, under half a dome.
    room.hole((4.3, -15.0), 4.4, 5.8, z, 2.2, 6)
    middle = church(4.3, -15.0)
    n, r = 10, 2.2
    rows = []
    for k in range(n + 1):
        a = -math.pi / 2 + math.pi * k / n
        d = EAST * math.cos(a) + NORTH * math.sin(a)
        rows.append([(*(middle + d * r * c), zz) for c, zz in ((1, z), (1, z + 1.8), (1, z + 3.6), (0.86, z + 4.72), (0.5, z + 5.5), (0.01, z + 5.8))])
    put("abbey", [q for row in rows for q in row], [(k * 6 + j, k * 6 + j + 1, k * 6 + 7 + j, k * 6 + 6 + j) for k in range(n) for j in range(5)])
    put("paved", [(*middle, z), *(row[0] for row in rows)], [(0, k + 1, k + 2) for k in range(n)])
    block("abbey", church(5.3, -15.0), NORTH, 1.6, 0.8, z, z + 1.0)
    for at in ((-3.6, -11.2), (3.6, -11.2), (-3.6, -18.4)):
        lampstand(at, z)
    passage([(8.9, -7.6, CRYPT), (6.4, -7.7, CRYPT), (5.8, -9.4, 71.8), (5.5, -11.6, z), (4.0, -11.7, z)], 1.5, 2.9, 0.75, rooms["crypt"], room)


def ossuary():
    """Three low vaults side by side, once the monks' bones' and then a prison's store: in the south stands the wheel, in
    which men walked to draw a sledge up the rock."""
    group[0] = "ossuary"
    lot[0] = 0.5
    z = KNIGHTS
    room = rooms["ossuary"] = Room([(-31.4, -12.4), (-32.4, -24.6), (-18.8, -23.2), (-17.4, -12.8)], z, 77.6)
    lines = [((-31.4, -12.4), (-32.4, -24.6)), ((-27.0, -12.5), (-28.0, -24.2)), ((-22.6, -12.6), (-23.8, -23.7)), ((-17.4, -12.8), (-18.8, -23.2))]
    for (a, b), (c, d) in zip(lines, lines[1:]):
        barrel((a, b), (c, d), 74.6, 2.6, "vault", 12, 5, (True, True))
    for a, b in lines[1:-1]:
        # Between them, walls on low arches.
        face = Face(church(*a), church(*b))
        holes = [ringed(face.long * t, z, 2.6, 3.3, 0.9, 5) for t in (0.17, 0.5, 0.83)]
        for d, own in ((0.45, face), (0.45, Face(face.b, face.a))):
            rings = holes if own is face else [[(face.long - s, y) for s, y in (r[1], r[0], *r[:1:-1])] for r in holes]
            walled(own, "abbey", z, 74.7, rings, d)
        for r in holes:
            m = len(r)
            put("abbey", [face.at(s, y, 0.45) for s, y in r] + [face.at(s, y, -0.45) for s, y in r],
                [((i + 1) % m, i, m + i, m + (i + 1) % m) for i in range(1, m)])
    for k, u in enumerate((-29.9, -25.8, -21.2)):
        room.window((u, -24.0), 1.3 if k == 1 else 0.8, 2.3, z + 1.0, "round", 1.2, 1.4)
    wheel((-25.4, -21.3), z)
    for at in ((-30.6, -13.2), (-18.4, -14.0), (-31.4, -23.4), (-19.8, -22.2)):
        lampstand(at, z)
    # From Saint Martin, past the foot of the south arm.
    passage([(-4.2, -13.0, z), (-9.0, -13.4, z), (-14.0, -14.6, z), (-17.7, -15.0, z)], 1.5, 2.5, 0.75, rooms["martin"], room)


def wheel(at, z):
    """The great wheel, five metres and a half high, of oak: two rims with their spokes, treads between them, a drum with
    its rope."""
    p = church(*at)
    axle, across = EAST, NORTH
    r, half = 2.62, 0.72
    c = z + 2.95
    many = 32
    for side in (-1, 1):
        for q, thick, deep in ((r, 0.09, 0.28), (r * 0.62, 0.07, 0.16)):
            rows = []
            for k in range(many):
                a = 2 * math.pi * k / many
                for rr, w in ((q, -thick), (q, thick), (q - deep, thick), (q - deep, -thick)):
                    rows.append((*(p + axle * (side * half + w) + across * math.cos(a) * rr), c + math.sin(a) * rr))
            put("wood", rows, [(4 * k + j, 4 * k + (j + 1) % 4, 4 * ((k + 1) % many) + (j + 1) % 4, 4 * ((k + 1) % many) + j)
                               for k in range(many) for j in range(4)])
        for k in range(8):
            a = 2 * math.pi * (k + 0.5) / 8
            beam(p + axle * side * half, across, c, (0.12 * math.cos(a), 0.12 * math.sin(a)), (r * 0.97 * math.cos(a), r * 0.97 * math.sin(a)), axle, 0.12)
        for x in (-1, 1):
            # What bears the axle.
            beam(p + axle * side * (half + 0.42), across, z, (x * 1.5, 0.0), (0.0, 3.1), axle, 0.2)
        beam(p + axle * side * (half + 0.42), across, z, (-1.9, 0.1), (1.9, 0.1), axle, 0.2)
    for k in range(many):
        a = 2 * math.pi * k / many
        q = r - 0.12
        q0 = p + across * math.cos(a) * q
        t = np.array([-math.sin(a), math.cos(a)]) * 0.2
        put("wood", [(*(q0 + axle * x * half + across * t[0] * s), c + math.sin(a) * q + t[1] * s) for x, s in ((-1, -1), (1, -1), (1, 1), (-1, 1))],
            [(0, 1, 2, 3)])
    for (u0, u1, rr, kind) in ((-half - 0.8, half + 2.4, 0.13, "wood"), (half + 0.75, half + 2.1, 0.27, "rope")):
        rows = [(*(p + axle * u + across * math.cos(a) * rr), c + math.sin(a) * rr) for u in (u0, u1) for a in np.arange(10) * math.pi / 5]
        put("timber" if kind == "rope" else "wood", rows, [(k, (k + 1) % 10, 10 + (k + 1) % 10, 10 + k) for k in range(10)])
    beam(p + axle * (half + 2.45), across, z, (0.0, 0.0), (0.0, 3.1), axle, 0.22)


def beam(p, across, z, a, b, axle, thick):
    """A squared timber in the plane across the axle, from one place (across, up) to another."""
    a, b = np.array(a), np.array(b)
    d = (b - a) / np.hypot(*(b - a))
    n = np.array([-d[1], d[0]]) * thick / 2
    corners = [(*(p + across * q[0] + axle * w * thick / 2), z + q[1]) for w in (-1, 1) for q in (a - n, b - n, b + n, a + n)]
    put("wood", corners, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])


def stephen():
    """Saint Stephen, the chapel of the dead."""
    group[0] = "stephen"
    z = KNIGHTS
    room = rooms["stephen"] = Room([(-44.0, -17.2), (-32.6, -17.2), (-32.6, -11.9), (-44.0, -11.9)], z, 76.8)
    us = [-44.0, -41.15, -38.3, -35.45, -32.6]
    halls([[(u, -17.2) for u in us], [(u, -11.9) for u in us]], z + 3.0, 3.1, deep=0.24, wide=0.2)
    for u in us[1:-1]:
        respond((u, -17.18), (0, 1), z, z + 3.0, 0.16)
        respond((u, -11.92), (0, -1), z, z + 3.0, 0.16)
    for k in range(4):
        room.window((us[k] + 1.42, -17.2), 0.75, 2.4, z + 1.7, "pointed", 1.2, 1.5)
    lampstand((-43.4, -12.5), z)
    lampstand((-33.2, -16.6), z)
    passage([(-31.6, -15.0, z), (-32.7, -15.0, z)], 1.6, 2.5, 0.8, rooms["ossuary"], room)


def through():
    """From the south to the north under the terrace: a long vault that goes up by a few steps at a time."""
    group[0] = "through"
    room = rooms["promenade"]
    passage([(-43.9, -14.4, KNIGHTS), (-47.4, -14.2, KNIGHTS), (-49.6, -12.2, 71.2), (-50.0, -8.0, 71.6), (-50.0, -1.6, 71.8), (-50.0, 1.4, 72.9),
             (-50.0, 6.6, 73.1), (-50.0, 10.0, PROMENADE), (-49.8, 12.6, PROMENADE), (-47.6, 14.0 + 1.6, PROMENADE)], 2.3, 3.2, 1.15, rooms["stephen"], room,
            "rubble")


def promenade():
    """The monks' old walk: seven low bays in two naves, whose vaults are among the first with ribs."""
    group[0] = "promenade"
    z = PROMENADE
    room = rooms["promenade"] = Room([(-47.6, 11.4), (-21.2, 11.9), (-21.2, 18.0), (-47.6, 17.9)], z, 79.0)
    us = [-47.6, -45.0, -40.4, -35.7, -31.0, -25.8, -21.2]
    rows = [[(u, 11.4 + (u + 47.6) * 0.019) for u in us], [(u, 14.65) for u in us], [(u, 17.95) for u in us]]
    halls(rows, z + 2.35, 1.85, deep=0.22, wide=0.26, across=0.42, along=0.42, rough=0.03)
    for u in us[1:-1]:
        column((u, 14.65), z, z + 2.35, 0.23, 12, 4)
        respond((u, 11.45 + (u + 47.6) * 0.019), (0, 1), z, z + 2.35, 0.16)
        respond((u, 17.93), (0, -1), z, z + 2.35, 0.16)
    for u in (-43.0, -38.2, -33.4, -28.0):
        room.window((u, 17.95), 0.7, 1.5, z + 1.2, "round", 1.3, 1.5)
    for at in ((-46.8, 12.2), (-38, 12.2), (-28, 12.5), (-22, 17.2)):
        lampstand(at, z)


# The columns of the knights' hall and the pillars of the cellar under it.
KNIGHTLY = [[(-18.2, 27.0), (-16.6, 26.5), (-12.2, 25.7), (-8.6, 25.0), (-4.6, 24.3), (-0.9, 23.6), (3.0, 23.0), (6.3, 22.4)],
            [(-19.0, 32.7), (-15.1, 32.0), (-11.3, 31.3), (-7.7, 30.6), (-3.8, 29.9), (0.0, 29.2), (3.9, 28.6), (7.2, 28.0)],
            [(-17.8, 38.2), (-14.1, 37.5), (-10.4, 36.8), (-6.7, 36.1), (-2.9, 35.4), (0.9, 34.8), (4.7, 34.1), (7.9, 33.5)],
            [(-17.2, 41.8), (-13.5, 41.1), (-9.7, 40.4), (-6.1, 39.8), (-2.3, 39.1), (1.5, 38.4), (5.3, 37.7), (8.3, 37.2)]]


def knights():
    """The knights' hall: the monks wrote here, by two great fires, under the cloister that its columns bear."""
    group[0] = "knights"
    lot[0] = 0.5
    z, spring = KNIGHTS, KNIGHTS + 4.2
    south = [(-17.6, 22.6), (-16.4, 22.4), (-13.0, 21.9), (-9.3, 21.4), (-5.4, 20.8), (-1.6, 20.3), (2.2, 19.8), (5.6, 19.3)]
    room = rooms["knights"] = Room([south[1], south[-1], KNIGHTLY[0][-1], KNIGHTLY[1][-1], KNIGHTLY[2][-1], (8.4, 37.2), (-17.2, 41.8), (-19.0, 32.7),
                                    (-18.2, 27.0), (-16.5, 26.6)], z, z + 7.5)
    rows = [south, *KNIGHTLY]
    halls(rows, spring, 3.1, skip={(0, 0)}, deep=0.27, wide=0.24, steps=6)
    for row in KNIGHTLY[:3]:
        for at in row[2 if row is KNIGHTLY[0] else 1:-1]:
            column(at, z, spring, 0.36, 14, 8, 0.6, 0.72)
    for line, out in ((KNIGHTLY[3], (-0.18, -0.98)), (south, (0.14, 0.99))):
        for at in line[2 if line is south else 1:-1]:
            respond(at, out, z, spring, 0.24)
    for line in KNIGHTLY[:3]:
        respond(line[-1], (-0.98, 0.18), z, spring, 0.24)
    for line in KNIGHTLY[1:3]:
        respond(line[0], (0.98, -0.18), z, spring, 0.24)
    for k in range(7):
        at = between(KNIGHTLY[3][k], KNIGHTLY[3][k + 1], 0.5)
        if k in (1, 5):
            room.niche(at, 2.5, 2.4, z, 0.4, 0.9, "rubble")
        elif k != 6:
            for t in (-0.62, 0.62):
                room.window((at[0] + t, at[1] - 0.18 * t), 0.62, 2.6, z + 2.0, "pointed", 1.4, 1.35)
    for t in (0.35, 0.7):
        room.window(between((-17.2, 41.8), (-19.0, 32.7), t), 0.9, 3.0, z + 2.6, "pointed", 1.2, 1.5)
    for at in ((-14.6, 23.4), (-6, 21.8), (2, 20.8), (5.6, 24), (6.6, 32), (-17.8, 34), (-15.4, 40), (-4, 38.4), (3.4, 37)):
        lampstand(at, z)
    # From the promenade, down by the stairs in the corner.
    passage([(-21.3, 16.4, PROMENADE), (-18.4, 16.4, PROMENADE), (-17.0, 17.2, PROMENADE), (-15.9, 18.8, 74.2), (-15.4, 21.0, 73.0), (-15.4, 22.3, 73.0)],
            1.6, 2.5, 0.8, rooms["promenade"], room)
    block("paved", church(-15.4, 22.6), EAST, 1.7, 1.2, z - 0.1, 73.0)
    flight([(-15.4, 23.1, 73.0), (-15.2, 27.8, z)], 0.85, foot=2.6)


def low(name, rows, pillars, spring, rise):
    """One of the two halls on the ground, as simple as they are strong."""
    group[0] = name
    lot[0] = 0.5
    z = LOW
    room = rooms[name] = Room([rows[0][0], rows[0][-1], rows[-1][-1], rows[-1][0]], z, spring + rise + 0.1)
    halls(rows, spring, rise, "groin", across=0.7, along=0.7, deep=0.24, rough=0.03)
    for row in rows[1:-1]:
        for at in row[1:-1]:
            pillars(at)
    for row, turn in ((rows[0], 0.6), (rows[-1], -0.6)):
        for at in row[1:-1]:
            pillar((at[0], at[1]), z, spring, 0.42)
    return room


def cellar():
    rows = [[(-18.2, 29.8), (-14.8, 29.0), (-11.0, 28.3), (-7.2, 27.6), (-3.6, 27.0), (0.0, 26.3), (3.4, 25.8), (6.7, 25.4)],
            [(-18.0, 32.9), (-15.3, 32.3), (-11.5, 31.6), (-7.5, 30.9), (-3.8, 30.3), (-0.2, 29.6), (3.7, 28.9), (7.0, 28.3)],
            [(-17.4, 38.2), (-14.4, 37.7), (-10.6, 37.0), (-6.6, 36.3), (-2.8, 35.6), (0.8, 34.9), (4.6, 34.2), (7.8, 33.6)],
            [(-17.0, 40.0), (-14.0, 39.6), (-10.2, 39.0), (-6.3, 38.4), (-2.5, 37.8), (1.1, 37.2), (4.8, 36.5), (8.0, 35.9)]]
    room = low("cellar", rows, lambda at: pillar(at, LOW, 66.7, 0.5), 66.7, 2.9)
    for k in (1, 3, 5):
        room.window(between(rows[-1][k], rows[-1][k + 1], 0.5), 0.6, 1.5, LOW + 3.6, "round", 1.6, 1.8)
    for at in ((-16.6, 31), (-9, 29), (0, 27.4), (6, 27), (6.6, 34.6), (-4.4, 37.4), (-15.6, 39)):
        lampstand(at, LOW)
    # Out into the open by its west door.
    passage([(-20.9, 35.6, LOW), (-17.7, 35.0, LOW)], 1.9, 2.8, 0.95, None, room)


def almonry():
    rows = [[(9.0, 24.9), (13.4, 24.2), (18.0, 23.4), (22.8, 22.6), (27.6, 21.9), (32.5, 21.1), (37.4, 20.3), (42.0, 19.6)],
            [(9.6, 30.0), (14.2, 29.3), (18.8, 28.5), (23.5, 27.6), (28.4, 26.7), (33.3, 25.9), (38.3, 25.0), (43.0, 24.2)],
            [(10.2, 34.3), (15.0, 33.6), (19.7, 32.8), (24.5, 32.0), (29.3, 31.2), (34.2, 30.3), (39.0, 29.6), (43.8, 28.8)]]
    room = low("almonry", rows, lambda at: column(at, LOW, 65.8, 0.42, 12, 0, 0.5, 0.5), 65.8, 3.3)
    for k in (1, 2, 4, 5, 6):
        room.window(between(rows[-1][k], rows[-1][k + 1], 0.5), 0.7, 1.9, LOW + 3.1, "round", 1.6, 1.8)
    for at in ((11, 26), (20.6, 24.2), (30, 22.8), (40.8, 20.9), (42.4, 27.6), (27, 30.8), (13, 33)):
        lampstand(at, LOW)
    passage([(6.9, 31.0, LOW), (9.8, 31.4, LOW)], 1.6, 2.6, 0.8, rooms["cellar"], room)
    # Down from the knights' hall round a newel, in the wall between the two.
    group[0] = "newel"
    c, r = (9.9, 36.4), 0.95
    begin, end = math.radians(-100), math.radians(900)
    around = [(c[0] + r * math.cos(a), c[1] + r * math.sin(a), z)
              for a, z in zip(np.linspace(begin, end, 61), np.linspace(KNIGHTS, LOW, 61))]
    rooms["newel"] = [(7.9, 35.2, KNIGHTS), (9.2, 35.4, KNIGHTS), *around, (8.95, 34.6, LOW), (9.3, 33.3, LOW), (10.3, 33.0, LOW)]
    passage(rooms["newel"], 1.08, 2.6, 0.4, rooms["knights"], room)
    turned("abbey", church(*c), [(0.42, LOW - 0.5), (0.42, KNIGHTS + 3)], 12)
