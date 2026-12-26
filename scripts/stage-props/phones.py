"""Parts of the telephones. Dimensions here and in mobiles and landlines are millimetres.
A face is drawn flat in xy with z out of the page. Turn it about x to put it on the front."""
from math import cos, pi, radians, sin
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

import kit
from kit import boxy, rounded

# sRGB, metal, roughness. The polished shells pick up long reflections along the rolled edges.
FINISH = {
    "berry": ((.59, .23, .315), .38, .24),
    "pearl": ((.837, .78, .767), .42, .3),
    "bakelite": ((.105, .112, .126), .09, .21),
    "vermilion": ((.75, .236, .188), .03, .26),
    "jade": ((.285, .59, .41), .03, .28),
    "mineral": ((.46, .71, .545), .03, .34),
    "shell": ((.865, .834, .758), .01, .39),
    "slate": ((.235, .26, .282), .10, .37),
    "seal": ((.066, .075, .089), 0, .53),
    "nickel": ((.72, .735, .74), .83, .26),
    "smoke": ((.295, .325, .342), .52, .29),
    "glass-black": ((.04, .059, .085), .12, .13),
    "titanium": ((.44, .54, .55), .72, .28),
    "frost": ((.54, .67, .66), .24, .37),
    "lens": ((.115, .201, .275), .28, .13),
    "led": ((.97, .415, .262), .01, .27),
    "lcd": ((.51, .575, .446), .16, .28),
}


def shift(x, y, z):
    return Matrix.Translation((x, y, z))


def turn(axis, degrees):
    return Matrix.Rotation(radians(degrees), 4, axis)


FRONT = turn("X", 90)


def artwork(u, v):
    """Top-left image coordinates. Leave a texel inside each edge so filtering misses the white swatch."""
    return (.005 + .99 * u, 1 - (.005 + .99 * v) * 8 / 9)


class Part(kit.Part):
    """The origin and axes stay with the part, e.g. at the spindle of a rotary dial."""

    def __init__(self, name, pose=None, smooth=42):
        super().__init__(name)
        self.pose = pose or Matrix()
        self.smooth = smooth

    def built(self):
        self.places = [p * .001 for p in self.places]
        obj = super().built(self.smooth)
        pose = self.pose.copy()
        pose.translation *= .001
        obj.matrix_world = pose
        return obj

    def panel(self, at, w, h, depth, radius, material, to=Matrix(), bevel=0, seg=3):
        """Centre of the back, width, height, thickness and corner radius."""
        rows = [(0, w, h), (depth, w, h)]
        if bevel:
            rows = [(0, w - bevel, h - bevel), (bevel / 2, w, h),
                    (depth - bevel, w, h), (depth, w - 2 * bevel, h - 2 * bevel)]
        self.add(*boxy(rows, r=radius, seg=seg), material, to @ Matrix.Translation(at))

    def spot(self, at, r, material, to=Matrix(), n=16):
        loop = [(r * cos(2 * pi * i / n), r * sin(2 * pi * i / n), 0) for i in range(n)]
        self.add(loop, [range(n)], material, to @ Matrix.Translation(at))

    def dash(self, at, w, h, material, to=Matrix(), r=None):
        # Leave a short flat between the arcs so that packing the GLB never merges their end points.
        loop = [(x, y, 0) for x, y in rounded(w, h, r or min(w, h) * .44, 2)]
        self.add(loop, [range(len(loop))], material, to @ Matrix.Translation(at))

    def mark(self, at, text, height, material, to=Matrix(), width=None):
        """Flat print from Blender's built-in typeface. Only its faces go into the file."""
        font = bpy.data.curves.new("legend", "FONT")
        font.resolution_u = 3
        font.body = text
        obj = bpy.data.objects.new("legend", font)
        mesh = obj.to_mesh()
        points = [v.co for v in mesh.vertices]
        lo, hi = (Vector([fn(p[i] for p in points) for i in range(3)]) for fn in (min, max))
        centre = (lo + hi) / 2
        scale = height / (hi.y - lo.y)
        sx = width / (hi.x - lo.x) if width else scale
        # Join the tips of the strokes that are closer than a step in the packed model.
        letters = bmesh.new()
        letters.from_mesh(mesh)
        bmesh.ops.remove_doubles(letters, verts=letters.verts[:], dist=.06 / min(sx, scale))
        letters.verts.index_update()
        self.add([((v.co.x - centre.x) * sx, (v.co.y - centre.y) * scale, 0) for v in letters.verts],
                 [[v.index for v in face.verts] for face in letters.faces], material, to @ Matrix.Translation(at))
        letters.free()
        obj.to_mesh_clear()
        bpy.data.objects.remove(obj)
        bpy.data.curves.remove(font)


def keypad(p, to, dx, dy, width, height, depth, material):
    for i, digit in enumerate("123456789*0#"):
        at = to @ shift(dx * (i % 3 - 1), dy * (1.5 - i // 3), 0)
        p.panel((0, 0, 0), width, height, depth, height * .2, material, at, depth * .22, 2)
        p.mark((0, 0, depth + .13), digit, height * (.46 if digit == "*" else .58), "seal", at)


def built(name, make, web):
    kit.fresh()
    kit.STUFFS.update({key: (rgb, metal) for key, (rgb, metal, _) in FINISH.items()})
    work = sys.argv[sys.argv.index("--") + 1]
    image = os.path.join(work, name + ".webp")
    if name in ("first-iphone", "smartphone", "flip-phone"):
        kit.picture("print", image)
    objects = [part.built() for part in make()]
    kit.opened(objects, far=.018, rays=32, least=.72)
    for material in bpy.data.materials:
        bsdf = material.node_tree.nodes["Principled BSDF"]
        material.diffuse_color = bsdf.inputs["Base Color"].default_value
        if material.name in FINISH:
            bsdf.inputs["Roughness"].default_value = FINISH[material.name][2]
    # The cord and the battery take up room too. Centre the full footprint on the stage mark.
    points = [ob.matrix_world @ v.co for ob in objects for v in ob.data.vertices]
    lo, hi = (Vector([fn(p[i] for p in points) for i in range(3)]) for fn in (min, max))
    for ob in objects:
        ob.location -= Vector(((hi.x + lo.x) / 2, (hi.y + lo.y) / 2, lo.z))
    # A folding display has its own origin on the hinge, in both editions.
    for ob in objects:
        if ob.name == "lid":
            ob.lock_location = (True, True, True)
            ob.lock_rotation = (False, True, True)
            ob.lock_scale = (True, True, True)
            for frame, angle in [(1, 90), (13, -70), (21, -70), (33, 90)]:
                ob.rotation_euler.x = radians(angle)
                ob.keyframe_insert(data_path="rotation_euler", index=0, frame=frame)
            scene = bpy.context.scene
            scene.frame_end = 33
            scene.frame_set(13)
    high = hi.z - lo.z
    if name == "flip-phone":
        high *= 1.85
    # Open each source at the scale of the object.
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active
            view.shading.color_type = "MATERIAL"
            view.clip_start = .0005
            region = view.region_3d
            region.view_distance = high * 2.35
            region.view_location = (0, 0, high * .48)
            region.view_rotation = Vector((.4, -1, .48)).to_track_quat("Z", "Y")
    kit.saved(name, objects, name)
    kit.fresh()
    web(image)
    kit.exported(name)
