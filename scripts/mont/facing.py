"""Which side of a face is the one that is looked at: light is worked out for that side, and only that side is drawn."""
import math

import bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

RAYS = [Vector((math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)))
        for a in (0.3, 0.9, 1.35) for b in np.arange(5) * 2 * math.pi / 5 + a]
# Places of the visitor's eyes that a face is looked at from, and how far off.
EYES, FAR = 10, 45.0
# So many faces of a sheet are asked.
SPEAK = 12


def net_of(things):
    corners, sides = [], []
    for thing in things:
        first = len(corners)
        corners += [tuple(v.co) for v in thing.data.vertices]
        sides += [tuple(first + k for k in face.vertices) for face in thing.data.polygons]
    return BVHTree.FromPolygons(corners, sides)


def places_on(face):
    """Its middle, and places towards its corners: something may stand against its middle."""
    corners = [v.co for v in face.verts]
    middle = face.calc_center_median()
    return [middle, *(middle.lerp(corner, 0.8) for corner in corners)]


def sheets(net):
    """Faces that go on into each other in one plane, each with the way it looks as against the first."""
    left = set(net.faces)
    while left:
        first = left.pop()
        own, queue = [(first, 1)], [(first, 1)]
        while queue:
            face, turn = queue.pop()
            for edge in face.edges:
                for other in edge.link_faces:
                    if other in left and abs(face.normal.dot(other.normal)) > 0.9995:
                        left.remove(other)
                        one = (other, turn if face.normal.dot(other.normal) > 0 else -turn)
                        own.append(one)
                        queue.append(one)
        yield own


def faced(thing, whole, eyes=None, light=lambda place, way: 0.0):
    """Turns the faces that look away from `eyes`, the places one looks from; and those that none of them sees, to where
    there is more `light`. Returns how many."""
    net = bmesh.new()
    net.from_mesh(thing.data)
    whose = net.faces.layers.int.new("whose")
    for face in net.faces:
        face[whose] = face.index
    # They are asked in triangles: a face may be hollow, like a buttress with its steps, and its middle lie beside it. (Where two of
    # its corners are one it would be parted wrongly.)
    bmesh.ops.dissolve_degenerate(net, dist=1e-4, edges=net.edges)
    bmesh.ops.triangulate(net, faces=net.faces)

    def looked_at(face):
        """Above zero: from the side that it looks to."""
        found = 0.0
        many = 0
        for place in places_on(face) if eyes else ():
            for eye, _, far in eyes.find_n(place, EYES):
                way = eye - place
                side = way.dot(face.normal)
                if far > FAR or abs(side) < 0.03 * far:
                    continue
                turn = 1 if side > 0 else -1
                way.normalize()
                hit = whole.ray_cast(place + face.normal * turn * 0.012 + way * 0.002, way, far - 0.05)
                if hit[0] is None:
                    found += turn / (1 + far)
                    many += 1
                    if many > 2:
                        return found
        return found

    def lit(face):
        places = places_on(face)
        return max(light(place, face.normal) for place in places) - max(light(place, -face.normal) for place in places)

    wrong = np.zeros(len(thing.data.polygons))
    for own in sheets(net):
        # (The largest of them speak for the rest.)
        first = sorted(((face.calc_area(), face.index, face, turn) for face, turn in own), reverse=True)[:SPEAK]
        votes = sum(turn * looked_at(face) * math.sqrt(size) for size, _, face, turn in first)
        if not votes:
            votes = sum(turn * lit(face) * size for size, _, face, turn in first[:3])
        for face, turn in own:
            wrong[face[whose]] += face.calc_area() * (1 if votes * turn < 0 else -1)
    net.free()
    for k in np.flatnonzero(wrong > 0):
        thing.data.polygons[int(k)].flip()
    thing.data.update()
    return int((wrong > 0).sum())


def from_places(places):
    """A tree of the eyes of who goes along there."""
    tree = KDTree(len(places))
    for k, place in enumerate(places):
        tree.insert(Vector(place) + Vector((0, 0, 1.6)), k)
    tree.balance()
    return tree


def sky_over(whole):
    """How many of the rays that leave a place on one side come out into the open."""
    def seen(place, way):
        own = [ray for ray in RAYS if ray.dot(way) > 0.05]
        return sum(whole.ray_cast(place + way * 0.02, ray, 400)[0] is None for ray in own)
    return seen


def room_about(whole):
    """How far one can look there."""
    ways = [*RAYS, *(-ray for ray in RAYS)]

    def seen(place, way):
        far = 0.0
        for ray in ways:
            if ray.dot(way) > 0.2:
                hit = whole.ray_cast(place + way * 0.02, ray, 90)[3]
                far += min(hit, 12) if hit else 0
        return far
    return seen
