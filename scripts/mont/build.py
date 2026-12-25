"""Builds the island in Blender from what the survey says (./sources.ts fetches it), and the abbey's rooms from Corroyer's
plans; works out how much light comes to each corner, and what is seen from the visitor's way, and writes it all down:
  bun scripts/mont/make.ts
East is +x, north +y, up +z, in metres of ./frame.py."""
import json
import math
import sys
import time
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
sys.dont_write_bytecode = True
import bridge
import church
import facing
import floors
import gates
import land
import light
import lower
import ramparts
import rooms
import route
import survey
import upper
import village
from frame import GROUND, SURFACE
from fronts import lamps
from shapes import faces, group
from street import Street, laid, pave
from way import checked, looked

OUT = Path(sys.argv[sys.argv.index("--") + 1])
BEGAN = time.time()
SHELLS = ("", *church.SHELLS)
# Rooms that the sky is over; all others have their light through their windows.
UNDER_THE_SKY = ("degrees", "cloister")
# Parts of the way that are out of doors.
OUTSIDE = ("bridge", "village", "stairs", "gate", "terrace", "door", "gardens", "descent", "ramparts")
# Walls so long are parted: the light, worked out at corners only, can change along them. In the rooms all is.
LONG = {"abbey": 6, "rubble": 12, "plaster": 12}
NEAR, INSIDE = 2.6, 1.5
BENT = {"vault", "shaft"}


def say(*what):
    print("[mont]", f"{time.time() - BEGAN:.0f} s", *what, flush=True)


def table():
    """The survey's table, written down too: ./check.ts and what stands here go by the same."""
    abbey = church.outlines()
    high = floors.lay(abbey)
    text = json.dumps(dict(survey.table(abbey), floors=high))
    (OUT / "survey.json").write_text(text)
    return json.loads(text)


def group_of(name):
    return name.partition("@")[2]


def mesh_of(name, corners, sides, uv=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(map(float, c)) for c in corners], [], sides)
    mesh.materials.append(light.stuffed(name.partition("@")[0]))
    if uv is not None:
        layer = mesh.uv_layers.new(name="along")
        at = np.empty(len(mesh.loops), "i")
        mesh.loops.foreach_get("vertex_index", at)
        layer.data.foreach_set("uv", np.array(uv, "f")[at].ravel())
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    return thing


# Degrees that faces may turn by where they still are one round: what is bent has its edges parted where it is made; and thin
# bars and lamps need no edges of their own.
ROUND = {"shaft": 62, "vault": 100, "steel": 100, "lamp": 100}


def finished(thing, lots):
    """Parts what is long, and lets no light or roundness run over a sharp edge."""
    mesh, (kind, _, where) = thing.data, thing.name.partition("@")
    given = mesh.attributes.new("lot", "FLOAT", "POINT")
    given.data.foreach_set("value", lots)
    net = bmesh.new()
    net.from_mesh(mesh)
    bmesh.ops.dissolve_degenerate(net, dist=1e-4, edges=net.edges)
    bmesh.ops.triangulate(net, faces=net.faces)
    most = LONG.get(kind, math.inf) if where in SHELLS else math.inf if kind in BENT else NEAR if where == "street" else INSIDE
    if math.isfinite(most):
        for _ in range(3 if where in SHELLS else 6):
            long = [e for e in net.edges if e.calc_length() > most]
            if not long:
                break
            bmesh.ops.subdivide_edges(net, edges=long, cuts=1)
            bmesh.ops.triangulate(net, faces=net.faces)
    if kind != "land":
        most = math.radians(ROUND.get(kind, 32))
        sharp = [e for e in net.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > most]
        bmesh.ops.split_edges(net, edges=sharp)
    for face in net.faces:
        face.smooth = True
    net.to_mesh(mesh)
    net.free()


def crowns(trees):
    """Lumps where the trees stand: they keep the light from what lies under them, and are gone afterwards."""
    net = bmesh.new()
    for x, y, ground, high, radius in trees:
        ball = bmesh.ops.create_icosphere(net, subdivisions=1, radius=1)
        tall = max(high * 0.36, 0.5)
        for v in ball["verts"]:
            v.co = Vector((x + v.co.x * radius * 0.85, y + v.co.y * radius * 0.85, ground + high - tall + v.co.z * tall))
    corners = [tuple(v.co) for v in net.verts]
    sides = [tuple(v.index for v in f.verts) for f in net.faces]
    net.free()
    return mesh_of("trees", corners, sides)


def put_up(known, street, walk):
    """All that stands there goes into its groups (./shapes.py)."""
    end = len(street.at) - 1
    group[0] = ""
    village.village(known, street, walk)
    church.abbey()
    group[0] = ""
    bridge.bridge()
    group[0] = "street"
    pave(street, 4, end)
    gates.outer_gates(street)
    gates.great_stairs(street, street.near(*route.FOOT), end - 3, (street.near(*route.FROM_GARDENS), street.near(28.6, 77.4)))
    gates.yard(street)
    gates.gatehouse()
    gates.gate_stairs()
    gates.descents(street)
    ramparts.walk(walk, GROUND, known)
    gates.lights(street, walk, street.near(*route.FOOT), route.GARDENS)
    upper.guards()
    upper.degrees()
    upper.nave()
    upper.choir()
    upper.cloister()
    upper.link()
    upper.refectory()
    lower.guests()
    lower.magdalene()
    lower.crypt()
    lower.martin()
    lower.ossuary()
    lower.stephen()
    lower.promenade()
    lower.through()
    lower.knights()
    lower.cellar()
    lower.almonry()
    rooms.closed()
    rooms.raised(OUT)
    group[0] = ""


def panels():
    """Where a closed room has a door to the open, the day comes in by it."""
    out = []
    for p, across, wide, high, low in ((church.church(-30.8, 0.0), church.NORTH, 2.1, 3.3, 80.0),
                                       (church.church(-21.1, 35.64), church.NORTH, 1.9, 2.8, 62.1),
                                       (gates.gate(36.5, -6.2), church.NORTH, 1.9, 2.9, 63.06),
                                       (gates.gate(49.45, 6.1), church.EAST, 2.3, 5.0, gates.YARD + 1.2),
                                       (church.church(7.05, 30.8), church.NORTH, 1.6, 2.8, 78.8),
                                       (church.church(-10.0, 20.3), church.EAST, 1.7, 2.9, 78.8)):
        a, b = p - across * wide / 2, p + across * wide / 2
        out.append(mesh_of("panel", [(*a, low), (*b, low), (*b, low + high), (*a, low + high)], [(0, 1, 2, 3)]))
    return out


# By night lamps are turned on the abbey from all round it, metres from its walls and over the trees that stand there; and two on
# its tower.
AWAY, OVER, HIGH = 25.0, 2.0, 76.0


def floods():
    """Where they stand, what they are turned on, how wide, and how strong."""
    middle = np.array((-30.0, 12.0))
    out = [((*at, 99.0), (-39.4, 10.2, up), 60, light.FLOOD) for at, up in (((-52.0, 2.0), 126.0), ((-26.0, 18.0), 128.0))]
    # (One on the terrace, for the church's west front.)
    out.append(((*church.church(-47.0, 2.0), 80.8), (*church.church(-30.7, 0.0), 88.0), 100, light.FLOOD / 4))
    for turn in np.arange(12) * math.pi / 6:
        d = np.array((math.cos(turn), math.sin(turn)))
        far = np.arange(0.0, 130.0)
        wall = far[SURFACE.at(*(middle + far[:, None] * d).T) > 72].max()
        at = middle + d * (wall + AWAY)
        near = np.arange(-4.0, 5.0)
        high = SURFACE.at(*np.meshgrid(at[0] + near, at[1] + near)).max() + OVER
        out.append(((*at, high), (*(middle + d * wall), HIGH), 110, light.FLOOD))
    return out


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    known = table()
    street = Street(known)
    end = len(street.at) - 1
    walk = ramparts.middle_of([known["walls"][name] for name in ("south", "east")], known["houses"])
    land.floors += [*gates.trodden(street), laid(street, 4, end)]
    put_up(known, street, walk)
    way = bridge.way()
    corners, sides = land.net(way)
    say("land", len(sides))
    things = {"land": mesh_of("land", corners, sides)}
    lots = {"land": land.paved(way)(*corners[:, :2].T)}
    for name, (at, own, lot, uv) in faces.items():
        bent = name.partition("@")[0] in ("vault", "boards") and group_of(name) not in SHELLS
        things[name], lots[name] = mesh_of(name, at, own, uv if bent else None), lot

    def those(*groups):
        return [thing for name, thing in things.items() if group_of(name) in groups]

    parts = route.legs(street, walk)
    doors = panels()
    if "--sketch" not in sys.argv:
        turned(things, those, parts, doors)
    kept(doors)
    for name, thing in things.items():
        finished(thing, lots[name])
    count = {}
    for name, thing in things.items():
        where = group_of(name)
        count[where] = count.get(where, 0) + len(thing.data.polygons)
    say("triangles", count)
    way, seen, places = found(parts, things)
    if "--sketch" in sys.argv:
        for name, thing in things.items():
            even = np.full(len(thing.data.vertices), 0.5)
            light.told(thing, even, even, even, 2 if group_of(name) in (*SHELLS, "street") else 3)
        way["light"] = [[0.5, 0.5]] * len(places)
    else:
        lit(things, lots, parts, way, places, known["trees"], doors)
    (OUT / "island.json").write_text(json.dumps(dict(way, seen=seen, trees=known["trees"])))
    written(things)


def kept(doors):
    """Writes the .blend that stays with these scripts: what stands there, before it is parted for the light into some ten times
    as many faces. `doors` only keep the light out while it is worked out: they are left out of it. And so is Blender's own
    window, whose file browser knows the home folder's path."""
    here = bpy.context.scene.collection.objects
    for door in doors:
        here.unlink(door)
    bpy.data.libraries.write(str(OUT / "island.blend"), {bpy.context.scene}, compress=True)
    for door in doors:
        here.link(door)


def turned(things, those, parts, doors):
    """Every face looks to the side that it is seen from: ./facing.py."""
    places, whose = route.even(parts)
    names = np.array([name for name, _, _ in parts])[whose]
    within = [name for name, thing in things.items() if group_of(name) not in (*SHELLS, "street", *UNDER_THE_SKY)]
    outside = [s for s in SHELLS if s != "plain"]
    open_ = np.isin(names, OUTSIDE)
    count = {}

    def turn(own, whole, eyes, light):
        for thing in own:
            if thing.name != "land":
                count[thing.name] = facing.faced(thing, whole, eyes, light(whole))

    turn(those(*SHELLS), facing.net_of(those(*SHELLS)), None, facing.sky_over)
    turn(those("street"), facing.net_of(those(*outside, "street")), facing.from_places(places[open_]), facing.sky_over)
    turn(those("degrees"), facing.net_of(those(*outside, "street", "degrees")), facing.from_places(places[np.isin(names, ("degrees", "house"))]), facing.sky_over)
    turn(those("cloister"), facing.net_of(those(*(s for s in outside if s != "round-cloister"), "cloister")),
         facing.from_places(places[np.isin(names, ("link", "cloister", "threshold"))]), facing.sky_over)
    # (From the stairs outside and from the passage to the cloister one would see the rooms' walls from behind.)
    rooms = places[~open_ & ~np.isin(names, ("degrees", "link", "cloister", "threshold"))]
    turn([things[name] for name in within if name.startswith(("abbey", "rubble", "paved"))],
         facing.net_of([*(things[name] for name in within), *those(*UNDER_THE_SKY), *doors]), facing.from_places(rooms), facing.room_about)
    say("turned", {name: many for name, many in count.items() if many})


def found(parts, things):
    """The way with its floor, what is wrong with it, and what is seen from it."""
    places, whose = route.even(parts)
    way = checked(places, whose, parts, things, say)
    say("way", len(way["route"]))
    seen = looked(way["route"], whose, parts, things, SHELLS, say)
    say("seen")
    return dict(way, whose=[int(k) for k in whose], parts=[name for name, _, _ in parts], gone=[sorted(gone) for _, gone, _ in parts], roofed=route.ROOFED, deep=route.DEEP,
                sights={name: [round(float(v), 2) for v in (*church.church(u, v), z)] for name, (u, v, z) in route.SIGHTS.items()}), seen, whose


def lit(things, lots, parts, way, whose, trees, doors):
    light.begin()
    lumps = crowns(trees)
    eyes = np.array(way["route"], float) + (0, 0, 1.6)
    names = [name for name, _, _ in parts]
    held = np.zeros((len(eyes), 2))

    def those(*groups):
        return [thing for name, thing in things.items() if group_of(name) in groups]

    def by(shown, wanted, parts_, floods=(), closed=False):
        groups = {group_of(thing.name) for thing in shown}
        own = [at for at in lamps if at[3] in groups]
        at = np.flatnonzero(np.isin([names[k] for k in whose], parts_)) if parts_ else np.array([], int)
        shown = [thing for thing in shown if not thing.name.startswith("lamp")]
        got, eyes_ = light.scene_lit([*shown, *(doors if closed else [lumps])], [t for t in wanted if not t.name.startswith("lamp")],
                                     eyes[at], own, floods, closed)
        if len(at):
            held[at] = eyes_
        for name, (sky, night) in got.items():
            light.told(things[name], sky, night, corners_lots(things[name]), 3 if closed or group_of(name) not in (*SHELLS, "street") else 2)

    def corners_lots(thing):
        given = np.empty(len(thing.data.vertices), "f")
        thing.data.attributes["lot"].data.foreach_get("value", given)
        return given

    outside = tuple(s for s in SHELLS if s != "plain")
    indoors = [t for t in things.values() if group_of(t.name) not in (*SHELLS, "street", *UNDER_THE_SKY)]
    by(those(*SHELLS), those(*(s for s in SHELLS if s not in ("", "church"))), (), floods())
    # (From the stairs inside one sees these two where the courts and the hall of the guards are gone.)
    by(those(*(s for s in SHELLS if s not in ("courts", "hall", "plain")), "degrees"), those("", "church"), (), floods())
    say("light on the island")
    by(those(*outside, "street"), those("street"), OUTSIDE)
    say("light in the street")
    by(those(*(s for s in outside if s not in ("courts", "house", "hall")), "street", "degrees"), those("degrees"), ("degrees", "house"))
    by(those(*(s for s in outside if s != "round-cloister"), "cloister"), those("cloister"), ("cloister",))
    by(indoors, [t for t in indoors if not t.name.startswith("glass")],
       [n for n in names if n not in (*OUTSIDE, "degrees", "house", "cloister")], (), True)
    for thing in things.values():
        if thing.name.startswith(("glass", "lamp")):
            n = len(thing.data.vertices)
            light.told(thing, np.ones(n), np.ones(n), corners_lots(thing), 2)
    say("light in the rooms")
    way["light"] = [[round(float(v), 4) for v in pair] for pair in held]
    for thing in (lumps, *doors):
        bpy.data.objects.remove(thing)


def written(things):
    for thing in things.values():
        thing.hide_render = False
    for file, own in (("island", lambda g: g in SHELLS), ("street", lambda g: g == "street"), ("rooms", lambda g: g not in (*SHELLS, "street"))):
        bpy.ops.object.select_all(action="DESELECT")
        for name, thing in things.items():
            thing.select_set(own(group_of(name)))
        bpy.ops.export_scene.gltf(
            filepath=str(OUT / f"{file}.glb"), use_selection=True, export_format="GLB", export_yup=True, export_normals=True,
            export_texcoords=file == "rooms", export_vertex_color="ACTIVE", export_all_vertex_colors=False)
    say("written")


main()
