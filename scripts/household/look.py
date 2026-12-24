"""Takes the pictures of the household's files. Run by look.ts: -- <job.json>

It opens the finished .glb files, not the originals, in an empty scene, measures them there, gives each of their
materials the finer look that ./stuff.py has under its name, and sets them down in a plain room with a window. A face
that is seen from behind is red on the sheets (`sheet`), so that a hole or a face turned round shows.
"""
import json
import math
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import kit  # noqa: E402
import stuff  # noqa: E402

job = json.loads(Path(sys.argv[sys.argv.index("--") + 1]).read_text())
MM = 0.001


def surface(name, rgb, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    draw = stuff.Draw(m.node_tree)
    draw.body, draw.rough = draw.nodes["Principled BSDF"], rough
    draw.colour = (*[stuff.linear(c) for c in rgb], 1)
    draw.body.inputs["Base Color"].default_value = draw.colour
    draw.body.inputs["Roughness"].default_value = rough
    return m, draw


def wood(name, rgb, board):
    m, draw = surface(name, rgb, 0.42)
    at = draw.place()
    s = draw.node("SeparateXYZ")
    draw.link(at, s.inputs[0])
    plank = draw.math("FLOOR", draw.math("DIVIDE", s.outputs[1], board))
    moved = draw.node("CombineXYZ")
    draw.link(draw.math("MULTIPLY", draw.math("ADD", s.outputs[0], draw.math("MULTIPLY", plank, 731.0)), 0.035), moved.inputs[0])
    draw.link(s.outputs[1], moved.inputs[1])
    draw.link(draw.math("MULTIPLY", plank, 57.0), moved.inputs[2])
    grain = draw.noise(moved.outputs[0], 7.0, 6, 0.65)
    pores = draw.noise(draw.scaled(moved.outputs[0], (1.4, 1, 1)), 0.8, 2)
    tone = draw.math("ADD", draw.math("MULTIPLY", grain, 0.75), draw.math("MULTIPLY", pores, 0.25))
    seam = draw.math("LESS_THAN", draw.math("ABSOLUTE", draw.math("SUBTRACT", draw.math("FRACT", draw.math("DIVIDE", s.outputs[1], board)), 0.5)), 0.5 - 0.5 / board)
    draw.shaded(draw.math("MULTIPLY", tone, draw.math("ADD", draw.math("MULTIPLY", seam, 0.6), 0.4)), 0.35, 1.5)
    draw.bump(tone, 0.12)
    return m


def tile():
    m, draw = surface("tile", (176, 176, 172), 0.3)
    s = draw.node("SeparateXYZ")
    draw.link(draw.place(), s.inputs[0])
    lines = [draw.math("LESS_THAN", draw.math("ABSOLUTE", draw.math("SUBTRACT", draw.math("FRACT", draw.math("DIVIDE", draw.math("ADD", out, 95), 300)), 0.5)), 0.4955) for out in s.outputs[:2]]
    h = draw.math("MULTIPLY", *lines)
    draw.shaded(draw.math("MULTIPLY", h, draw.math("ADD", 0.8, draw.math("MULTIPLY", draw.noise(draw.place(), 40, 4), 0.35))), 0.55, 1.0)
    draw.bump(h, 1.2)
    return m


def stone():
    m, draw = surface("counter", (214, 210, 203), 0.32)
    draw.shaded(draw.noise(draw.place(), 1.4, 3), 0.9, 1.05)
    return m


GROUNDS = {
    "counter": stone,
    "tile": tile,
    "floor": lambda: wood("floor", (176, 148, 116), 90),
    "table": lambda: wood("table", (168, 136, 100), 4000),
}


def slab(name, at, size, material):
    mesh = bpy.data.meshes.new(name)
    x, y, z = (s / 2 for s in size)
    mesh.from_pydata([(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)], [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
    mesh.materials.append(material)
    o = bpy.data.objects.new(name, mesh)
    o.location = at
    bpy.context.scene.collection.objects.link(o)
    return o


def outside(ground, turn):
    """No room: a wide ground under a pale sky, for what is a room itself or stands in the garden."""
    scene = bpy.context.scene
    slab("ground", (0, 0, -0.01), (14, 14, 0.02), GROUNDS[ground]())
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.data.angle, sun.data.color = 2.6, math.radians(4), (1, 0.94, 0.85)
    sun.rotation_euler = (Matrix.Rotation(math.radians(turn), 3, "Z") @ Vector((0.5, 1, -0.95))).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(sun)
    world = bpy.data.worlds.new("sky")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.72, 0.8, 0.88, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.85
    scene.world = world


def room(ground, turn):
    """A room of 3.4 m with a window; the thing stands at its middle, which is as high as its ground is."""
    scene = bpy.context.scene
    wall, _ = surface("wall", (206, 202, 195), 0.9)
    wide, high, base = 3.4, 2.4, -0.7 if ground in ("counter", "table") else -0.02
    # (The room is turned and its ground is not: a floor reaches the walls either way.)
    made = [slab("ground", (0, 0, -0.01), (1.5, 0.9, 0.02) if base < -0.1 else (1.5 * wide, 1.5 * wide, 0.02), GROUNDS[ground]())]
    if base < -0.1:
        made.append(slab("below", (0, 0, base), (wide, wide, 0.02), GROUNDS["floor"]()))
    top = base + high
    made += [slab("ceiling", (0, 0, top), (wide, wide, 0.05), wall), slab("side", (-wide / 2, 0, base + high / 2), (0.05, wide, high), wall), slab("near", (0, -wide / 2, base + high / 2), (wide, 0.05, high), wall), slab("side2", (wide / 2, 0, base + high / 2), (0.05, wide, high), wall)]
    # The window is in the wall at the far side.
    lo, hi, half = 0.18, 1.35, 1.1
    y = wide / 2
    made += [slab("under", (0, y, (base + lo) / 2), (wide, 0.08, lo - base), wall), slab("over", (0, y, (hi + top) / 2), (wide, 0.08, top - hi), wall)]
    made += [slab("left", (-(half + wide / 2) / 2, y, (lo + hi) / 2), (wide / 2 - half, 0.08, hi - lo), wall), slab("right", ((half + wide / 2) / 2, y, (lo + hi) / 2), (wide / 2 - half, 0.08, hi - lo), wall)]
    frame, _ = surface("frame", (92, 90, 88), 0.5)
    made += [slab("bar", (0, y, (lo + hi) / 2), (0.05, 0.05, hi - lo), frame), slab("bar2", (0, y, hi - 0.02), (2 * half, 0.05, 0.05), frame), slab("bar3", (0, y, lo + 0.02), (2 * half, 0.05, 0.05), frame)]
    leaves, draw = surface("leaves", (120, 140, 96), 1)
    glow = draw.node("Emission")
    ramp = draw.node("ValToRGB")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.38, (0.05, 0.085, 0.03, 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.62, (0.85, 0.95, 0.9, 1)
    draw.link(draw.noise(draw.place(), 420, 5, 0.62), ramp.inputs[0])
    draw.link(ramp.outputs[0], glow.inputs[0])
    glow.inputs[1].default_value = 5
    draw.link(glow.outputs[0], draw.nodes["Material Output"].inputs[0])
    made.append(slab("garden", (0, y + 2.2, 0.8), (7, 0.02, 4.5), leaves))
    pivot = bpy.data.objects.new("room", None)
    scene.collection.objects.link(pivot)
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.data.angle, sun.data.color = 5.5, math.radians(1.2), (1, 0.93, 0.83)
    sun.rotation_euler = Vector((-0.42, -1, -0.62)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(sun)
    sky = bpy.data.objects.new("sky", bpy.data.lights.new("sky", "AREA"))
    sky.data.shape, sky.data.size, sky.data.size_y, sky.data.energy, sky.data.color = "RECTANGLE", 2 * half, hi - lo, 34, (0.86, 0.94, 1)
    sky.location, sky.rotation_euler = (0, y + 0.1, (lo + hi) / 2), Vector((0, -1, -0.15)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(sky)
    fill = bpy.data.objects.new("fill", bpy.data.lights.new("fill", "AREA"))
    fill.data.size, fill.data.energy, fill.data.color = 2.4, 16, (1, 0.96, 0.9)
    fill.location = (0, -0.3, top - 0.08)
    scene.collection.objects.link(fill)
    for o in [*made, sun, sky, fill]:
        if o.name != "ground":
            o.parent = pivot
    pivot.rotation_euler.z = math.radians(turn)


def measured(objects):
    graph = bpy.context.evaluated_depsgraph_get()
    low, high = [math.inf] * 3, [-math.inf] * 3
    for o in objects:
        if o.type != "MESH":
            continue
        shown = o.evaluated_get(graph)
        for v in shown.data.vertices:
            for k, c in enumerate(shown.matrix_world @ v.co):
                low[k], high[k] = min(low[k], c / MM), max(high[k], c / MM)
    return [round(v, 2) for v in (*low, *high)]


def in_metres(objects):
    """A file's corners are counted in small steps, and its objects' scale makes metres of them. Here the meshes
    themselves are made that large, for what ./stuff.py draws goes by the place on the mesh."""
    steps = {}
    for o in objects:
        if o.type != "MESH":
            continue
        if o.data not in steps:
            steps[o.data] = abs(o.matrix_world.to_scale().x)
            o.data.transform(Matrix.Scale(steps[o.data], 4))
        size = steps[o.data]
        o.matrix_basis = o.matrix_basis @ Matrix.Scale(1 / size, 4)
        for child in o.children:
            child.matrix_parent_inverse = Matrix.Scale(size, 4) @ child.matrix_parent_inverse
    bpy.context.view_layer.update()


def set_down(path, at=(0, 0, 0), turn=0, tilt=None, only=None, move=None, backs=False):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    in_metres(new)
    for o in new:
        name = o.name.split(".")[0]
        if only and o.type == "MESH" and not any(name.startswith(n) for n in only):
            o.hide_render = True
        if move and name in move:
            o.matrix_world = Matrix.Translation(Vector(move[name][:3]) * MM) @ Matrix.Rotation(math.radians(move[name][3]), 4, "Z") @ o.matrix_world
        if o.type == "MESH":
            for slot in o.material_slots:
                slot.material = drawn(slot.material.name.split(".")[0], backs)
    root = bpy.data.objects.new("set", None)
    bpy.context.scene.collection.objects.link(root)
    for o in new:
        if o.parent is None:
            o.parent = root
    root.matrix_world = Matrix.Translation(Vector(at) * MM) @ Matrix.Rotation(math.radians(turn), 4, "Z") @ (Matrix.Rotation(math.radians(tilt[3]), 4, Vector(tilt[:3])) if tilt else Matrix())
    return new


red = {}


def drawn(name, backs):
    m = stuff.material(name)
    if not backs or name in stuff.THIN or name in stuff.CLEAR:
        return m
    if name not in red:
        red[name] = m = m.copy()
        m.use_backface_culling = False
        tree = m.node_tree
        out = tree.nodes["Material Output"]
        was = out.inputs[0].links[0].from_socket
        glow, both, side = (tree.nodes.new("ShaderNode" + kind) for kind in ("Emission", "MixShader", "NewGeometry"))
        glow.inputs[0].default_value = (1, 0, 0, 1)
        tree.links.new(side.outputs["Backfacing"], both.inputs[0])
        tree.links.new(was, both.inputs[1])
        tree.links.new(glow.outputs[0], both.inputs[2])
        tree.links.new(both.outputs[0], out.inputs[0])
    return red[name]


def fresh():
    kit.cleared()
    red.clear()
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    # (Kernels made for each scene of its own take longer than all of its picture.)
    prefs.kernel_optimization_level = "OFF"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type == "METAL"
    c = scene.cycles
    c.device, c.samples, c.use_adaptive_sampling, c.adaptive_threshold = "GPU", job.get("samples", 96), True, 0.02
    c.use_denoising, c.denoiser, c.max_bounces, c.sample_clamp_indirect = True, "OPENIMAGEDENOISE", 7, 6
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.render.image_settings.file_format = "PNG" if job["boards"] else "WEBP"
    scene.render.image_settings.quality = 88
    world = bpy.data.worlds.new("world")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.5, 0.55, 0.6, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.25
    scene.world = world
    return scene


def quick(scene):
    """Eevee is ready to draw in a second, Cycles after half a minute."""
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = 24
    scene.eevee.use_raytracing = True


def camera(eye, to, angle, blur=None):
    data = bpy.data.cameras.new("eye")
    data.sensor_fit = "VERTICAL"
    data.angle = math.radians(angle)
    data.clip_start, data.clip_end = 0.002, 30
    o = bpy.data.objects.new("eye", data)
    o.location = Vector(eye) * MM
    o.rotation_euler = (Vector(to) - Vector(eye)).to_track_quat("-Z", "Y").to_euler()
    if blur:
        data.dof.use_dof, data.dof.focus_distance, data.dof.aperture_fstop = True, blur[0] * MM, blur[1]
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o


SIDES = ((35, 28), (215, 28), (0, 1.5), (90, 1.5), (0, 90), (20, -55), (-50, 14), (125, 50))


def boards(wanted, out):
    """All the sheets in one picture, one above another: each thing from eight sides. The things are turned, and
    not the eye, and drawn alike in size. (To begin a picture takes far longer than to draw it.)"""
    scene = fresh()
    found = {}
    for row, one in enumerate(wanted):
        objects = set_down(one["file"], backs=True)
        bpy.context.view_layer.update()
        box = measured(objects)
        found[Path(one["file"]).stem] = {"box": box, "names": sorted(o.name for o in objects)}
        middle = Vector([(box[k] + box[k + 3]) / 2 * MM for k in range(3)])
        size = 1 / ((Vector(box[3:]) - Vector(box[:3])).length * MM * 1.28)
        held = bpy.data.collections.new("held")
        for o in [*objects, objects[0].parent if objects[0].parent and objects[0].parent.name.startswith("set") else None]:
            if o:
                for c in list(o.users_collection):
                    c.objects.unlink(o)
                held.objects.link(o)
        for i, (turn, up) in enumerate(SIDES):
            copy = bpy.data.objects.new("side", None)
            copy.instance_type, copy.instance_collection = "COLLECTION", held
            scene.collection.objects.link(copy)
            at = Vector((i % 4 - 1.5, 0, (0.5 - i // 4) * 0.8 - row * 1.6))
            copy.matrix_world = Matrix.Translation(at) @ Matrix.Rotation(math.radians(up), 4, "X") @ Matrix.Rotation(math.radians(-turn), 4, "Z") @ Matrix.Scale(size, 4) @ Matrix.Translation(-middle)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.9
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.data.angle = 3.2, 0.35
    sun.rotation_euler = Vector((0.55, 0.8, -0.75)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(sun)
    quick(scene)
    eye = bpy.data.cameras.new("eye")
    rows = len(wanted)
    eye.type, eye.sensor_fit, eye.ortho_scale, eye.clip_start, eye.clip_end = "ORTHO", "HORIZONTAL", 4, 0.01, 40
    o = bpy.data.objects.new("eye", eye)
    o.location, o.rotation_euler = (0, -12, -(rows - 1) * 0.8), (math.pi / 2, 0, 0)
    scene.collection.objects.link(o)
    scene.camera = o
    scene.render.resolution_x, scene.render.resolution_y = 2000, 800 * rows
    scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    return found


if job["boards"]:
    sizes = {}
    for sheet in job["boards"]:
        sizes |= boards(sheet["things"], sheet["out"])
    Path(job["sizes"]).write_text(json.dumps(sizes))
for shot in job["shots"]:
    scene = fresh()
    if job["draft"]:
        quick(scene)
    scene.view_settings.exposure = shot.get("bright", 0)
    (outside if shot.get("open") else room)(shot["ground"], shot.get("light", 0))
    bpy.data.objects["ground"].location.z -= shot.get("sunk", 0) * MM
    for k, (at, size) in enumerate(shot.get("props", [])):
        slab(f"prop{k}", [v * MM for v in at], [v * MM for v in size], wood(f"prop{k}", (150, 116, 82), 4000))
    for one in shot["things"]:
        set_down(one["file"], **{k: v for k, v in one.items() if k != "file"})
    scene.render.resolution_x, scene.render.resolution_y = shot["pixels"]
    for view in shot["views"]:
        camera(view["eye"], view["to"], view.get("angle", 54), view.get("blur"))
        scene.render.filepath = view["out"]
        bpy.ops.render.render(write_still=True)
