"""Things put together of plain parts whose corners are written once: how sharp an edge looks is said by the paint
(its `tint`, see ../../src/parts/garden/model-glsl.ts)."""
import math

from mathutils import Vector

from kit import TAU, Mesh, V


def crisp(paint, by=1.0):
    return paint._replace(tint=by)


def loft(mesh, rings, paint, first=False, last=False, inward=False, closed=True):
    """A skin over rings of as many corners each. `paint`: one, or one to each ring. `first`, `last`: whether that ring
    is closed by a face. `inward`: it is looked at from within. `closed`: each ring goes all round."""
    paints = paint if isinstance(paint, list) else [paint] * len(rings)
    base = len(mesh.p)
    count = len(rings[0])
    for ring, own in zip(rings, paints):
        for p in ring:
            mesh.vert(p, (0, 1, 0), own)
    at = lambda i, k: base + i * count + k % count
    tris = []
    for i in range(len(rings) - 1):
        for k in range(count if closed else count - 1):
            a, b, c, d = at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)
            # (The shorter way across.)
            if (mesh.p[a] - mesh.p[c]).length <= (mesh.p[b] - mesh.p[d]).length:
                tris += [(a, b, c), (a, c, d)]
            else:
                tris += [(a, b, d), (b, c, d)]
    for wanted, i, turned in ((first, 0, True), (last, len(rings) - 1, False)):
        if wanted:
            lo, hi = 0, count - 1
            while hi - lo > 1:
                for three in ((lo, lo + 1, hi), (lo + 1, hi - 1, hi)):
                    if len(set(three)) == 3:
                        three = tuple(at(i, k) for k in three)
                        tris.append(three[::-1] if turned else three)
                lo, hi = lo + 1, hi - 1
    return skinned(mesh, base, tris, inward)


def skinned(mesh, base, tris, inward=False):
    """Puts the triangles down with their outsides out, and gives the corners since `base` the mean way of theirs."""
    tris = [t for t in tris if (mesh.p[t[1]] - mesh.p[t[0]]).cross(mesh.p[t[2]] - mesh.p[t[0]]).length > 1e-10]
    middle = sum((mesh.p[i] for i in range(base, len(mesh.p))), Vector()) / max(1, len(mesh.p) - base)
    room = sum((mesh.p[a] - middle).dot((mesh.p[b] - middle).cross(mesh.p[c] - middle)) for a, b, c in tris)
    if (room < 0) != inward:
        tris = [t[::-1] for t in tris]
    ways = {}
    for t in tris:
        a, b, c = (mesh.p[i] for i in t)
        face = (b - a).cross(c - a)
        for i in t:
            # (Corners in one place share their way, as at a point.)
            key = tuple(round(v, 5) for v in mesh.p[i])
            ways[key] = ways.get(key, Vector()) + face
    for i in range(base, len(mesh.p)):
        way = ways.get(tuple(round(v, 5) for v in mesh.p[i]))
        if way is not None and way.length > 1e-12:
            mesh.n[i] = way.normalized()
    mesh.tris += tris
    return mesh


def round_(radius, y, sides, turn=0.0, at=(0, 0), wide=None):
    """A ring about an upright line. (`wide`: its other half size.)"""
    return [(at[0] + radius * math.cos(TAU * (k + turn) / sides), y,
             at[1] + (wide or radius) * math.sin(TAU * (k + turn) / sides)) for k in range(sides)]


def square(half, y, cut=0.0, deep=None):
    """A square ring, its corners cut by so much."""
    a, b = half, deep or half
    if not cut:
        return [(a, y, b), (-a, y, b), (-a, y, -b), (a, y, -b)]
    return [(a, y, b - cut), (a - cut, y, b), (cut - a, y, b), (-a, y, b - cut),
            (-a, y, cut - b), (cut - a, y, -b), (a - cut, y, -b), (a, y, cut - b)]


def turned(mesh, profile, sides, paint, first=False, last=False, turn=0.0, inward=False, at=(0, 0)):
    """`profile`: (radius, y) by (radius, y)."""
    return loft(mesh, [round_(r, y, sides, turn, at) for r, y in profile], paint, first, last, inward)


def pipe(mesh, path, radius, sides, paint, first=False, last=False, turn=0.0, flat=1.0, side=None):
    """A round bar along `path`; `radius`: one, or one to each point. `flat`: how thick it is for its width, square to
    `side`."""
    pts = [V(p) for p in path]
    radii = radius if isinstance(radius, list) else [radius] * len(pts)
    rings = []
    u = None
    for i, (p, r) in enumerate(zip(pts, radii)):
        way = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        if u is None:
            u = V(side) if side else (Vector((0, 0, 1)) if abs(way.z) < 0.9 else Vector((0, 1, 0)))
        u = (u - way * u.dot(way)).normalized()
        v = way.cross(u)
        rings.append([p + (u * math.cos(TAU * (k + turn) / sides) + v * math.sin(TAU * (k + turn) / sides) * flat) * r
                      for k in range(sides)])
    return loft(mesh, rings, paint, first, last)


def bar(mesh, a, b, wide, high, paint, up=(0, 1, 0), first=True, last=True, end=1.0):
    """A square bar from a to b; at b it is `end` as thick."""
    a, b = V(a), V(b)
    way = (b - a).normalized()
    u = V(up)
    u = (u - way * u.dot(way)).normalized()
    v = way.cross(u)
    rings = [[p + (v * x * wide + u * y * high) * s / 2 for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
             for p, s in ((a, 1), (b, end))]
    return loft(mesh, rings, paint, first, last)


def sheet(mesh, rows, paint):
    """A thin thing seen from both sides (its paint has to be a leaf's), by its rows of places."""
    base = len(mesh.p)
    wide = len(rows[0])
    paints = paint if isinstance(paint, list) else [paint] * len(rows)
    for row, own in zip(rows, paints):
        for p in row:
            mesh.vert(p, (0, 1, 0), own)
    tris = []
    for j in range(len(rows) - 1):
        for i in range(wide - 1):
            a, b = base + j * wide + i, base + (j + 1) * wide + i
            tris += [(a, a + 1, b + 1), (a, b + 1, b)]
    first = len(mesh.tris)
    skinned(mesh, base, tris)
    if sum(n.y for n in mesh.n[base:]) < -0.2 * (len(mesh.n) - base):
        # (How open it lies is asked for on the side it is seen from: from above.)
        mesh.tris[first:] = [t[::-1] for t in mesh.tris[first:]]
        mesh.n[base:] = [-n for n in mesh.n[base:]]
    return mesh


def disc(mesh, centre, way, radius, sides, paint, turn=0.0):
    c, n = V(centre), V(way).normalized()
    u = Vector((0, 1, 0)) if abs(n.y) < 0.9 else Vector((1, 0, 0))
    u = (u - n * u.dot(n)).normalized()
    v = n.cross(u)
    mesh.face([c + (u * math.cos(TAU * (k + turn) / sides) + v * math.sin(TAU * (k + turn) / sides)) * radius
               for k in range(sides)], paint, n)


def tunnel(mesh, ring_low, ring_high, front, back, half, y0, y1, z, wall, inside):
    """A prism's wall between two rings, with a window through from its side `front` to its side `back` (numbers of their
    first corners), `half` wide to either side and from y0 to y1, at -z and z."""
    count = len(ring_low)
    base = len(mesh.p)
    for p in (*ring_low, *ring_high):
        mesh.vert(p, (0, 1, 0), wall)
    holes = {}
    for side, s in ((front, 1), (back, -1)):
        holes[side] = len(mesh.p)
        for x, y in ((-half, y0), (half, y0), (half, y1), (-half, y1)):
            mesh.vert((x, y, s * z), (0, 1, 0), wall)
    tris = []
    for k in range(count):
        a, b, c, d = base + k, base + (k + 1) % count, base + count + (k + 1) % count, base + count + k
        if k not in holes:
            tris += [(a, b, c), (a, c, d)]
            continue
        # Round the window: the wall's corners in the same order as the window's.
        hole = [holes[k] + i for i in range(4)]
        outer = [a, b, c, d]
        if (mesh.p[a].x < mesh.p[b].x) != (mesh.p[hole[0]].x < mesh.p[hole[1]].x):
            hole = [hole[1], hole[0], hole[3], hole[2]]
        for i in range(4):
            j = (i + 1) % 4
            tris += [(outer[i], outer[j], hole[j]), (outer[i], hole[j], hole[i])]
    skinned(mesh, base, tris)
    loft(mesh, [[(-half, y0, s * z), (half, y0, s * z), (half, y1, s * z), (-half, y1, s * z)] for s in (1, -1)],
         inside, inward=True)


def fresh():
    return Mesh()
