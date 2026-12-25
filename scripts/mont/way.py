"""The floor under the visitor's way, what is wrong with it, and what of the abbey is seen from it: rays through what
./build.py has put up."""
import math

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

EYE = 1.6
# From one place to the next at which what is seen is written down.
STEP = 5


def net_of(things):
    """All of them as one, and of each face whose it is."""
    corners, sides, whose = [], [], []
    for thing in things:
        mesh = thing.data
        first = len(corners)
        corners += [tuple(v.co) for v in mesh.vertices]
        sides += [tuple(first + k for k in face.vertices) for face in mesh.polygons]
        whose += [thing.name] * len(mesh.polygons)
    return BVHTree.FromPolygons(corners, sides), whose


class Worlds:
    """What stands there on each part of the way, where some of the outsides are gone."""

    def __init__(self, things, shells):
        self.things, self.shells, self.nets = things, shells, {}

    def without(self, gone):
        gone = tuple(sorted(gone))
        if gone not in self.nets:
            self.nets[gone] = net_of([thing for name, thing in self.things.items() if name.partition("@")[2] not in gone])
        return self.nets[gone]


worlds = []


def checked(places, whose, parts, things, say):
    """The height of what one treads on at each place, evened; and it says where there is none, where one would knock
    against something, and where it is too steep."""
    import church
    worlds[:] = [Worlds(things, church.SHELLS)]
    high, wrong = [], {}

    def bad(name, what, k, by=None, at=()):
        """`by`: what stands there; `at`: where."""
        wrong.setdefault(name, {}).setdefault(f"{what} {by or ''}".strip(), []).append((k, *at))

    for k, (x, y, z) in enumerate(places):
        name, gone, _ = parts[whose[k]]
        net, _ = worlds[0].without(gone)
        hit = net.ray_cast(Vector((x, y, 13 if name == "bridge" else z + 1.25)), Vector((0, 0, -1)), 12 if name == "bridge" else 2.6)[0]
        if hit is None:
            bad(name, "no floor", k)
        high.append(hit.z if hit else z)
    high = np.array(high)
    even = np.convolve(np.pad(high, 2, "edge"), np.array([1, 2, 3, 2, 1]) / 9, "valid")
    for k, (x, y, z) in enumerate(places):
        name, gone, _ = parts[whose[k]]
        net, names = worlds[0].without(gone)
        if abs(even[k] - high[k]) > 0.3:
            bad(name, "uneven", k)
        if name != "bridge" and abs(even[k] - z) > 0.9:
            bad(name, "not where it was planned", k)
        if k and abs(even[k] - even[k - 1]) / max(np.hypot(*(places[k][:2] - places[k - 1][:2])), 0.3) > 0.7:
            bad(name, "steep", k)
        up = net.ray_cast(Vector((x, y, even[k] + 0.35)), Vector((0, 0, 1)), 1.85)
        if up[0] is not None:
            bad(name, "low", k, names[up[2]], up[0])
        near = [hit for h in (0.6, 1.1, 1.6, 1.8) for a in np.arange(12) * math.pi / 6
                if (hit := net.ray_cast(Vector((x, y, even[k] + h)), Vector((math.cos(a), math.sin(a), 0)), 0.35))[0]]
        if near:
            bad(name, "narrow", k, names[near[0][2]], near[0][0])
    for name, own in wrong.items():
        say("way:", name, {what: [(k, *(round(float(v), 1) for v in (at or places[k]))) for k, *at in ks][:: max(1, len(ks) // 6)] + [len(ks)] for what, ks in own.items()})
    return dict(route=[[round(float(x), 3), round(float(y), 3), round(float(z), 3)] for (x, y, _), z in zip(places, even)])


def directions(many):
    k = np.arange(many) + 0.5
    up = 1 - 2 * k / many
    turn = math.pi * (1 + math.sqrt(5)) * k
    flat = np.sqrt(1 - up * up)
    return [Vector(v) for v in np.stack([flat * np.cos(turn), flat * np.sin(turn), up], 1)]


def spots(things, many=160):
    """Of each group places all over its faces: the more, the larger they are."""
    luck, own = np.random.default_rng(3), {}
    for name, thing in things.items():
        mesh = thing.data
        at, sides = np.empty(len(mesh.vertices) * 3, "f"), np.empty(len(mesh.loops), "i")
        mesh.vertices.foreach_get("co", at)
        mesh.loops.foreach_get("vertex_index", sides)
        own.setdefault(name.partition("@")[2], []).append(at.reshape(-1, 3)[sides.reshape(-1, 3)])
    out = {}
    for group, faces in own.items():
        a, b, c = np.concatenate(faces).transpose(1, 0, 2)
        large = np.linalg.norm(np.cross(b - a, c - a), axis=1)
        k = luck.choice(len(a), many, p=large / large.sum())
        s, t = luck.random((2, many, 1))
        s, t = np.where(s + t > 1, 1 - s, s), np.where(s + t > 1, 1 - t, t)
        out[group] = [Vector(v) for v in a[k] + (b[k] - a[k]) * s + (c[k] - a[k]) * t]
    return out


def looked(route, whose, parts, things, shells, say, many=2600):
    """Every few metres the groups that are seen from there and from just before and after it: whatever lies in one of many
    directions; and of what is small from far off, whether one of its own places is in sight."""
    ways, own = directions(many), spots(things)
    found, out = [], {}
    for k in range(0, len(route), STEP):
        seen = set()
        for j in range(max(0, k - STEP // 2), min(len(route), k + STEP // 2 + 1), 2):
            name, gone, _ = parts[whose[j]]
            net, names = worlds[0].without(gone)
            x, y, z = route[j]
            for way in ways:
                hit = net.ray_cast(Vector((x, y, z + EYE)), way, 700)
                if hit[2] is not None:
                    seen.add(names[hit[2]].partition("@")[2])
                elif "" in gone:
                    out.setdefault(name, []).append((j, *(round(float(v), 1) for v in Vector((x, y, z + EYE)) + way * 5)))
            eye = Vector((x, y, z + EYE))
            for group in own.keys() - seen - set(gone):
                for spot in own[group]:
                    hit = net.ray_cast(eye, spot - eye)
                    if hit[2] is not None and names[hit[2]].partition("@")[2] == group:
                        seen.add(group)
                        break
        found.append(seen)
    for name, own in out.items():
        say("a gap in", name, len(own), own[:: max(1, len(own) // 6)])
    # (What comes into sight between two of them is there a little early; on the winding stairs, where a slit between the steps shows
    # what lies below, much earlier.)
    early = [5 if parts[whose[k]][0] == "newel" else 1 for k in range(0, len(route), STEP)]
    return [sorted(set().union(*found[max(0, k - many):k + many + 1])) for k, many in enumerate(early)]
