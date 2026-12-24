"""The tools the household's things are built with. Run inside Blender (see make.ts).

Everything here is in millimetres, +z up, the front to -y, the foot at z = 0. A thing is a few objects, each with
its own origin; what stands there over and over is one mesh in many objects, and stays one in the file.

A surface is a function of two numbers. Its corners are few, but the normals at them are those of the function
itself, so that it shades as the round thing it is; `fit` puts the corners where it bends.
"""
import json
import math
from pathlib import Path

import bpy
from mathutils import Matrix, Quaternion, Vector
from mathutils.geometry import delaunay_2d_cdt

import stuff

TAU = math.tau
MM = 0.001


def V(x=0.0, y=0.0, z=0.0):
    return Vector((float(x), float(y), float(z)))


def mix(a, b, t):
    return a + (b - a) * t


def ease(t, lo=0.0, hi=1.0):
    """0 up to lo, 1 from hi on, smooth between."""
    t = min(1.0, max(0.0, (t - lo) / (hi - lo)))
    return t * t * (3 - 2 * t)


def steps(n, lo=0.0, hi=1.0):
    return [mix(lo, hi, i / n) for i in range(n + 1)]


# ---- Lines -------------------------------------------------------------------------------------------------

def line(points, closed=False, dense=24):
    """A smooth line through the points, by its length: t from 0 to 1. Points may have any number of coordinates."""
    pts = [Vector([float(c) for c in p]) for p in points]
    n = len(pts)
    spans = n if closed else n - 1

    def at(i):
        if closed:
            return pts[i % n]
        if i < 0:
            return pts[0] * 2 - pts[1]
        if i >= n:
            return pts[-1] * 2 - pts[-2]
        return pts[i]

    rows = []
    for i in range(spans):
        p0, p1, p2, p3 = at(i - 1), at(i), at(i + 1), at(i + 2)
        d1, d2, d3 = (max((b - a).length, 1e-6) ** 0.5 for a, b in ((p0, p1), (p1, p2), (p2, p3)))
        m1 = ((p1 - p0) / d1 - (p2 - p0) / (d1 + d2) + (p2 - p1) / d2) * d2
        m2 = ((p2 - p1) / d2 - (p3 - p1) / (d2 + d3) + (p3 - p2) / d3) * d2
        for k in range(dense):
            t = k / dense
            rows.append(p1 * (2 * t**3 - 3 * t**2 + 1) + m1 * (t**3 - 2 * t**2 + t) + p2 * (3 * t**2 - 2 * t**3) + m2 * (t**3 - t**2))
    rows.append(at(spans).copy())
    return along(rows, closed)


def along(rows, closed=False):
    """The way along a row of points, by its length."""
    lengths = [0.0]
    for a, b in zip(rows, rows[1:]):
        lengths.append(lengths[-1] + (b - a).length)
    whole = lengths[-1]

    def find(t):
        t = (t % 1.0 if closed and t != 1.0 else min(1.0, max(0.0, t))) * whole
        lo, hi = 0, len(rows) - 1
        while hi - lo > 1:
            mid = (lo + hi) // 2
            if lengths[mid] <= t:
                lo = mid
            else:
                hi = mid
        return rows[lo].lerp(rows[hi], (t - lengths[lo]) / max(1e-9, lengths[hi] - lengths[lo]))

    find.length = whole
    return find


def table(rows):
    """A smooth curve through (t, a, b, ...), t rising: answers the rest at a t (monotone between the rows)."""
    ts = [r[0] for r in rows]
    cols = [[r[k] for r in rows] for k in range(1, len(rows[0]))]
    slopes = []
    for col in cols:
        d = [(col[i + 1] - col[i]) / (ts[i + 1] - ts[i]) for i in range(len(ts) - 1)]
        m = [d[0]] + [0.0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]) for i in range(1, len(d))] + [d[-1]]
        slopes.append(m)

    def at(t):
        t = min(ts[-1], max(ts[0], t))
        i = max(0, min(len(ts) - 2, sum(1 for x in ts if x <= t) - 1))
        h = ts[i + 1] - ts[i]
        s = (t - ts[i]) / h
        out = [
            col[i] * (2 * s**3 - 3 * s**2 + 1) + m[i] * h * (s**3 - 2 * s**2 + s) + col[i + 1] * (3 * s**2 - 2 * s**3) + m[i + 1] * h * (s**3 - s**2)
            for col, m in zip(cols, slopes)
        ]
        return out[0] if len(out) == 1 else out

    return at


def fit(f, n, lo=0.0, hi=1.0, even=0.25, dense=400):
    """n + 1 places from lo to hi, close together where f bends. `even`: how much they keep an even distance."""
    ts = [mix(lo, hi, i / dense) for i in range(dense + 1)]
    ps = [f(t) for t in ts]
    turn = [0.0] * (dense + 1)
    for i in range(1, dense):
        a, b = ps[i] - ps[i - 1], ps[i + 1] - ps[i]
        if a.length > 1e-9 and b.length > 1e-9:
            turn[i] = a.angle(b, 0.0)
    total = sum(turn) or 1.0
    lengths = [(b - a).length for a, b in zip(ps, ps[1:])]
    whole = sum(lengths) or 1.0
    weight = [0.0]
    for i in range(dense):
        # (A flat arc needs fewer corners than a tight one of the same angle, but not in proportion.)
        weight.append(weight[-1] + (1 - even) * (turn[i] + turn[i + 1]) / 2 / total + even * lengths[i] / whole)
    out, k = [], 0
    for i in range(n + 1):
        want = weight[-1] * i / n
        while k < dense and weight[k + 1] < want:
            k += 1
        s = (want - weight[k]) / max(1e-12, weight[min(k + 1, dense)] - weight[k])
        out.append(mix(ts[k], ts[min(k + 1, dense)], min(1.0, s)))
    out[0], out[-1] = lo, hi
    return out


# ---- Outlines in the plane ---------------------------------------------------------------------------------

def rounded(w, d, r, corner=3, x=0.0, y=0.0):
    """A rectangle with round corners, anticlockwise; `corner` steps to each."""
    r = min(r, w / 2, d / 2)
    out = []
    for cx, cy, a in ((w / 2 - r, d / 2 - r, 0), (r - w / 2, d / 2 - r, 1), (r - w / 2, r - d / 2, 2), (w / 2 - r, r - d / 2, 3)):
        for i in range(corner + 1):
            t = (a + i / corner) * math.pi / 2
            p = (x + cx + r * math.cos(t), y + cy + r * math.sin(t))
            if not out or math.dist(p, out[-1]) > 1e-6:
                out.append(p)
    if math.dist(out[0], out[-1]) < 1e-6:
        out.pop()
    return out


def circle(r, n, x=0.0, y=0.0, turn=0.0):
    return [(x + r * math.cos(turn + TAU * i / n), y + r * math.sin(turn + TAU * i / n)) for i in range(n)]


def cornered(w, d, r, corner=3):
    """The same rectangle for `walled`: a function of how far it is drawn in, with the ways its points look."""
    def f(inward=0.0):
        pts, normals = [], []
        k = max(0.05, r - inward)
        for cx, cy, a in ((w / 2 - r, d / 2 - r, 0), (r - w / 2, d / 2 - r, 1), (r - w / 2, r - d / 2, 2), (w / 2 - r, r - d / 2, 3)):
            for i in range(corner + 1):
                t = (a + i / corner) * math.pi / 2
                n = (math.cos(t), math.sin(t))
                over = min(0.0, r - inward - 0.05)
                sx, sy = math.copysign(1, cx or n[0]), math.copysign(1, cy or n[1])
                pts.append((cx + sx * over + k * n[0], cy + sy * over + k * n[1]))
                normals.append(n)
        return pts, normals
    return f


def inset(outline, d):
    """The outline drawn in by d, its corners kept."""
    n = len(outline)
    out = []
    for i, p in enumerate(outline):
        a, b = Vector(outline[i - 1]), Vector(outline[(i + 1) % n])
        p = Vector(p)
        e1, e2 = (p - a).normalized(), (b - p).normalized()
        n1, n2 = Vector((-e1.y, e1.x)), Vector((-e2.y, e2.x))
        m = n1 + n2
        m = m / max(0.35, m.dot(n1))
        out.append((p.x + m.x * d, p.y + m.y * d))
    return out


def rounds(points, corner=2):
    """A section, straight from point to point: (x, y) or (x, y, how round that corner is). Answers rows of
    (x, y, and the way it looks there), which is to the right of the way it goes; a corner that is not round has two."""
    pts = [(Vector(p[:2]), p[2] if len(p) > 2 else 0.0) for p in points]
    last = len(pts) - 1
    out = []
    for i, (p, r) in enumerate(pts):
        a = (p - pts[i - 1][0]) if i else pts[1][0] - p
        b = (pts[i + 1][0] - p) if i < last else a.copy()
        room = min(a.length / (2 if 1 < i and pts[i - 1][1] else 1), b.length / (2 if i < last - 1 and pts[i + 1][1] else 1))
        a.normalize()
        b.normalize()
        turn = math.atan2(a.x * b.y - a.y * b.x, a.dot(b))
        if r and 0 < i < last and abs(turn) > 1e-4:
            reach = min(r * math.tan(abs(turn) / 2), room * 0.999)
            r = reach / math.tan(abs(turn) / 2)
            way = math.copysign(1, turn)
            middle = p - a * reach + Vector((-a.y, a.x)) * r * way
            for k in range(corner + 1):
                t = turn * k / corner
                d = Vector((a.x * math.cos(t) - a.y * math.sin(t), a.x * math.sin(t) + a.y * math.cos(t)))
                q = middle - Vector((-d.y, d.x)) * r * way
                out.append((q.x, q.y, d.y, -d.x))
        else:
            for d in (a, b) if abs(turn) > 1e-4 else (a,):
                out.append((p.x, p.y, d.y, -d.x))
    return out


def shaped(points, corner=2):
    """A closed outline, anticlockwise, of points (x, y) or (x, y, how round that corner is)."""
    a, b = points[-1], points[0]
    half = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    out = []
    for x, y, *_ in rounds([half, *points, half], corner)[1:-1]:
        if not out or math.dist(out[-1], (x, y)) > 1e-4:
            out.append((x, y))
    return out


def curve(points, n, even=0.12):
    """The same for a section that is a smooth line through the points: n + 1 rows, close where it bends."""
    way = line([(*p, 0) for p in points])
    low = min(p[1] for p in points)
    out = []
    for t in fit(way, n, even=even):
        p, d = way(t), (way(min(1, t + 2e-3)) - way(max(0, t - 2e-3))).normalized()
        out.append((max(0.0, p.x) if points[0][0] >= 0 else p.x, max(low, p.y), d.y, -d.x))
    return out


def parted(rows, *heads):
    """The rows cut at the places asked for: `max` or `min`, where it is highest or lowest, or a row's number."""
    cuts = [0, *(h if isinstance(h, int) else rows.index(h(rows, key=lambda r: r[1])) for h in heads), len(rows) - 1]
    return [rows[a:b + 1] for a, b in zip(cuts, cuts[1:])]


# ---- Shapes ------------------------------------------------------------------------------------------------

def looks(f, us, vs, shut_u=False, shut_v=False):
    """Which way the surface f(u, v) looks: to du x dv."""
    du, dv = (us[-1] - us[0]) * 1e-4, (vs[-1] - vs[0]) * 1e-4

    def normal(u, v):
        for reach in (1, 30, 300):
            lo_u, hi_u = u - du * reach, u + du * reach
            lo_v, hi_v = v - dv * reach, v + dv * reach
            if not shut_u:
                lo_u, hi_u = (min(max(us), max(min(us), x)) for x in (lo_u, hi_u))
            if not shut_v:
                lo_v, hi_v = (min(max(vs), max(min(vs), x)) for x in (lo_v, hi_v))
            a = f(hi_u, (lo_v + hi_v) / 2) - f(lo_u, (lo_v + hi_v) / 2)
            b = f((lo_u + hi_u) / 2, hi_v) - f((lo_u + hi_u) / 2, lo_v)
            c = a.cross(b)
            if c.length > 1e-6 * a.length * b.length and c.length > 1e-14:
                return c.normalized()
        return V(0, 0, 1)
    return normal


class Shape:
    """Corners with their normals and, on cloth, their place on it; faces with what they are made of."""

    def __init__(self):
        self.v, self.n, self.uv, self.f, self.m = [], [], [], [], []
        self.cloth = False

    def put(self, p, n, uv=None):
        self.v.append(Vector(p))
        self.n.append(Vector(n).normalized())
        self.uv.append(uv or (0.0, 0.0))
        self.cloth = self.cloth or uv is not None
        return len(self.v) - 1

    def face(self, ids, mat, flip=False):
        ids = [k for i, k in enumerate(ids) if self.v[k] != self.v[ids[i - 1]]]
        if len(ids) > 2:
            self.f.append(ids[::-1] if flip else ids)
            self.m.append(mat)

    def grid(self, f, us, vs, mat, uv=None, flip=False, shut_u=False, shut_v=False, skip=None, normal=None):
        """The surface f(u, v) in mm. It looks to du x dv; `flip`: the other way. `mat` may be a function of the
        middle of a face, `shut_u`: the last u is the first again, `skip(u, v)`: leaves a face out."""
        way = normal or looks(f, us, vs, shut_u, shut_v)
        nu, nv = len(us) - (1 if shut_u else 0), len(vs) - (1 if shut_v else 0)
        seam = uv is not None
        ids = {}

        def corner(i, j):
            # (Cloth that goes round has a seam, where its place on it jumps.)
            a, b = (i if seam else i % nu if shut_u else i), (j if seam else j % nv if shut_v else j)
            if (a, b) not in ids:
                u, v = us[i], vs[j]
                ids[a, b] = self.put(f(us[i % nu] if shut_u else u, vs[j % nv] if shut_v else v), -way(u, v) if flip else way(u, v), uv(u, v) if uv else None)
            return ids[a, b]

        for i in range(len(us) - 1):
            for j in range(len(vs) - 1):
                mid = ((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2)
                if skip and skip(*mid):
                    continue
                m = mat(*mid) if callable(mat) else mat
                a, b, c, d = corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)
                # The shorter way across, so that a bend is not cut.
                if (self.v[a] - self.v[c]).length <= (self.v[b] - self.v[d]).length:
                    self.face((a, b, c), m, flip)
                    self.face((a, c, d), m, flip)
                else:
                    self.face((a, b, d), m, flip)
                    self.face((b, c, d), m, flip)
        return self

    def turned(self, profile, ts, sides, mat, x=0.0, y=0.0, turn=0.0, flip=False):
        """A profile t -> (radius, height) turned round an upright axis. It looks out where the profile goes up."""
        def f(t, a):
            r, z = profile(t)
            return V(x + r * math.cos(a), y + r * math.sin(a), z)
        return self.grid(f, ts, [turn + TAU * i / sides for i in range(sides + 1)], mat, flip=not flip, shut_v=True)

    def swept(self, path, ts, section, ring, mat, up=(0, 0, 1), uv=None, closed=False, flip=False, whole=True):
        """`section(t, a)` -> (aside, up) carried along `path`; `ring` are the a's, whose last is the first again if it is a `whole` one."""
        at = frames(path, up, closed)

        def f(t, a):
            p, side, over = at(t)
            x, y = section(t, a)
            return p + side * x + over * y
        look = looks(f, ts, ring, closed, whole)
        hand = math.copysign(1, (ts[-1] - ts[0]) * (ring[-1] - ring[0]))

        def outside(t, a):
            # On the inner side of a sharp bend the surface runs back for a moment: there only the section counts.
            n, (_, side, over) = look(t, a), at(t)
            plain = over.cross(side).cross(f(t, a + 1e-3) - f(t, a - 1e-3))
            return -n if n.dot(plain) * hand < 0 else n
        return self.grid(f, ts, ring, mat, uv=uv, flip=flip, shut_v=whole, shut_u=closed, normal=outside)

    def spun(self, rows, sides, mat, sector=TAU, start=0.0):
        """The rows of a section (see `rounds`: how far out, how high) turned round the upright axis."""
        turns = [start + sector * i / sides for i in range(sides + 1)]
        ids = [[self.put(V(r * math.cos(a), r * math.sin(a), z), V(nr * math.cos(a), nr * math.sin(a), nz)) for a in turns] for r, z, nr, nz in rows]
        for low, high in zip(ids, ids[1:]):
            for i in range(sides):
                self.face((low[i], low[i + 1], high[i + 1], high[i]), mat)
        return self

    def boxed(self, outline, rows, mat, foot=True, head=True, cloth=False):
        """The same rows (how far out of the outline, how high) carried round an outline as `cornered` gives it."""
        self.walled(outline, [(-x, z, math.degrees(math.atan2(up, out)), mat) for x, z, out, up in rows], cloth=cloth)
        if foot:
            self.flat(outline(-rows[0][0])[0], rows[0][1], mat, down=True, uv=cloth)
        if head:
            self.flat(outline(-rows[-1][0])[0], rows[-1][1], mat, uv=cloth)
        return self

    def rod(self, path, ts, section, sides, mat, up=(0, 0, 1), uv=None, ends=(True, True)):
        """A section carried along a path, as `swept`, and closed at its ends."""
        self.swept(path, ts, section, ring(sides), mat, up=up, uv=uv)
        at = frames(path, up)
        for shut, t, way in zip(ends, (ts[0], ts[-1]), (-1, 1)):
            if shut:
                p, side, over = at(t)
                corners = [p + side * x + over * y for x, y in (section(t, a) for a in ring(sides)[:-1])]
                d = over.cross(side) * way
                self.face([self.put(c, d, uv(t, 0) if uv else None) for c in corners], mat(t, 0) if callable(mat) else mat, flip=way > 0)
        return self

    def pipe(self, points, r, mat, bend=None, sides=8, n=8, up=(0, 0, 1), ends=(True, True)):
        """A round bar through the points, straight with corners of `bend` or, without it, one smooth line. `r` may be a function."""
        way = along(bends([V(*p) for p in points], bend, 12)) if bend else line(points)
        size = r if callable(r) else lambda t: r
        return self.rod(way, [0, *(t for t in fit(way, n, even=0.1) if 0 < t < 1), 1], lambda t, a: (size(t) * math.cos(a), size(t) * math.sin(a)), sides, mat, up=up, ends=ends)

    def hollow(self, hole, z, deep, mat, floor=True):
        """What is below a hole that `flat` has left out: its walls and, if it does not go through, its floor."""
        x, y = sum(p[0] for p in hole) / len(hole), sum(p[1] for p in hole) / len(hole)
        for a, b in zip(hole, hole[1:] + hole[:1]):
            way = V(x - (a[0] + b[0]) / 2, y - (a[1] + b[1]) / 2, 0)
            self.outward([self.put(V(*q, h), way) for q, h in ((a, z), (b, z), (b, z - deep), (a, z - deep))], way, mat)
        return self.flat(hole, z - deep, mat) if floor else self

    def sheet(self, f, us, vs, thick, mat, uv=None, under=None):
        """A thing as thin as cloth or paper about the surface f(u, v), closed at its edges. `thick`: mm, or a function."""
        look = looks(f, us, vs)
        half = lambda u, v: (thick(u, v) if callable(thick) else thick) / 2
        self.grid(lambda u, v: f(u, v) + look(u, v) * half(u, v), us, vs, mat, uv=uv, normal=look)
        self.grid(lambda u, v: f(u, v) - look(u, v) * half(u, v), us, vs, under or mat, uv=uv, normal=look, flip=True)
        for way in ([(u, vs[0]) for u in us], [(us[-1], v) for v in vs], [(u, vs[-1]) for u in us[::-1]], [(us[0], v) for v in vs[::-1]]):
            for low, high in zip(way, way[1:]):
                ids = []
                for u, v in (low, high):
                    n = look(u, v)
                    e = (f(*high) - f(*low)).normalized()
                    out = e.cross(n)
                    for k in (-1, 1):
                        ids.append(self.put(f(u, v) + n * half(u, v) * k, out, uv(u, v) if uv else None))
                a, b, c, d = ids
                m = mat(*[(x + y) / 2 for x, y in zip(low, high)]) if callable(mat) else mat
                self.face((a, c, d, b), m)
        return self

    def walled(self, outline, rows, flip=False, cloth=False):
        """The wall of a thing with round corners: `outline(d)` is its (points, normals) drawn in by d, `rows` are
        (how far in, height, degrees that it looks up there, over 90: inward; material above it or None)."""
        ids = []
        for d, z, tilt, _ in rows:
            c, s = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
            pts, normals = outline(d)
            if cloth:
                pts, normals = [*pts, pts[0]], [*normals, normals[0]]
            u, row = 0.0, []
            for k, (p, n) in enumerate(zip(pts, normals)):
                u += math.dist(p, pts[k - 1]) if k else 0.0
                row.append(self.put(V(*p, z), V(n[0] * c, n[1] * c, s), (u, z - d) if cloth else None))
            ids.append(row)
        count = len(ids[0])
        for (low, high), (*_, mat) in zip(zip(ids, ids[1:]), rows):
            for i in range(count - 1 if cloth else count):
                j = (i + 1) % count
                if mat:
                    self.face((low[i], low[j], high[j], high[i]), mat, flip)
        return self

    def strip(self, one, other, mat, flip=False):
        """Fills between two rows of corners that need not be as many."""
        i = j = 0
        while i < len(one) - 1 or j < len(other) - 1:
            a, b = one[i], other[j]
            step_i = i < len(one) - 1 and (j == len(other) - 1 or (self.v[one[i + 1]] - self.v[b]).length <= (self.v[other[j + 1]] - self.v[a]).length)
            if step_i:
                i += 1
                self.face((a, one[i], b), mat, flip)
            else:
                j += 1
                self.face((a, other[j], b), mat, flip)

    def lofted(self, outline, levels, mat, seams=()):
        """A soft-edged thing of any outline, anticlockwise: `levels` are (how far drawn in, height), from below. `mat` may
        be a function of the level and the middle of a face; `seams`: the pairs of points of the outline between which it
        changes on the flat sides."""
        rings = [[V(*p, z) for p in (inset(outline, d) if d else outline)] for d, z in levels]
        n, ids = len(outline), {}
        for j, row in enumerate(rings):
            (d0, z0), (d1, z1) = levels[max(0, j - 1)], levels[min(len(levels) - 1, j + 1)]
            for i, p in enumerate(row):
                e = (row[(i + 1) % n] - row[i - 1]).normalized()
                ids[i, j] = self.put(p, (V(e.y, -e.x) * (z1 - z0) + V(0, 0, 1) * (d1 - d0)).normalized())
        named = lambda j, p: mat(j, p) if callable(mat) else mat
        for j in range(len(levels) - 1):
            for i in range(n):
                k = (i + 1) % n
                self.face((ids[i, j], ids[k, j], ids[k, j + 1], ids[i, j + 1]), named(j, (rings[j][i] + rings[j + 1][k]) / 2))
        for row, j, down in ((rings[0], 0, True), (rings[-1], len(levels) - 1, False)):
            ends = [(p.x, p.y) for p in row]
            if callable(mat):
                verts, _, faces, *_ = delaunay_2d_cdt([Vector(p) for p in ends], [*((i, (i + 1) % n) for i in range(n)), *seams], [], 1, 1e-7)
                up = V(0, 0, -1 if down else 1)
                spots = [self.put(V(*p, levels[j][1]), up) for p in verts]
                for f in faces:
                    middle = sum((V(*verts[i], levels[j][1]) for i in f), V()) / len(f)
                    self.outward([spots[i] for i in f], up, named(j, middle))
            else:
                self.flat(ends, levels[j][1], mat, down=down)
        return self

    def flat(self, outline, z, mat, holes=(), down=False, uv=False):
        """A level face with holes in it."""
        points, edges = [], []
        for ring in (outline, *holes):
            base = len(points)
            points += [Vector(p) for p in ring]
            edges += [(base + i, base + (i + 1) % len(ring)) for i in range(len(ring))]
        verts, _, faces, *_ = delaunay_2d_cdt(points, edges, [], 0, 1e-7)
        n = V(0, 0, -1 if down else 1)
        ids = {}

        def inside(p, ring):
            hit = False
            for (x1, y1), (x2, y2) in zip(ring, [*ring[1:], ring[0]]):
                if (y1 > p[1]) != (y2 > p[1]) and p[0] < (x2 - x1) * (p[1] - y1) / (y2 - y1) + x1:
                    hit = not hit
            return hit

        for face in faces:
            mid = sum((verts[i] for i in face), Vector((0, 0))) / len(face)
            if not inside(mid, outline) or any(inside(mid, h) for h in holes):
                continue
            for i in face:
                if i not in ids:
                    x, y = verts[i]
                    ids[i] = self.put(V(x, y, z), n, (x, y) if uv else None)
            a, b, c = (verts[i] for i in face)
            up = (b - a).cross(c - a) > 0
            self.face([ids[i] for i in face], mat, flip=up == down)
        return self

    def plate(self, outline, z0, z1, mat, bevel=0.3, holes=(), hard=35.0, rows=(), side=None, pockets=()):
        """A flat thing of any outline, its edges rounded by `bevel`, its sides of `side`. `rows`: more rings on them,
        (height, how far in, material above it). `pockets`: (outline, how deep) cut into both faces."""
        low, high = sorted((z0, z1))
        for ring, out in ((outline, 1), *((h, -1) for h in holes)):
            n = len(ring)
            drawn = inset(ring, bevel * out)
            for i in range(n):
                # Each side on its own, its normals joined with the next one's where the corner is a soft one.
                ends = []
                for k, (a, b) in ((i, (i, i + 1)), (i + 1, (i, i + 1))):
                    e = (Vector(ring[b % n]) - Vector(ring[a % n])).normalized()
                    other = (k - 1, k) if k == i else (k, k + 1)
                    e2 = (Vector(ring[other[1] % n]) - Vector(ring[other[0] % n])).normalized()
                    e = (e + e2).normalized() if e.angle(e2, 0.0) < math.radians(hard) else e
                    ends.append((k % n, V(e.y, -e.x) * out))
                rows_ = [(low, bevel, V(0, 0, -1), None), (low + bevel, 0, None, None), *((z, d, None, m) for z, d, m in rows if out == 1), (high - bevel, 0, None, None), (high, bevel, V(0, 0, 1), None)]
                ids = []
                for z, d, n_, _ in rows_:
                    line_ = []
                    for k, across in ends:
                        p = ring[k] if d == 0 else drawn[k] if d == bevel else inset(ring, d * out)[k]
                        line_.append(self.put(V(*p, z), n_ or across))
                    ids.append(line_)
                m = side(ends[0][1]) if callable(side) else side or mat
                for (a, b), (c, d), (_, _, _, above) in zip(ids, ids[1:], rows_):
                    m = above or m
                    self.face((a, b, d, c), m, flip=out < 0)
        within = inset(outline, bevel)
        opened = [inset(h, -bevel) for h in holes]
        cut = [p for p, _ in pockets]
        self.flat(within, high, mat, [*opened, *cut])
        self.flat(within, low, mat, [*opened, *cut], down=True)
        for ring, deep in pockets:
            for z, way in ((high, 1), (low, -1)):
                self.flat(ring, z - deep * way, mat, down=way < 0)
                n = len(ring)
                for i in range(n):
                    a, b = Vector(ring[i]), Vector(ring[(i + 1) % n])
                    e = (b - a).normalized()
                    n_ = V(-e.y, e.x)
                    ids = [self.put(V(*p, h), n_) for p, h in ((a, z), (b, z), (b, z - deep * way), (a, z - deep * way))]
                    self.face(ids, mat, flip=way < 0)
        return self

    def outward(self, ids, way, mat):
        """A face that looks more to `way` than away from it."""
        a, b, c = (self.v[i] for i in ids[:3])
        self.face(ids, mat, flip=(b - a).cross(c - a).dot(way) < 0)

    def block(self, low, high, mat, bevel=1.5, leave=""):
        """A board or a box from corner to corner, its edges taken off by `bevel`. A side named in `leave` ("-x +z")
        is left out, where nobody sees it, and the others run on to it. `mat` may be a function of the way a side looks."""
        ends, gone, sides = {-1: low, 1: high}, set(leave.split()), {}
        seen = [(k, s) for k in range(3) for s in (-1, 1) if "- +"[s + 1] + "xyz"[k] not in gone]
        for k, s in seen:
            way = V()
            way[k] = s
            ids = {}
            for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                p, at = V(), {k: s, (k + 1) % 3: a, (k + 2) % 3: b}
                for axis, end in at.items():
                    p[axis] = ends[end][axis] - (bevel * end if axis != k and (axis, end) in seen else 0)
                ids[tuple(at[i] for i in range(3))] = self.put(p, way)
            m = mat(way) if callable(mat) else mat
            self.outward(list(ids.values()), way, m)
            sides[k, s] = (ids, way, m)
        if not bevel:
            return self
        for i, one in enumerate(seen):
            for other in seen[i + 1:]:
                if one[0] == other[0]:
                    continue
                r = 3 - one[0] - other[0]
                spots = []
                for end in (-1, 1):
                    spot = [0, 0, 0]
                    spot[one[0]], spot[other[0]], spot[r] = one[1], other[1], end
                    spots.append(tuple(spot))
                (a, na, m), (b, nb, _) = sides[one], sides[other]
                self.outward((a[spots[0]], a[spots[1]], b[spots[1]], b[spots[0]]), na + nb, m)
        for spot in ((x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)):
            if all((k, spot[k]) in sides for k in range(3)):
                self.outward([sides[k, spot[k]][0][spot] for k in range(3)], V(*spot), sides[0, spot[0]][2])
        return self

    def post(self, a, b, r0, r1, mat, sides=12, bevel=1.5, ends=(True, True)):
        """A round leg or bar from a to b, r0 thick there and r1 here (half of it), its ends' edges taken off."""
        a, b = V(*a), V(*b)
        e = bevel / (b - a).length
        ts = [*([0, e] if ends[0] else [0]), *([1 - e, 1] if ends[1] else [1])]

        def r(t):
            return mix(r0, r1, t) - (bevel if (t < e / 2 and ends[0]) or (t > 1 - e / 2 and ends[1]) else 0)
        return self.rod(along([a, b]), ts, lambda t, k: (r(t) * math.cos(k), r(t) * math.sin(k)), sides, mat, up=(0, 1, 0) if abs((b - a).normalized().y) < 0.9 else (0, 0, 1), ends=ends)

    def padded(self, wide, deep, high, r, crown, mat, seam=None, corner=3, foot=0.0):
        """Something stuffed: soft edges of `r`, its top fuller by `crown` and its foot by `foot`; `seam`: the material of the piping round its middle."""
        within = min(wide, deep) / 2
        inner = lambda k: mix(r, within, k)
        rows = [(inner(0.5), -foot, -90, mat), (r, 0, -74, mat), (0.29 * r, 0.29 * r, -45, mat), (0, r, 0, mat)]
        if seam:
            rows += [(0, high / 2 - 3, 0, seam), (-2.6, high / 2, 0, seam), (0, high / 2 + 3, 0, mat)]
        rows += [(0, high - r, 0, mat), (0.29 * r, high - 0.29 * r, 45, mat), (r, high, 72, mat), (inner(0.45), high + 0.8 * crown, 84, mat), (inner(0.75), high + crown, 90, mat)]
        outline = cornered(wide, deep, min(r * 1.4, within * 0.9), corner)
        self.walled(outline, rows)
        self.flat(outline(rows[0][0])[0], rows[0][1], mat, down=True)
        return self.flat(outline(rows[-1][0])[0], rows[-1][1], mat)

    def also(self, other):
        """Takes another shape in."""
        base = len(self.v)
        self.v += other.v
        self.n += other.n
        self.uv += other.uv
        self.cloth = self.cloth or other.cloth
        self.f += [[base + i for i in f] for f in other.f]
        self.m += other.m
        return self

    def shift(self, by):
        self.v = [p + by for p in self.v]
        return self

    def laid(self, split=0.0):
        """Tilted about y, and set down, so that it touches the ground on both sides of x = split; in the middle of its place."""
        low, high = -1.4, 1.4
        for _ in range(40):
            a = (low + high) / 2
            c, s = math.cos(a), math.sin(a)
            near = min(p.z * c - p.x * s for p in self.v if p.x < split)
            far = min(p.z * c - p.x * s for p in self.v if p.x >= split)
            low, high = (a, high) if near < far else (low, a)
        self.moved(Matrix.Rotation(a, 4, "Y"))
        return self.set_down()

    def set_down(self):
        """Its foot at 0, and the middle of all of it over its origin."""
        box = [(min(p[k] for p in self.v), max(p[k] for p in self.v)) for k in range(3)]
        return self.shift(V(-sum(box[0]) / 2, -sum(box[1]) / 2, -box[2][0]))

    def moved(self, matrix):
        """All of it moved so far (mm)."""
        turn = matrix.to_3x3().inverted().transposed()
        self.v = [matrix @ p for p in self.v]
        self.n = [(turn @ n).normalized() for n in self.n]
        return self

    def bent(self, f):
        """Every corner moved by f(p) -> p, its normal turned with it."""
        h = 1e-2
        out = []
        for p, n in zip(self.v, self.n):
            t = n.orthogonal().normalized()
            b = n.cross(t)
            q = f(p)
            m = (f(p + t * h) - q).cross(f(p + b * h) - q)
            out.append((q, m.normalized() if m.length > 0 else n))
        self.v, self.n = [q for q, _ in out], [n for _, n in out]
        return self

    def mesh(self, name, at=V()):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([(p - at) * MM for p in self.v], [], self.f)
        mats = list(dict.fromkeys(self.m))
        for m in mats:
            mesh.materials.append(stuff.material(m))
        mesh.polygons.foreach_set("material_index", [mats.index(m) for m in self.m])
        if self.cloth:
            layer = mesh.uv_layers.new(name="cloth")
            for loop in mesh.loops:
                layer.data[loop.index].uv = self.uv[loop.vertex_index]
        mesh.normals_split_custom_set_from_vertices(self.n)
        return mesh

    def object(self, name, at=V(), parent=None):
        """Puts it into the scene as an object with its origin at `at` (mm, on the thing's own ground)."""
        return thing(name, self.mesh(name, at), at, parent)

    def many(self, name, places, parent=None):
        """Puts it down over and over: it is drawn about its own origin, `places` are (at, turn, scale), the last two or the last left out."""
        mesh = self.mesh(name)
        for at, *rest in places:
            o = thing(name, mesh, at, parent)
            set_so(o, *rest)
        return o


def lathe(name, pieces, sides=36, parts=1, parent=None, at=V()):
    """A turned thing: `pieces` are (rows, material) one after another. In `parts` alike, which stand once in the file."""
    s = Shape()
    for rows, mat in pieces:
        s.spun(rows, sides // parts, mat, TAU / parts)
    if parts == 1:
        return s.object(name, at, parent)
    s.many(name, [(at, turned_to((0, 0, 1), k * TAU / parts)) for k in range(parts)], parent)


def frames(path, up=(0, 0, 1), closed=False, dense=240):
    """Where a path is at t, and what is aside and over there, without a twist."""
    up = Vector(up)
    ps = [path(i / dense) for i in range(dense + 1)]
    tangents = []
    for i in range(dense + 1):
        a = ps[i - 1] if i > 0 else ps[-2] if closed else ps[0]
        b = ps[i + 1] if i < dense else ps[1] if closed else ps[-1]
        tangents.append((b - a).normalized())
    side = tangents[0].cross(up)
    side = side.normalized() if side.length > 1e-6 else tangents[0].orthogonal().normalized()
    rows = []
    for i, t in enumerate(tangents):
        if i:
            side = tangents[i - 1].rotation_difference(t) @ side
        side = (side - t * side.dot(t)).normalized()
        rows.append((ps[i], side.copy(), side.cross(t)))

    def at(t):
        t = min(1.0, max(0.0, t if not closed else t % 1.0 if t not in (0.0, 1.0) else t)) * dense
        i = min(dense - 1, int(t))
        s = t - i
        a, b = rows[i], rows[i + 1]
        return path(t / dense), a[1].lerp(b[1], s).normalized(), a[2].lerp(b[2], s).normalized()

    return at


def ring(n, lo=0.0):
    return [lo + TAU * i / n for i in range(n + 1)]


def oval(w, h):
    """The section of a cord or a handle, w across and h high in all; both may be functions of t."""
    def f(t, a):
        x, y = (w(t) if callable(w) else w), (h(t) if callable(h) else h)
        return x / 2 * math.cos(a), y / 2 * math.sin(a)
    return f


# ---- The scene ---------------------------------------------------------------------------------------------

def thing(name, data, at=V(), parent=None):
    o = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    o.location = (Vector(at) - (Vector(parent["at"]) if parent else V())) * MM
    o["at"] = list(at)
    return o


def empty(name, at=V(), parent=None):
    """A named place that holds others."""
    o = thing(name, None, at, parent)
    o.empty_display_size = 0.01
    return o


def set_so(o, turn=None, scale=None):
    if turn is not None:
        o.rotation_mode = "QUATERNION"
        o.rotation_quaternion = turn
    if scale is not None:
        o.scale = scale
    return o


def again(o, at, turn=None, scale=None, parent=None):
    """The same mesh once more, at another place, or on another part."""
    return set_so(thing(o.name, o.data, at, parent or o.parent), turn, scale)


def mirror(o, name, at):
    """The other one of a pair: `o`, a named place, with all that it holds, turned left for right."""
    twin = empty(name, at, o.parent)
    twin.scale = (-1, 1, 1)
    for child in o.children:
        copy = child.copy()
        copy.parent = twin
        bpy.context.scene.collection.objects.link(copy)
    return twin


def grounded(root, turn=None):
    """Turns a named place with all that it holds, and sets it down: its lowest at 0, its middle over the origin."""
    if turn is not None:
        set_so(root, turn)
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ v.co for o in root.children_recursive if o.type == "MESH" for v in o.data.vertices]
    low, high = (V(*(k(p[i] for p in pts) for i in range(3))) for k in (min, max))
    root.location -= V((low.x + high.x) / 2, (low.y + high.y) / 2, low.z)


def bends(points, bend, corner=3, closed=False):
    """The points of a wire that is straight from point to point and round at the corners."""
    pts = [Vector(p) for p in points]
    n = len(pts)
    rows = []
    for i, p in enumerate(pts):
        if not closed and i in (0, n - 1):
            rows.append(p)
            continue
        a, b = (pts[i - 1] - p), (pts[(i + 1) % n] - p)
        reach = min(bend, a.length / 2, b.length / 2)
        s, e = p + a.normalized() * reach, p + b.normalized() * reach
        rows += [s.lerp(p, t).lerp(p.lerp(e, t), t) for t in steps(corner)]
    return rows


def wire(name, points, thick, mat, bend=8.0, closed=False, at=V(), parent=None, sides=6, corner=3):
    """A bent wire as an editable curve."""
    rows = bends(points, bend, corner, closed)
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = thick / 2 * MM
    curve.bevel_resolution = (sides - 4) // 2
    spline = curve.splines.new("POLY")
    spline.points.add(len(rows) - 1)
    for point, p in zip(spline.points, rows):
        point.co = (*((p - at) * MM), 1)
    spline.use_cyclic_u = closed
    spline.use_smooth = True
    curve.materials.append(stuff.material(mat))
    return thing(name, curve, at, parent)


# ---- Out of Blender ----------------------------------------------------------------------------------------

def plain(o, graph):
    """The object's mesh as it is shown, as lists by material: mm, glTF's axes."""
    shown = o.evaluated_get(graph)
    mesh = shown.to_mesh()
    mesh.calc_loop_triangles()
    normals = mesh.corner_normals
    layer = mesh.uv_layers.get("cloth")
    out = {}
    for tri in mesh.loop_triangles:
        name = mesh.materials[tri.material_index].name
        part = out.setdefault(name, {"position": [], "normal": [], "uv": [] if layer else None})
        for vert, loop in zip(tri.vertices, tri.loops):
            x, y, z = mesh.vertices[vert].co / MM
            nx, ny, nz = normals[loop].vector
            part["position"] += [round(x, 4), round(z, 4), round(-y, 4)]
            part["normal"] += [round(nx, 4), round(nz, 4), round(-ny, 4)]
            if layer:
                u, v = layer.data[loop].uv
                part["uv"] += [round(u, 3), round(v, 3)]
    shown.to_mesh_clear()
    return out


def dump(path):
    """Writes the scene as plain lists (./pack.ts makes the file of them)."""
    graph = bpy.context.evaluated_depsgraph_get()
    objects = [o for o in bpy.context.scene.objects if o.type in ("MESH", "CURVE", "EMPTY") and not o.get("aside")]
    objects.sort(key=lambda o: o.name)
    shapes, nodes, used = {}, [], set()
    groups = {}
    for o in objects:
        groups.setdefault((o.data.name if o.data else o.name, o.parent.name if o.parent else ""), []).append(o)

    def place(o):
        m = o.matrix_local
        at, turn, scale = m.decompose()
        # (Blender's x, y, z are glTF's x, -z, y.)
        q = Quaternion((turn.w, turn.x, turn.z, -turn.y))
        return {"at": [round(at.x / MM, 4), round(at.z / MM, 4), round(-at.y / MM, 4)], "turn": [round(c, 6) for c in (q.x, q.y, q.z, q.w)], "scale": [round(c, 5) for c in (scale.x, scale.z, scale.y)]}

    for (data, parent), same in groups.items():
        first = same[0]
        if first.data and data not in shapes:
            shapes[data] = plain(first, graph)
            used.update(shapes[data])
        many = len(same) > 2 and first.data and not first.get("own")
        for o in same[:1] if many else same:
            node = {"id": o.name, "name": (data if many else o.name).split(".")[0], "parent": parent or None, "shape": data if o.data else None}
            nodes.append({**node, "places": [place(k) for k in same]} if many else {**node, **place(o)})
    Path(path).write_text(json.dumps({"materials": [{"name": m, **stuff.plain(m)} for m in sorted(used)], "shapes": shapes, "nodes": nodes}))


def cleared():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.length_unit = "MILLIMETERS"
    stuff.made.clear()


def placed(shape, at=(0, 0, 0), axis=(0, 0, 1), angle=0.0):
    """A shape drawn about its own origin, turned by `angle` degrees and put where it belongs."""
    return shape.moved(Matrix.Translation(V(*at)) @ turned_to(axis, math.radians(angle)).to_matrix().to_4x4())


def turned_to(axis, angle):
    return Quaternion(Vector(axis).normalized(), angle)


def facing(x, z):
    """The turn that lays a thing's x along `x` and its z along `z`, as nearly as they are square."""
    z = Vector(z).normalized()
    x = (Vector(x) - z * z.dot(x)).normalized()
    return Matrix((x, z.cross(x), z)).transposed().to_quaternion()
