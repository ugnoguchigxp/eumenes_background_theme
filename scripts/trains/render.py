# Renders the trial OBJ files in verification-reports/trains side by side: one view from the front
# quarter, one from the side. Run it through scripts/blender.ts, never Blender directly.
import math
import os
import sys

import bpy

work = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "verification-reports", "trains")
names = ["steam", "tgv", "shinkansen", "zairai", "metro"]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
trains = []
for i, name in enumerate(names):
    before = set(bpy.data.objects)
    bpy.ops.wm.obj_import(filepath=os.path.join(work, name + ".obj"))
    group = list(set(bpy.data.objects) - before)
    trains.append(group)
    for obj in group:
        obj.location.x = (i - 2) * 8.0
        # The OBJ is y-up with its front at +z; Blender is z-up, so turn it about x.
        obj.rotation_euler = (math.radians(90), 0, 0)

def add(kind, name, **kw):
    if kind == "LIGHT":
        data = bpy.data.lights.new(name, "SUN")
        obj = bpy.data.objects.new(name, data)
    else:
        data = bpy.data.cameras.new(name)
        obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    for key, value in kw.items():
        setattr(obj, key, value)
    return obj

sun = add("LIGHT", "sun", location=(18, 30, 12), rotation_euler=(math.radians(55), 0, math.radians(35)))
sun.data.energy = 3.0
sun.data.angle = math.radians(8)
world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.72, 0.74, 0.76, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.7
mesh = bpy.data.meshes.new("ground")
ground = bpy.data.objects.new("ground", mesh)
bpy.context.collection.objects.link(ground)
mesh.from_pydata([(-42, -24, 0), (42, -24, 0), (42, 24, 0), (-42, 24, 0)], [], [[0, 1, 2, 3]])
mat = bpy.data.materials.new("ground")
mat.diffuse_color = (0.55, 0.56, 0.55, 1)
ground.data.materials.append(mat)

scene.render.engine = "BLENDER_WORKBENCH"
scene.display.shading.light = "STUDIO"
scene.display.shading.color_type = "MATERIAL"
scene.display.shading.show_cavity = True
scene.render.resolution_x = 2000
scene.render.resolution_y = 900
camera = add("CAMERA", "camera")
scene.camera = camera
for label, place, look, lens in [
    ("perspective", (34, -38, 18), (0, 0, 2), 48),
    ("side", (86, 0, 14), (0, 0, 12), 50),
]:
    if label == "side":
        # Profiles stack in height here, as in an elevation drawing, so all five can be compared.
        for i, group in enumerate(trains):
            for obj in group:
                obj.location.x, obj.location.z = 0, i * 5.5
    camera.location = place
    direction = tuple(look[k] - place[k] for k in range(3))
    # Point the camera at the middle train: Blender cameras look down -z.
    import mathutils
    camera.rotation_mode = "QUATERNION"
    camera.rotation_quaternion = mathutils.Vector(direction).to_track_quat("-Z", "Y")
    camera.data.lens = lens
    scene.render.filepath = os.path.join(work, "trains-" + label + ".png")
    bpy.ops.render.render(write_still=True)
    print("[trains] rendered", label)
