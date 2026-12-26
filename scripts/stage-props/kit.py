"""What the props of the theatre are built with in Blender: shapes out of rings and lines, stuffs by their names, and
how open each corner lies. Metres; the foot is at z = 0, and -y looks at those who watch: whoever holds the thing stands
on the side of +y, their left hand on the side of +x."""
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

# Colours as a page writes them (0 to 1), greyed as all of this repository is; how much of a metal each is.
STUFFS = {
    "gold": ((0.78, 0.61, 0.31), 1.0),
    "gold-deep": ((0.52, 0.37, 0.18), 1.0),
    "silver": ((0.75, 0.76, 0.78), 1.0),
    "silver-deep": ((0.45, 0.46, 0.50), 1.0),
    "lead": ((0.40, 0.41, 0.44), 0.5),
    "lead-deep": ((0.27, 0.28, 0.31), 0.5),
    "brass": ((0.70, 0.56, 0.32), 1.0),
    "iron": ((0.33, 0.33, 0.36), 0.7),
    "steel": ((0.66, 0.68, 0.71), 1.0),
    "velvet-wine": ((0.44, 0.17, 0.21), 0.0),
    "velvet-navy": ((0.22, 0.27, 0.40), 0.0),
    "velvet-moss": ((0.31, 0.35, 0.27), 0.0),
    "cloth-dark": ((0.22, 0.24, 0.25), 0.0),
    "stone": ((0.68, 0.64, 0.55), 0.0),
    "garnet": ((0.50, 0.15, 0.18), 0.6),
    "bone": ((0.87, 0.81, 0.68), 0.0),
    "teeth": ((0.91, 0.87, 0.77), 0.0),
    "hollow": ((0.17, 0.13, 0.12), 0.0),
    "paper": ((0.90, 0.85, 0.72), 0.0),
    "ribbon": ((0.52, 0.18, 0.21), 0.0),
    "walnut": ((0.43, 0.29, 0.20), 0.0),
    "pine": ((0.66, 0.50, 0.33), 0.0),
    "back": ((0.40, 0.33, 0.25), 0.0),
    "copper": ((0.62, 0.42, 0.32), 1.0),
    "rubber": ((0.24, 0.25, 0.25), 0.0),
    "strap": ((0.55, 0.47, 0.34), 0.0),
    "olive": ((0.44, 0.45, 0.34), 0.0),
    "glass": ((0.72, 0.77, 0.76), 0.6),
    "ink": ((0.25, 0.25, 0.29), 0.0),
    "amber": ((0.74, 0.51, 0.27), 0.4),
    "roast": ((0.58, 0.36, 0.23), 0.0),
    "roast-deep": ((0.36, 0.24, 0.18), 0.0),
    "salmon": ((0.79, 0.54, 0.44), 0.0),
    "scales": ((0.55, 0.59, 0.61), 0.0),
    "leaf": ((0.40, 0.48, 0.33), 0.0),
    "snake": ((0.40, 0.46, 0.37), 0.0),
    "snake-deep": ((0.27, 0.33, 0.29), 0.0),
    "belly": ((0.76, 0.69, 0.52), 0.0),
    "lantern": ((0.70, 0.28, 0.21), 0.0),
    "blush": ((0.76, 0.46, 0.41), 0.0),
    "flesh": ((0.62, 0.34, 0.33), 0.0),
    "bamboo": ((0.63, 0.59, 0.41), 0.0),
    "lacquer-red": ((0.54, 0.21, 0.18), 0.0),
    "lacquer-rose": ((0.68, 0.32, 0.35), 0.0),
    "lamp-pale": ((0.93, 0.86, 0.64), 0.0),
    "enamel-white": ((0.90, 0.89, 0.84), 0.0),
    "enamel-cream": ((0.83, 0.79, 0.68), 0.0),
    "enamel-shade": ((0.60, 0.57, 0.50), 0.0),
    "enamel-grey": ((0.58, 0.60, 0.59), 0.0),
    "enamel-navy": ((0.24, 0.29, 0.41), 0.0),
    "enamel-green": ((0.33, 0.43, 0.38), 0.0),
    "enamel-teal": ((0.34, 0.49, 0.51), 0.0),
    "enamel-rust": ((0.63, 0.41, 0.31), 0.0),
    "asphalt": ((0.40, 0.41, 0.44), 0.0),
    "sand": ((0.70, 0.60, 0.45), 0.0),
    "sand-deep": ((0.40, 0.31, 0.23), 0.0),
    # What gives light by itself (src/props/cel.ts).
    "glow-slate": ((0.27, 0.32, 0.42), 0.0),
    "glow-copper": ((0.42, 0.26, 0.22), 0.0),
    "glow-pale": ((0.62, 0.58, 0.50), 0.0),
    "glow-lit": ((1.0, 0.90, 0.62), 0.0),
    # Whose colours are on their corners (`mixed`).
    "mixed": ((1.0, 1.0, 1.0), 0.0),
    "metal": ((1.0, 1.0, 1.0), 1.0),
    # Left plain: src/props/modelled/livery.ts paints them.
    "paint-body": ((0.88, 0.88, 0.86), 0.0),
    "paint-fin": ((0.88, 0.88, 0.86), 0.0),
    "paint-tips": ((0.88, 0.88, 0.86), 0.0),
    "paint-engine": ((0.88, 0.88, 0.86), 0.0),
    "wing": ((0.70, 0.71, 0.72), 0.0),
}


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def stuff(name):
    known = bpy.data.materials.get(name)
    if known:
        return known
    (r, g, b), metal = STUFFS[name]
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    seen = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in (r, g, b)]
    bsdf = made.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*seen, 1)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = 0.4 if metal else 0.9
    made.diffuse_color = (r, g, b, 1)
    return made


def picture(name, file):
    """A stuff that is a picture."""
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    nodes, links = made.node_tree.nodes, made.node_tree.links
    image = nodes.new("ShaderNodeTexImage")
    image.image = bpy.data.images.load(file)
    image.image.pack()
    bsdf = nodes["Principled BSDF"]
    links.new(image.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Metallic"].default_value = 0
    return made


class Part:
    """All of a thing that moves as one: `still`, or what turns on a joint."""

    def __init__(self, name):
        self.name = name
        self.places, self.faces, self.stuffs, self.uvs = [], [], [], {}

    def add(self, places, faces, of, to=None, uv=None):
        first = len(self.places)
        to = to or Matrix()
        # (Turned inside out by a mirror, it is turned back.)
        flip = to.determinant() < 0
        self.places += [to @ Vector(p) for p in places]
        for face in faces:
            ids = [first + i for i in face]
            if uv:
                self.uvs[len(self.faces)] = [uv[i] for i in (reversed(face) if flip else face)]
            self.faces.append(ids[::-1] if flip else ids)
            self.stuffs.append(of)

    def built(self, angle=40):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.places, [], self.faces)
        names = list(dict.fromkeys(self.stuffs))
        for name in names:
            mesh.materials.append(stuff(name) if name in STUFFS else bpy.data.materials[name])
        for face, name in zip(mesh.polygons, self.stuffs):
            face.material_index = names.index(name)
        if self.uvs:
            layer = mesh.uv_layers.new(name="UVMap")
            # (A new one has a square on each face: what has no place on a picture would come apart at all its corners.)
            layer.data.foreach_set("uv", [0.0] * (2 * len(layer.data)))
            for i, places in self.uvs.items():
                for loop, uv in zip(mesh.polygons[i].loop_indices, places):
                    layer.data[loop].uv = uv
        mesh.validate()
        mesh.shade_smooth()
        mesh.set_sharp_from_angle(angle=math.radians(angle))
        made = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(made)
        return made


# --- shapes: each gives places and faces, seen from outside ---


def rounded(w, d, r, seg=4):
    """A rectangle with round corners, seen from above, against the clock."""
    r = max(1e-4, min(r, w / 2 - 1e-4, d / 2 - 1e-4))
    out = []
    for cx, cy, start in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(seg + 1):
            a = math.radians(start + (90 * i / seg if seg else 45))
            out.append((cx * (w / 2 - r) + r * math.cos(a), cy * (d / 2 - r) + r * math.sin(a)))
    return out


def rings(loops, low=True, high=True):
    """Loops of as many places each, one over the other. `loops`: lists of (x, y, z)."""
    n = len(loops[0])
    places = [p for loop in loops for p in loop]
    faces = []
    for k in range(len(loops) - 1):
        for i in range(n):
            j = (i + 1) % n
            faces.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    if low:
        faces.append(tuple(reversed(range(n))))
    if high:
        faces.append(tuple(range((len(loops) - 1) * n, len(loops) * n)))
    return places, faces


def boxy(rows, r=0.02, seg=4, low=True, high=True):
    """Rounded boxes on top of each other: rows of (z, wide, deep)."""
    loops = []
    for z, w, d in rows:
        loop = rounded(w, d, min(r, w / 2.2, d / 2.2), seg)
        loops.append([(x, y, z) for x, y in loop])
    return rings(loops, low, high)


def lathe(rows, n=16, low=True, high=True):
    """Turned: rows of (radius, z), from its foot up."""
    return rings(
        [[(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for i in range(n)] for r, z in rows],
        low,
        high,
    )


def block(size, at=(0, 0, 0), bevel=0.0):
    """A box about `at`, its edges taken off."""
    x, y, z = size
    b = min(bevel, z / 2.5)
    rows = [(-z / 2, x - 2 * b, y - 2 * b), (-z / 2 + b, x, y), (z / 2 - b, x, y), (z / 2, x - 2 * b, y - 2 * b)]
    if not b:
        rows = [rows[0], rows[3]]
    places, faces = boxy(rows, r=max(b, 1e-4), seg=1 if b else 0)
    return [(p[0] + at[0], p[1] + at[1], p[2] + at[2]) for p in places], faces


def ball(r, at=(0, 0, 0), scale=(1, 1, 1), n=8, m=5):
    rows = [(r * math.sin(math.pi * k / m), -r * math.cos(math.pi * k / m)) for k in range(1, m)]
    places, faces = lathe(rows, n, False, False)
    first, last = len(places), len(places) + 1
    places += [(0, 0, -r), (0, 0, r)]
    top = (m - 2) * n
    for i in range(n):
        j = (i + 1) % n
        faces += [(first, j, i), (last, top + i, top + j)]
    return [(p[0] * scale[0] + at[0], p[1] * scale[1] + at[1], p[2] * scale[2] + at[2]) for p in places], faces


def tube(line, r, n=6, closed=False):
    """A round rod along a line; `r`: one radius, or one for each place."""
    line = [Vector(p) for p in line]
    count = len(line)
    radii = r if isinstance(r, (list, tuple)) else [r] * count
    loops, side = [], None
    for i, at in enumerate(line):
        before = line[(i - 1) % count] if closed or i else at
        after = line[(i + 1) % count] if closed or i < count - 1 else at
        way = (after - before).normalized()
        if side is None:
            side = way.orthogonal().normalized()
        side = (side - way * side.dot(way)).normalized()
        up = way.cross(side)
        loops.append([at + radii[i] * (side * math.cos(2 * math.pi * k / n) + up * math.sin(2 * math.pi * k / n)) for k in range(n)])
    if closed:
        places, faces = rings(loops, False, False)
        last = (count - 1) * n
        # (The frame may have turned on its way round: the last loop goes on to the nearest place of the first.)
        turn = min(range(n), key=lambda k: (loops[0][k] - loops[-1][0]).length)
        faces += [(last + i, last + (i + 1) % n, (i + 1 + turn) % n, (i + turn) % n) for i in range(n)]
        return places, faces
    return rings(loops)


def swept(line, radii, side, n=16, reach=None):
    """Loops of `n` places along a line, for `rings`: the first of each on the side of `side`, which is carried along
    without turning; a quarter of the way round is what is its back there. `reach(i, a)`: how far out it goes, 1 if not told."""
    line = [Vector(p) for p in line]
    loops, frames = [], []
    side = Vector(side)
    for i, at in enumerate(line):
        way = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
        side = (side - way * side.dot(way)).normalized()
        back = way.cross(side)
        frames.append((at, way, side, back))
        loop = []
        for k in range(n):
            a = 2 * math.pi * k / n
            r = radii[i] * (reach(i, a) if reach else 1)
            loop.append(at + r * (math.cos(a) * side + math.sin(a) * back))
        loops.append(loop)
    return loops, frames


def curve(points, steps):
    """A smooth line through places, or through numbers, with `steps` steps from each to the next."""
    many = not isinstance(points[0], (int, float))
    p = [Vector(q) if many else q for q in points]
    p = [p[0] * 2 - p[1], *p, p[-1] * 2 - p[-2]]
    out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1 : i + 3]
        for k in range(steps):
            t = k / steps
            out.append(0.5 * (b * 2 + (c - a) * t + (a * 2 - b * 5 + c * 4 - d) * t * t + (b * 3 - a - c * 3 + d) * t**3))
    return [*out, p[-2]]


def spiral(r, turns=1.4, steps=15, inner=0.2):
    """A scroll that rolls in on itself in the plane of x and z, from (0, 0) outward end first."""
    out = []
    for i in range(steps + 1):
        t = i / steps
        a = 2 * math.pi * turns * t
        q = r * (1 - (1 - inner) * t)
        out.append(Vector((r - q * math.cos(a), 0, q * math.sin(a))))
    return out


# --- what all of a thing has ---


def opened(objects, far=0.10, rays=40, least=0.5, steps=0, off=0.0012):
    """How open each corner lies, painted on it: what lies deep in something is darker. Each object by itself.
    `steps`: in so many shades, if not in any; fewer take less room in a file. `off`: from how far over the skin that is seen:
    more than what is laid on it stands out, or that darkens it."""
    golden = math.pi * (3 - math.sqrt(5))
    ways = []
    for i in range(rays):
        z = math.sqrt((i + 0.5) / rays)
        r = math.sqrt(1 - z * z)
        ways.append((r * math.cos(golden * i), r * math.sin(golden * i), z))
    for made in objects:
        mesh = made.data
        tree = BVHTree.FromPolygons([v.co for v in mesh.vertices], [p.vertices for p in mesh.polygons])
        layer = mesh.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
        mesh.color_attributes.active_color = layer
        for v in mesh.vertices:
            n = v.normal
            side = n.orthogonal().normalized()
            up = n.cross(side)
            from_ = v.co + n * off
            free = 0.0
            for x, y, z in ways:
                hit = tree.ray_cast(from_, side * x + up * y + n * z, far)
                free += 1 if hit[0] is None else hit[3] / far
            it = min(1.0, (free / rays) * 1.15)
            it = least + (1 - least) * (round(it * steps) / steps if steps else it)
            layer.data[v.index].color = (it, it, it, 1)


def mixed(objects, apart="paint-"):
    """Puts the colours of all stuffs on their corners, over how open those lie, and makes two stuffs of them, a metal and
    one that is none: less to write down and to draw. Those whose names begin with `apart` stay by themselves."""
    for made in objects:
        mesh = made.data
        layer = mesh.color_attributes["Color"].data
        names = [it.name for it in mesh.materials]
        own = [("metal" if STUFFS[it][1] > 0.3 else "mixed") if not it.startswith(apart) else it for it in names]
        seen = {}
        for face in mesh.polygons:
            for v in face.vertices:
                seen[v] = names[face.material_index]
        for v, name in seen.items():
            if not name.startswith(apart):
                rgb = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in STUFFS[name][0]]
                layer[v].color = (*(c * layer[v].color[0] for c in rgb), 1)
        kept = list(dict.fromkeys(own))
        at = [kept.index(own[face.material_index]) for face in mesh.polygons]
        mesh.materials.clear()
        for name in kept:
            mesh.materials.append(stuff(name))
        mesh.polygons.foreach_set("material_index", at)


def homeless():
    """Takes the paths of this machine, which have its owner's name in them, out of what is saved."""
    # (A shorter path leaves the end of the longer one behind it in the file.)
    for screen in bpy.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type == "FILE_BROWSER" and space.params:
                    space.params.directory = b"//" + b"-" * 900
                    space.params.directory = b"//"
    for image in bpy.data.images:
        if image.source != "FILE":
            continue
        name = os.path.basename(image.filepath)
        for holder in [image, *image.packed_files]:
            holder.filepath = "//" + "-" * 900
            holder.filepath = "//" + name


def told(name, objects, source):
    """Writes the model down for ./make.ts, and for whoever goes on with it."""
    exported(name)
    saved(name, objects, source)


def exported(name):
    work = sys.argv[sys.argv.index("--") + 1]
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(work, f"{name}.glb"),
        export_format="GLB",
        export_yup=True,
        export_vertex_color="ACTIVE",
        export_normals=True,
        export_animations=False,
        export_image_format="AUTO",
    )


def saved(name, objects, source):
    work = sys.argv[sys.argv.index("--") + 1]
    homeless()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(work, f"{source}.blend"), compress=True)
    for made in objects:
        size = [max(v.co[k] for v in made.data.vertices) - min(v.co[k] for v in made.data.vertices) for k in range(3)]
        count = sum(len(p.vertices) - 2 for p in made.data.polygons)
        print(f"[{name}] {made.name}: {count} triangles, {size[0]:.3f} x {size[1]:.3f} x {size[2]:.3f}")
