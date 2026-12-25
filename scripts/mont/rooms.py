"""What the abbey's rooms are put together from: walls with openings through them, passages from one to another with their
stairs, columns, vaults (./vaults.ts makes them), panes. All is given in the church's frame (./frame.py): metres towards
its choir and towards its north side; and is seen from within."""
import json
import math
import os
import shutil
import subprocess
from pathlib import Path

import numpy as np

from frame import EAST, NORTH, TOWER, church
from fronts import Face, footlight, lamps, ringed
from gates import stairs
from shapes import block, group, head, lot, put, right_of, turned, unit

STEEP = 0.1


def uv_of(place):
    """The other way round: from the island's frame to the church's."""
    d = np.array(place[:2], float) - TOWER
    return float(d @ EAST), float(d @ NORTH)


def corners_of(places):
    p = np.array(places, float)
    q = np.roll(p, -1, 0)
    return [tuple(c) for c in (p if (p[:, 0] * q[:, 1] - q[:, 0] * p[:, 1]).sum() > 0 else p[::-1])]


# The rooms whose walls are not there yet: passages still cut openings through them.
pending = []


class Room:
    """Walls round a floor. Openings are cut through them until it is `built`."""

    def __init__(self, places, floor, top, kind="abbey", ground="paved"):
        self.places = corners_of(places)
        self.floor, self.top, self.kind, self.ground = floor, top, kind, ground
        n = len(self.places)
        # (A wall looks to the right of where it goes: inwards, if one goes round the other way.)
        self.faces = [Face(church(*self.places[(k + 1) % n]), church(*self.places[k])) for k in range(n)]
        self.holes = [[] for _ in range(n)]
        self.own = group[0], lot[0]
        pending.append(self)

    def side(self, at):
        """The wall nearest to a place, and how far along it the place is."""
        p = church(*at[:2])
        best = None
        for k, face in enumerate(self.faces):
            s = min(max(float((p - face.a) @ face.way), 0), face.long)
            off = np.hypot(*(p - face.a - face.way * s))
            if best is None or off < best[0]:
                best = off, k, s
        return best[1], best[2]

    def hole(self, at, wide, high, sill=None, rise=0.0, steps=4):
        """Cuts an opening, and says in which wall and where."""
        k, s = self.side(at)
        face = self.faces[k]
        s = min(max(s, wide / 2 + 0.02), face.long - wide / 2 - 0.02)
        self.holes[k].append(ringed(s, self.floor if sill is None else sill, wide, high, rise, steps))
        return face, s

    def window(self, at, wide, high, sill, shape="round", deep=0.9, splay=1.5, down=0.5, stone=None):
        """An opening that grows narrower towards its pane, which lies `deep` in the wall; its sill slopes."""
        rise = wide * splay * {"round": 0.5, "pointed": 0.8, "low": 0.25, "flat": 0}[shape]
        steps = 4 if wide * splay > 1 else 2
        face, s = self.hole(at, wide * splay, high + down + 0.25 * wide, sill - down, rise, steps)
        ring = self.holes[self.faces.index(face)][-1]
        pane = ringed(s, sill, wide, high, wide * {"round": 0.5, "pointed": 0.8, "low": 0.25, "flat": 0}[shape], steps)
        face.rim(stone or self.kind, ring, 0, -deep, pane)
        glazed(face, pane, -deep)
        return face, s

    def niche(self, at, wide, high, sill=None, rise=0.0, deep=0.5, back=None):
        """A hollow in the wall."""
        face, s = self.hole(at, wide, high, sill, rise)
        ring = self.holes[self.faces.index(face)][-1]
        face.rim(self.kind, ring, 0, -deep)
        face.sheet(back or self.kind, ring, d=-deep)
        return face, s

    def built(self, floors=True, without=()):
        """`without`: the walls, by the number of the corner that each goes out from, which are not there."""
        pending.remove(self)
        before = group[0], lot[0]
        group[0], lot[0] = self.own
        if floors:
            put(self.ground, [(*church(*q), self.floor) for q in self.places], [tuple(range(len(self.places)))])
        for k, (face, holes) in enumerate(zip(self.faces, self.holes)):
            if k not in without:
                walled(face, self.kind, self.floor, self.top, holes)
        group[0], lot[0] = before


def closed():
    """Puts up the walls and floors of all rooms that still wait for them."""
    for room in list(pending):
        room.built()


def glazed(face, ring, d):
    """Old panes: one sees no more than that it is light outside."""
    face.sheet("glass", ring, d=d)


def passage(places, wide, high, rise=None, first=None, last=None, kind="abbey", ground="paved", top="abbey"):
    """A passage under a low vault along places (u, v, height). `first`, `last`: the rooms it opens into, whose walls it
    cuts. Where it is steep it goes up in steps."""
    p = np.array([(*church(u, v), z) for u, v, z in places])
    rise = wide / 2 if rise is None else rise
    n = len(p)
    way = [unit(p[min(k + 1, n - 1), :2] - p[max(k - 1, 0), :2]) for k in range(n)]
    for k in range(1, n - 1):
        a, b = unit(p[k, :2] - p[k - 1, :2]), unit(p[k + 1, :2] - p[k, :2])
        way[k] = unit(a + b) / max(0.6, float(unit(a + b) @ a))
    # Across it, towards its right.
    side = [right_of(d) for d in way]
    for k, room in ((0, first), (n - 1, last)):
        if room is None:
            continue
        face, s = room.hole(places[k], wide, high, places[k][2], rise, 4)
        p[k, :2] = face.at(s, 0)[:2]
        side[k] = face.way * (1 if face.way @ side[k] > 0 else -1)
    ring = ringed(0, 0, wide, high, rise, 4)
    m = len(ring)
    along = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]
    steep = [abs(p[k + 1, 2] - p[k, 2]) > STEEP * (along[k + 1] - along[k]) for k in range(n - 1)]
    # (Where there are steps the walls go down behind them.)
    sinks = [0.22 if any(steep[max(0, k - 1):k + 1]) else 0 for k in range(n)]
    corners = [(*(p[k, :2] + side[k] * x), p[k, 2] + (z if j > 1 else -sinks[k])) for k in range(n) for j, (x, z) in enumerate(ring)]
    put(kind, corners, [(k * m + j, k * m + (j + 1) % m, (k + 1) * m + (j + 1) % m, (k + 1) * m + j)
                        for k in range(n - 1) for j in range(1, m)])
    for k in range(n):
        if sinks[k]:
            a, b = corners[k * m], corners[k * m + 1]
            put(ground, [a, b, (*b[:2], p[k, 2]), (*a[:2], p[k, 2])], [(0, 1, 2, 3)])
    for k in range(n - 1):
        if steep[k]:
            stairs(ground, p[k:k + 2], wide / 2, 0.17)
            # (Under them, so that there is no gap where they turn.)
            put(ground, [corners[k * m], corners[k * m + 1], corners[(k + 1) * m + 1], corners[(k + 1) * m]], [(0, 1, 2, 3)])
        else:
            a, b = (side[j] * wide / 2 for j in (k, k + 1))
            put(ground, [(*(p[k, :2] - a), p[k, 2]), (*(p[k, :2] + a), p[k, 2]), (*(p[k + 1, :2] + b), p[k + 1, 2]),
                         (*(p[k + 1, :2] - b), p[k + 1, 2])], [(0, 1, 2, 3)])
    # Lamps on its wall, over one's head: no day comes far into it.
    many = int(along[-1] // 4)
    for t in (np.arange(many) + 0.5) / max(many, 1) * along[-1]:
        x, y, z = (float(np.interp(t, along, p[:, c])) for c in range(3))
        out = unit([np.interp(t, along, [s[c] for s in side]) for c in (0, 1)])
        # (Its vault begins below them.)
        round_ = math.sqrt(max(0.1, 1 - (max(0, 2.2 - (high - rise)) / rise) ** 2))
        at = np.array([x, y]) + out * (wide / 2 * round_ - 0.06)
        block("lamp", at, out, 0.09, 0.1, z + 2.0, z + 2.17)
        for low, high_, more in ((1.96, 2.0, 0.04), (2.17, 2.2, 0.05)):
            block("steel", at, out, 0.09 + more, 0.1 + more, z + low, z + high_)
        lamps.append((*(at - out * 0.2), z + 2.06, group[0]))
    return p


def flight(places, wide, kind="paved", foot=None):
    """Steps in the open or in a room, along places of the church's frame."""
    stairs(kind, [(*church(u, v), z) for u, v, z in places], wide, 0.17, foot=foot)


# ---- Vaults: asked for here, and made all at once.
asked = []


# Pieces of a moulding: they hang high over those who pass, and there are hundreds.
ROUND = 3


def vaulted(quad, spring, rise, kind="ribbed", sides=None, wide=0.24, deep=0.26, steps=6, rough=0.0, boss=0.2, web="vault"):
    """One bay over four corners (u, v), one after the other round it."""
    q = np.array(quad, float)
    size = [float((np.hypot(*(q[1] - q[0])) + np.hypot(*(q[2] - q[3]))) / 2),
            float((np.hypot(*(q[2] - q[1])) + np.hypot(*(q[3] - q[0]))) / 2)]
    least, span = min(size), math.hypot(*size)
    values = dict(kind=kind, size=size, rise=max(rise, 0.1 * (size[0] if kind == "barrel" else span)), steps=steps,
                  rough=min(rough, 0.03 * least))
    if kind != "barrel":
        values["sides"] = [min(max(s, 0.5 * values["rise"]), 1.5 * values["rise"]) for s in (sides or (rise, rise))]
    if kind == "ribbed":
        values["ribs"] = dict(wide=min(wide, least / 4), deep=min(deep, least / 8), moulding="roll", round=ROUND)
        values["boss"] = min(boss, least / 5)
    asked.append((dict(vault=values, seed=len(asked) + 1), q, size, spring, lot[0], group[0], web))


def arched(a, b, spring, rise, wide=0.4, deep=0.34, moulding="roll", steps=6, web="vault"):
    """An arch from one place to another."""
    a, b = np.array(a, float), np.array(b, float)
    span = float(np.hypot(*(b - a)))
    rise = max(rise, 0.1 * span)
    values = dict(span=span, rise=rise, wide=min(wide, span / 4), deep=min(deep, span / 8), moulding=moulding, round=ROUND, steps=steps)
    d = right_of((b - a) / span) * -1
    quad = np.array([a - d / 2, b - d / 2, b + d / 2, a + d / 2])
    asked.append((dict(arch=values), quad, [span, 1.0], spring, lot[0], group[0], web))


def raised(work):
    """Has the vaults made, and puts them where they belong."""
    if not asked:
        return
    want, made = Path(work) / "vaults-asked.json", Path(work) / "vaults.json"
    want.write_text(json.dumps([one[0] for one in asked]))
    bun = shutil.which("bun") or os.path.expanduser("~/.bun/bin/bun")
    subprocess.run([bun, str(Path(__file__).with_name("vaults.ts")), str(want), str(made)], check=True)
    before = lot[0], group[0]
    for (_, quad, size, spring, own, whose, web), mesh in zip(asked, json.loads(made.read_text())):
        at = np.array(mesh["at"]).reshape(-1, 3)
        uv = np.array(mesh["uv"]).reshape(-1, 2)
        part = np.array(mesh["part"]).ravel()
        index = np.array(mesh["index"]).reshape(-1, 3)
        # (Its z goes down the page: the first side of the bay is at the least z, and three.js has z south.)
        s, t = at[:, 0] / size[0] + 0.5, 0.5 - at[:, 2] / size[1]
        place = (quad[0] * ((1 - s) * (1 - t))[:, None] + quad[1] * (s * (1 - t))[:, None]
                 + quad[2] * (s * t)[:, None] + quad[3] * ((1 - s) * t)[:, None])
        xy = TOWER + place[:, :1] * EAST + place[:, 1:] * NORTH
        turns = np.cross(quad[1] - quad[0], quad[3] - quad[0]) < 0
        group[0] = whose
        for ribs in (False, True):
            own_faces = index[(part[index[:, 0]] > 0) == ribs]
            if not len(own_faces):
                continue
            used, again = np.unique(own_faces, return_inverse=True)
            again = again.reshape(-1, 3)
            lot[0] = 1.0 if ribs else min(own, 0.8)
            put(web, np.c_[xy[used], spring + at[used, 1]], [tuple(f[::-1] if turns else f) for f in again], uv[used])
    lot[0], group[0] = before
    asked.clear()


def halls(rows, spring, rise, kind="ribbed", skip=(), across=0.4, along=0.4, **more):
    """Vaults over a net of places: `rows` of them, each as long as the others; and the arches between its bays."""
    many = len(rows[0])
    for j in range(len(rows) - 1):
        for i in range(many - 1):
            if (j, i) in skip:
                continue
            vaulted([rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]], spring, rise, kind, **more)
    deep = more.get("deep", 0.26) * 1.25
    moulding = "roll" if kind == "ribbed" else "plain"
    for j in range(len(rows)):
        for i in range(many):
            if along and i < many - 1 and not {(j, i), (j - 1, i)} <= {*skip, *((r, i) for r in (-1, len(rows) - 1))}:
                arched(rows[j][i], rows[j][i + 1], spring, rise, along, deep, moulding)
            if across and j < len(rows) - 1 and not {(j, i), (j, i - 1)} <= {*skip, *((j, c) for c in (-1, many - 1))}:
                arched(rows[j][i], rows[j + 1][i], spring, rise, across, deep, moulding)


def downwards(corners, sides):
    """Turns the faces of a vault so that they are seen from below."""
    p = np.array(corners, float)

    def up(side):
        a, b, c = p[side[0]], p[side[1]], p[side[2]]
        d = p[side[3]]
        return np.cross(c - a, d - b)[2] > 0
    return [side[::-1] if up(side) else side for side in sides]


def barrel(left, right, spring, rise, kind="abbey", steps=12, parts=4, ends=(False, False), lower=None):
    """A round vault that stands on two lines, each from one place to another. `ends`: what closes it there; `lower`: how
    far down those walls go."""
    p0, p1, q0, q1 = (church(*at) for at in (*left, *right))
    long = float(np.hypot(*((p1 + q1 - p0 - q0) / 2)))
    wide = float(np.hypot(*(p0 - q0)))
    line = np.array(head(wide, rise, steps // 2))
    lengths = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]
    share = line[:, 0] / wide + 0.5
    corners, uv = [], []
    for k in range(parts + 1):
        p, q = p0 + (p1 - p0) * k / parts, q0 + (q1 - q0) * k / parts
        corners += [(*(p + (q - p) * s), spring + y) for s, y in zip(share, line[:, 1])]
        uv += [(long * k / parts, float(s)) for s in lengths]
    n = len(line)
    put(kind, corners, downwards(corners, [(k * n + j, k * n + n + j, k * n + n + j + 1, k * n + j + 1)
                                           for k in range(parts) for j in range(n - 1)]), uv)
    for own, p, q, turn in ((ends[0], p0, q0, -1), (ends[1], p1, q1, 1)):
        if own:
            ring = [(*(p + (q - p) * s), spring + y) for s, y in zip(share, line[:, 1])]
            put("abbey", ring, [tuple(range(n))[::turn]])


def notched(low, high, long, holes):
    """A wall's outline that goes round the openings that stand on its foot; and those that do not."""
    standing = sorted((ring for ring in holes if min(z for _, z in ring) <= low + 1e-3), key=lambda ring: ring[0][0])
    foot = [(0, low)]
    for ring in standing:
        foot += [ring[0], *ring[:1:-1], ring[1]]
    return [*foot, (long, low), (long, high), (0, high)], [ring for ring in holes if ring not in standing]


def walled(face, kind, low, high, holes=(), d=0.0):
    outline, others = notched(low, high, face.long, list(holes))
    face.sheet(kind, outline, others, d)


def screened(a, b, thick, low, high, holes, kind="abbey", sides=(True, True), glass=None):
    """A wall between two rooms, from a to b (its first side looks to the right of that): both its faces, and what is
    through it."""
    front = Face(church(*a), church(*b))
    back = Face(front.b - front.out * thick, front.a - front.out * thick)
    if sides[0]:
        walled(front, kind, low, high, holes)
    if sides[1]:
        walled(back, kind, low, high, [[(front.long - s, z) for s, z in (ring[1], ring[0], *ring[:1:-1])] for ring in holes])
    for ring in holes:
        n = len(ring)
        put(kind, [front.at(s, z) for s, z in ring] + [front.at(s, z, -thick) for s, z in ring],
            [((k + 1) % n, k, n + k, n + (k + 1) % n) for k in range(1 if ring[0][1] <= low + 1e-3 else 0, n)])
    return front, back


def fan(middle, places, spring, rise, wide=0.24, deep=0.26, steps=6):
    """The vault over an end that goes round: from each two of the places up to the middle. All ribs meet there."""
    c = np.array(middle, float)
    for a, b in zip(places, places[1:]):
        a, b = np.array(a, float), np.array(b, float)
        corners, uv = [], []
        for i in range(steps + 1):
            t = 1 - i / steps
            along = rise * math.sqrt(max(0, 1 - t * t))
            for j in range(steps + 1):
                s = j / steps
                over = math.sin(math.pi * min(s, 1 - s)) ** 0.62
                q = c + ((a + (b - a) * s) - c) * t
                corners.append((*church(*q), spring + along + (rise * 0.98 - along) * over * (0.35 + 0.65 * t)))
                uv.append((s * t * np.hypot(*(b - a)), along + (1 - t) * np.hypot(*(a - c))))
        m = steps + 1
        faces_ = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(steps) for j in range(steps)]
        put("vault", corners, downwards(corners, faces_), uv)
    for a in places:
        ribbed(np.array(a, float), c, spring, rise, wide, deep)


def ribbed(a, c, spring, rise, wide, deep, steps=8):
    """Half a rib, from where it springs to the stone in the middle."""
    p, q = church(*a), church(*c)
    across = right_of(unit(q - p))
    rows = []
    for i in range(steps + 1):
        x = math.sin(i / steps * math.pi / 2)
        z = spring + rise * math.sqrt(max(0, 1 - (1 - x) ** 2))
        at = p + (q - p) * x
        lean = 1 - x
        out = unit(q - p) * deep * lean * 0.9
        for w, d in ((-1, 0.0), (-1, 0.45), (-0.4, 1.0), (0.4, 1.0), (1, 0.45), (1, 0.0)):
            rows.append((*(at + across * w * wide / 2 + out * d), z - deep * d * (1 - lean * 0.7)))
    put("shaft", rows, [(i * 6 + j, i * 6 + j + 1, i * 6 + 7 + j, i * 6 + 6 + j) for i in range(steps) for j in range(5)])


# ---- Columns
def column(at, floor, spring, r, sides=12, crockets=0, foot=0.34, bell=None, square=False):
    """Round, on a base, with its capital under `spring`."""
    p = church(*at)
    bell = bell or min(0.62, r * 1.9)
    wide = r * 1.55 + 0.06
    c = spring - bell
    turned("shaft", p, [(wide, floor), (wide, floor + foot * 0.6), (wide * 0.93, floor + foot * 0.68), (r * 1.32, floor + foot * 0.72),
                        (r * 1.36, floor + foot * 0.86), (r, floor + foot), (r, (floor + c) / 2), (r, c - 0.06), (r * 1.14, c - 0.03), (r, c)], sides)
    turned("shaft", p, [(r, c), (r * 1.08, c + bell * 0.4), (r * 1.42, c + bell * 0.74), (r * 1.62, c + bell * 0.78),
                        (r * 1.78, c + bell * 0.88), (r * 1.78, spring), (0.01, spring)], sides)
    for k in range(crockets):
        a = 2 * math.pi * k / crockets + (0.2 if crockets > 4 else math.pi / 4)
        out = np.array([math.cos(a), math.sin(a)])
        knob(p, out, r, c, bell)


def knob(p, out, r, c, bell):
    """A leaf that stands off the bell and rolls up under the slab."""
    across = right_of(out)
    line = [(r * 1.02, 0.12, 0.3), (r * 1.2, 0.42, 0.26), (r * 1.52, 0.66, 0.2), (r * 1.78, 0.66, 0.2), (r * 1.7, 0.5, 0.15)]
    corners = [(*(p + out * a + across * s * w * r), c + z * bell) for a, z, w in line for s in (-1, 1)]
    put("shaft", corners, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(len(line) - 1)])


def pillar(at, floor, spring, half, turn=0.0, foot=0.4, cap=0.32, kind="abbey"):
    """Square, with a plain slab on it."""
    p = church(*at)
    a = math.atan2(EAST[1], EAST[0]) + turn + math.pi / 4
    w = half * math.sqrt(2)
    turned(kind, p, [(w * 1.16, floor), (w * 1.16, floor + foot * 0.7), (w, floor + foot), (w, spring - cap),
                     (w * 1.14, spring - cap * 0.6), (w * 1.14, spring), (0.01, spring)], 4, a)


def respond(at, out, floor, spring, r, sides=8, cap=0.42):
    """Half a column that stands against a wall which looks towards `out` (in the church's frame)."""
    p = church(*at)
    d = EAST * out[0] + NORTH * out[1]
    a0 = math.atan2(d[1], d[0]) - math.pi / 2
    c = spring - cap
    rows = [(r * 1.4, floor), (r * 1.4, floor + 0.24), (r, floor + 0.34), (r, c), (r * 1.15, c + 0.03), (r * 1.05, c + 0.08),
            (r * 1.6, c + cap * 0.75), (r * 1.7, c + cap * 0.8), (r * 1.7, spring), (0.01, spring)]
    corners = [(*(p + np.array([math.cos(a0 + math.pi * k / sides), math.sin(a0 + math.pi * k / sides)]) * q), z)
               for q, z in rows for k in range(sides + 1)]
    m = sides + 1
    put("shaft", corners, [(i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k)
                           for i in range(len(rows) - 1) for k in range(sides)])


def lampstand(at, floor):
    footlight(church(*at), floor)


def slab(kind, places, z):
    put(kind, [(*church(*q), z) for q in corners_of(places)], [tuple(range(len(places)))])
