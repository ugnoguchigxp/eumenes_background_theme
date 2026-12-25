"""How much light comes to each corner of the island and of the abbey's rooms (./build.py), and to the eyes of who goes
through them: from an even sky, straight and thrown back, and by night from the lamps."""
import math

import bpy
import numpy as np

# How much light each kind throws back while the light is worked out.
PALE = {"opening": 0.03, "land": 0.3, "slate": 0.22, "shingle": 0.24, "asphalt": 0.18, "trees": 0.12, "wood": 0.16, "steel": 0.1,
        "garden": 0.18, "setts": 0.3, "paved": 0.34, "boards": 0.24, "timber": 0.3, "vault": 0.48, "shaft": 0.46}
# The bridge stands in the open: its few corners lie where its steps meet, and would say too little of what is between.
OPEN = {"timber", "asphalt", "steel"}
# The rooms get theirs through their windows alone, whose panes shine while it is worked out: what is not quite closed
# between two walls lets none in.
SHINES = 1.0
# A lamp in a room or on a house, and one that is turned on the abbey from outside.
LAMP, FLOOD = 34.0, 9000.0


def stuffed(kind):
    stuff = bpy.data.materials.get(kind)
    if stuff:
        return stuff
    stuff = bpy.data.materials.new(kind)
    pale = PALE.get(kind, 0.42)
    stuff.use_nodes = True
    shader = stuff.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (pale, pale, pale, 1)
    shader.inputs["Roughness"].default_value = 1
    if kind in ("glass", "panel"):
        shader.inputs["Base Color"].default_value = (0, 0, 0, 1)
        shader.inputs["Emission Color"].default_value = (1, 1, 1, 1)
        shader.inputs["Emission Strength"].default_value = SHINES
    return stuff


def begin():
    scene = bpy.context.scene
    world = bpy.data.worlds.new("sky")
    scene.world = world
    world.use_nodes = True
    scene.render.engine = "CYCLES"
    wanted = bpy.context.preferences.addons["cycles"].preferences
    wanted.compute_device_type = "METAL"
    wanted.refresh_devices()
    for device in wanted.devices:
        device.use = device.type == "METAL"
    scene.cycles.device = "GPU"


def even_sky(strength):
    bpy.context.scene.world.node_tree.nodes["Background"].inputs[0].default_value = (strength, strength, strength, 1)


def baked(thing):
    """What light comes to its corners, and is thrown back by white there."""
    mesh = thing.data
    held = mesh.color_attributes.get("held") or mesh.color_attributes.new("held", "FLOAT_COLOR", "POINT")
    mesh.color_attributes.active_color = held
    bpy.ops.object.select_all(action="DESELECT")
    thing.select_set(True)
    bpy.context.view_layer.objects.active = thing
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, target="VERTEX_COLORS")
    light = np.empty(len(mesh.vertices) * 4, "f")
    held.data.foreach_get("color", light)
    return light.reshape(-1, 4)[:, 0].astype(float)


def healed(mesh, light):
    """Corners that lie in the ground or in a wall are dark, and would draw their darkness out over what is seen beside
    them: they take on what those have that they go to."""
    edges = np.empty(len(mesh.edges) * 2, "i")
    mesh.edges.foreach_get("vertices", edges)
    a, b = edges.reshape(-1, 2).T
    light = light.copy()
    for _ in range(3):
        most = light.copy()
        np.maximum.at(most, a, light[b])
        np.maximum.at(most, b, light[a])
        buried = light < 0.16 * most
        if not buried.any():
            break
        total, count = np.zeros(len(light)), np.zeros(len(light))
        for i, j in ((a, b), (b, a)):
            good = ~buried[j]
            np.add.at(total, i[good], light[j[good]])
            np.add.at(count, i[good], 1)
        fixed = buried & (count > 0)
        light[fixed] = 0.7 * total[fixed] / count[fixed]
    return light


def probes(places):
    """Small stones at the height of the eyes: what light comes to them from all sides."""
    corners, sides = [], []
    r = 0.02
    for x, y, z in places:
        first = len(corners)
        corners += [(x + r, y, z), (x - r, y, z), (x, y + r, z), (x, y - r, z), (x, y, z + r), (x, y, z - r)]
        sides += [tuple(first + k for k in side) for side in ((0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5))]
    mesh = bpy.data.meshes.new("eyes")
    mesh.from_pydata(corners, [], sides)
    for face in mesh.polygons:
        face.use_smooth = True
    mesh.materials.append(stuffed("eyes"))
    thing = bpy.data.objects.new("eyes", mesh)
    bpy.context.scene.collection.objects.link(thing)
    return thing


def lifted(at, sides):
    """The corners, each a little out from its faces and in towards their middles. In a hollow edge itself half of what is
    round it lies behind the next face."""
    a, b, c = (at[sides[:, k]] for k in range(3))
    facing = np.cross(b - a, c - a)
    middle = (a + b + c) / 3
    out, inward = np.zeros_like(at), np.zeros_like(at)
    for k in range(3):
        np.add.at(out, sides[:, k], facing)
        way = middle - at[sides[:, k]]
        far = np.linalg.norm(way, axis=1, keepdims=True)
        np.add.at(inward, sides[:, k], way / np.maximum(far, 1e-9) * np.minimum(far, 0.12))
    out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)
    many = np.maximum(np.bincount(sides.ravel(), minlength=len(at)), 1)[:, None]
    return at + out * 0.015 + inward / many * 0.6


def joined(things):
    """All of them as one, which casts nothing: so the light is worked out in one go. Also where each one's corners begin
    in it."""
    corners, sides, stuffs, whose, first = [], [], [], [], [0]
    for thing in things:
        mesh = thing.data
        at = np.empty(len(mesh.vertices) * 3, "f")
        mesh.vertices.foreach_get("co", at)
        own = np.empty(len(mesh.loops), "i")
        mesh.loops.foreach_get("vertex_index", own)
        corners.append(at.reshape(-1, 3))
        sides.append(own.reshape(-1, 3) + first[-1])
        stuffs.append(mesh.materials[0])
        whose.append(np.full(len(mesh.polygons), len(stuffs) - 1, "i"))
        first.append(first[-1] + len(at) // 3)
    mesh = bpy.data.meshes.new("joined")
    sides = np.concatenate(sides)
    mesh.from_pydata(lifted(np.concatenate(corners).astype(float), sides), [], sides)
    for stuff in stuffs:
        mesh.materials.append(stuff)
    mesh.polygons.foreach_set("material_index", np.concatenate(whose))
    mesh.polygons.foreach_set("use_smooth", np.ones(len(mesh.polygons), bool))
    mesh.update()
    thing = bpy.data.objects.new("joined", mesh)
    for kind in ("camera", "diffuse", "glossy", "transmission", "volume_scatter", "shadow"):
        setattr(thing, f"visible_{kind}", False)
    bpy.context.scene.collection.objects.link(thing)
    return thing, first


def lamp(at, power, toward=None, wide=0.0):
    data = bpy.data.lights.new("lamp", "SPOT" if toward is not None else "POINT")
    data.energy = power
    data.shadow_soft_size = 0.12 if toward is None else 0.8
    thing = bpy.data.objects.new("lamp", data)
    thing.location = at
    if toward is not None:
        from mathutils import Vector
        thing.rotation_euler = (Vector(toward) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
        data.spot_size, data.spot_blend = math.radians(wide), 0.7
    bpy.context.scene.collection.objects.link(thing)
    return thing


def scene_lit(shown, wanted, places, lamps, floods, closed):
    """Of each thing wanted, with what is `shown` round it: the sky's light and the lamps'; and the same for the places of
    the eyes."""
    scene = bpy.context.scene
    eyes = probes(places) if len(places) else None
    own = [*wanted, *([eyes] if eyes else [])]
    whole, first = joined(own)
    names = {whole.name, *(thing.name for thing in shown)}
    for thing in scene.objects:
        thing.hide_render = thing.name not in names
    scene.cycles.samples = 144 if closed else 64
    scene.cycles.diffuse_bounces = 5 if closed else 2
    scene.cycles.max_bounces = 6 if closed else 4
    out = {thing.name: [] for thing in own}
    lights = [*(lamp(at[:3], LAMP) for at in lamps), *(lamp(at, power, toward, wide) for at, toward, wide, power in floods)]
    for by_night in (False, True):
        for light in lights:
            light.hide_render = not by_night
        even_sky(0.0 if by_night or closed else 1.0)
        for kind in ("glass", "panel"):
            stuffed(kind).node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0.0 if by_night else SHINES
        found = baked(whole) if lights or not by_night else np.zeros(first[-1])
        for k, thing in enumerate(own):
            light_ = found[first[k]:first[k + 1]]
            if not by_night and not closed and thing.name.split("@")[0] in OPEN:
                facing = np.empty(len(thing.data.vertices) * 3, "f")
                thing.data.vertices.foreach_get("normal", facing)
                light_ = 0.65 + 0.35 * facing.reshape(-1, 3)[:, 2]
            out[thing.name].append(light_ if thing is eyes else healed(thing.data, light_))
    for light in [*lights, whole]:
        bpy.data.objects.remove(light)
    seen = np.stack([v.reshape(-1, 6).mean(1) for v in out.pop(eyes.name)], 1) if eyes else np.zeros((0, 2))
    if eyes:
        bpy.data.objects.remove(eyes)
    return out, seen


def told(thing, sky, lamps, lots, root):
    """Writes it down where the theme reads it: the root of the sky's light (red), of the lamps' (blue), the lot (green)."""
    mesh = thing.data
    held = mesh.color_attributes.get("held") or mesh.color_attributes.new("held", "FLOAT_COLOR", "POINT")
    mesh.color_attributes.active_color = held
    colour = np.stack([np.clip(sky, 0, 1) ** (1 / root), lots, np.clip(lamps, 0, 1) ** (1 / root), np.ones(len(sky))], 1)
    held.data.foreach_set("color", colour.astype("f").ravel())
