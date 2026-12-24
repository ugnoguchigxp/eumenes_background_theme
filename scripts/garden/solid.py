"""Solids given by a formula, and few triangles that show them well.

A solid is a function of three lists of places (x, y, z) that answers how far outside it each lies (less than 0
within; near its face about in metres). It is worked out on a fine grid, given a skin (OpenVDB) and that is let
down to as many triangles as a file has room for (Blender's Decimate), which keeps its edges and its outline.
"""
import math

import bpy
import numpy as np
import openvdb
from mathutils import Vector

from kit import Mesh


# ---- shapes ------------------------------------------------------------------------------------
def both(a, b, soft=0.0):
    """What lies in both, the edge between them worn by about `soft`."""
    if not soft:
        return np.maximum(a, b)
    h = np.clip(0.5 - 0.5 * (b - a) / soft, 0, 1)
    return b + (a - b) * h + soft * h * (1 - h)


def either(a, b, soft=0.0):
    return -both(-a, -b, soft)


def without(a, b, soft=0.0):
    return both(a, -b, soft)


def block(x, y, z, lo, hi, round_=0.0):
    p = [np.abs(v - (a + b) / 2) - (b - a) / 2 + round_ for v, a, b in zip((x, y, z), lo, hi)]
    out = np.sqrt(sum(np.maximum(v, 0) ** 2 for v in p))
    return out + np.minimum(np.maximum(np.maximum(p[0], p[1]), p[2]), 0) - round_


# ---- noise -------------------------------------------------------------------------------------
def _hash(i, j, k, seed):
    n = (i * 374761393 + j * 668265263 + k * 1274126177 + seed * 362437) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


def noise(x, y, z, often, seed):
    """From -1 to 1, `often` lumps to a metre."""
    p = [v * often + 100.0 for v in (x, y, z)]
    i = [np.floor(v).astype(np.int64) for v in p]
    f = [v - k for v, k in zip(p, i)]
    u = [v * v * v * (v * (v * 6 - 15) + 10) for v in f]
    out = 0.0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = 1.0
                for on, t in zip((a, b, c), u):
                    w = w * (t if on else 1 - t)
                out = out + w * _hash(i[0] + a, i[1] + b, i[2] + c, seed)
    return out * 2 - 1


# ---- skins -------------------------------------------------------------------------------------
def skin(solid, lo, hi, step):
    """Corners and faces round the solid, as lists."""
    axes = [np.arange(a - 3 * step, b + 3 * step, step) for a, b in zip(lo, hi)]
    x, y, z = np.meshgrid(*axes, indexing="ij")
    far = 4 * step
    grid = openvdb.FloatGrid(far)
    grid.copyFromArray(np.clip(solid(x, y, z), -far, far).astype(np.float32))
    points, threes, fours = grid.convertToPolygons(isovalue=0.0, adaptivity=0.0)
    points = points * step + np.array([a[0] for a in axes])
    return points, [tuple(f) for f in threes] + [tuple(f) for f in fours]


def fewer(points, faces, triangles, dear=None):
    """The same skin with about so many triangles, more of them where `dear(place)`."""
    mesh = bpy.data.meshes.new("skin")
    mesh.from_pydata([tuple(p) for p in points], [], [tuple(int(i) for i in f) for f in faces])
    mesh.update()
    thing = bpy.data.objects.new("skin", mesh)
    bpy.context.collection.objects.link(thing)
    count = sum(len(f) - 2 for f in faces)
    less = thing.modifiers.new("less", "DECIMATE")
    less.ratio = triangles / count
    less.use_collapse_triangulate = True
    if dear:
        group = thing.vertex_groups.new(name="dear")
        group.add([i for i, p in enumerate(points) if dear(p)], 0.9, "REPLACE")
        less.vertex_group = "dear"
        less.invert_vertex_group = True
        less.vertex_group_factor = 1.0
    done = thing.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    done.calc_loop_triangles()
    places = [Vector(v.co) for v in done.vertices]
    index = [tuple(t.vertices) for t in done.loop_triangles]
    bpy.data.objects.remove(thing)
    bpy.data.meshes.remove(mesh)
    return places, index


def modelled(solid, lo, hi, step, triangles, paint, size=None, foot=None, wide=0.02, dear=None):
    """The solid as a Mesh of about so many triangles. `paint(place, normal)`. `size`: what it is then stretched to,
    its foot on y = 0. `foot`: faces that lie wholly below that, underneath, are left away. `wide`: how far about
    a corner its normal is looked for, which smooths it. `dear`: see `fewer`."""
    points, faces = skin(solid, lo, hi, step)
    places, index = fewer(points, faces, triangles, dear)
    at = np.array([tuple(p) for p in places])
    slope = np.stack([
        solid(*(at + np.eye(3)[k] * wide).T) - solid(*(at - np.eye(3)[k] * wide).T) for k in range(3)], 1)
    low, high = at.min(0), at.max(0)
    scale = np.ones(3) if size is None else np.array(size) / (high - low)
    middle = (low + high) / 2 if size is not None else np.zeros(3)
    base = low[1] if size is not None else 0.0
    mesh = Mesh()
    ids = []
    for p, n in zip(at, slope):
        place = (p - np.array([middle[0], base, middle[2]])) * scale
        normal = Vector(n / scale)
        normal = normal.normalized() if normal.length > 1e-9 else Vector((0, 1, 0))
        ids.append(mesh.vert(place, normal, paint(Vector(place), normal)))
    for a, b, c in index:
        three = [mesh.p[ids[i]] for i in (a, b, c)]
        if foot is not None and max(p.y for p in three) < foot:
            continue
        # (Its own way round, whatever the corners' normals say.)
        mesh.tris.append((ids[a], ids[b], ids[c]))
    return kept(mesh)


def kept(mesh):
    """Without the corners that no triangle has."""
    used = sorted({i for t in mesh.tris for i in t})
    new = {old: i for i, old in enumerate(used)}
    mesh.p = [mesh.p[i] for i in used]
    mesh.n = [mesh.n[i] for i in used]
    mesh.paint = [mesh.paint[i] for i in used]
    mesh.tris = [tuple(new[i] for i in t) for t in mesh.tris]
    return mesh


def curve(points):
    """A function through (at, value), straight between them."""
    at, value = zip(*sorted(points))
    return lambda v: np.interp(v, at, value)


def unit(v):
    long = math.sqrt(sum(c * c for c in v))
    return tuple(c / long for c in v)
