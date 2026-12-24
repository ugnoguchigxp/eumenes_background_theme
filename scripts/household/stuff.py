"""What the household's things are made of. The file of a thing holds each material's name, colour, roughness and
whether it is metal; what is finer than that (weave, glaze, grain) is drawn from the name by whoever shows it. Here
that is Cycles, for the originals and the pictures of them.

Colours are sRGB, muted as the backdrop's are. On cloth the place on it is in millimetres along warp and weft.
"""
import bpy

#: sRGB, roughness, metal, and how it is drawn.
KINDS = {
    "glaze": ((157, 181, 166), 0.16, 0, "glaze"),
    "steel": ((190, 188, 184), 0.2, 1, "brushed"),
    "polished": ((196, 194, 190), 0.09, 1, None),
    "nickel": ((178, 170, 156), 0.24, 1, "brushed"),
    "foot": ((74, 74, 76), 0.62, 0, None),
    "cotton": ((226, 219, 203), 0.92, 0, "weave"),
    "cotton-blue": ((70, 86, 122), 0.92, 0, "weave"),
    "canvas": ((205, 200, 187), 0.93, 0, "canvas"),
    "lining": ((190, 184, 172), 0.95, 0, "canvas"),
    "lace": ((222, 218, 208), 0.88, 0, "cord"),
    "thread": ((150, 146, 136), 0.85, 0, None),
    "sole": ((222, 221, 216), 0.5, 0, None),
    "eyelet": ((200, 198, 194), 0.22, 1, None),
    "rubber": ((158, 134, 60), 0.34, 0, "rubber"),
    "rubber-inside": ((150, 132, 84), 0.8, 0, "canvas"),
    "tread": ((96, 78, 56), 0.72, 0, None),
    "leather": ((48, 86, 95), 0.46, 0, "leather"),
    "leather-edge": ((58, 68, 66), 0.7, 0, None),
    "stitch": ((196, 184, 158), 0.8, 0, None),
    "shell": ((62, 65, 72), 0.44, 0, "grain"),
    "shell-low": ((50, 53, 59), 0.5, 0, "grain"),
    "key-rubber": ((42, 44, 50), 0.62, 0, None),
    "well": ((14, 14, 16), 0.9, 0, None),
    "print": ((190, 192, 192), 0.6, 0, None),
    "box-cloth": ((190, 180, 168), 0.94, 0, "linen"),
    "film": ((224, 230, 232), 0.12, 0, "film"),
    "tissue": ((240, 240, 238), 0.95, 0, "tissue"),
    "straw": ((196, 166, 124), 0.62, 0, "straw"),
    "straw-dark": ((120, 96, 68), 0.8, 0, None),
    "felt": ((136, 146, 156), 0.95, 0, "felt"),
    "insole": ((198, 180, 152), 0.96, 0, "nap"),
    "outsole": ((104, 104, 106), 0.8, 0, None),
    # Pots and glasses.
    "porcelain": ((226, 225, 219), 0.15, 0, "glaze"),
    "stoneware": ((222, 216, 203), 0.5, 0, "clay"),
    "terracotta": ((170, 97, 72), 0.88, 0, "clay"),
    "lacquer": ((50, 38, 35), 0.13, 0, None),
    "lacquer-red": ((112, 57, 49), 0.15, 0, None),
    "enamel": ((226, 219, 199), 0.14, 0, "glaze"),
    "enamel-edge": ((46, 51, 66), 0.2, 0, None),
    "glass": ((206, 220, 217), 0.04, 0, "glass"),
    "glass-green": ((60, 70, 38), 0.06, 0, "glass"),
    "lens": ((214, 224, 226), 0.03, 0, "glass"),
    "clear": ((214, 220, 218), 0.3, 0, "glass"),
    # Wood: along x, and upright. What is cut across has a colour of its own.
    "beech": ((205, 175, 138), 0.55, 0, "wood"),
    "beech-up": ((205, 175, 138), 0.55, 0, "wood_up"),
    "beech-end": ((188, 156, 119), 0.7, 0, "wood_end"),
    "walnut": ((112, 78, 56), 0.5, 0, "wood"),
    "walnut-up": ((112, 78, 56), 0.5, 0, "wood_up"),
    "bamboo": ((197, 168, 120), 0.5, 0, "wood"),
    "cork": ((176, 143, 107), 0.92, 0, "clay"),
    # Metal and moulded things.
    "tin": ((172, 172, 168), 0.32, 1, "brushed"),
    "brass": ((150, 126, 82), 0.3, 1, None),
    "black-steel": ((44, 45, 49), 0.38, 0, None),
    "pan": ((62, 62, 66), 0.45, 0, "grain"),
    "pan-inside": ((48, 48, 51), 0.32, 0, "grain"),
    "white-plastic": ((222, 221, 216), 0.36, 0, None),
    "dark-plastic": ((52, 54, 58), 0.42, 0, "grain"),
    "blue-plastic": ((92, 116, 134), 0.4, 0, None),
    "green-plastic": ((66, 98, 86), 0.45, 0, "grain"),
    "gasket": ((196, 200, 194), 0.6, 0, None),
    "zinc": ((126, 144, 140), 0.5, 0, "grain"),
    "sponge": ((202, 180, 110), 0.96, 0, "foam"),
    "scourer": ((84, 110, 86), 0.97, 0, "nap"),
    "wax": ((176, 84, 66), 0.5, 0, None),
    "graphite": ((58, 58, 62), 0.4, 0, None),
    # Paper.
    "paper": ((236, 233, 224), 0.92, 0, None),
    "pages": ((222, 213, 193), 0.92, 0, "leaves"),
    "kraft": ((184, 155, 117), 0.88, 0, "fibre"),
    "card": ((198, 190, 174), 0.88, 0, "fibre"),
    "memo": ((216, 200, 128), 0.9, 0, None),
    "memo-edge": ((206, 190, 120), 0.92, 0, "leaves"),
    "book-cloth": ((48, 60, 90), 0.86, 0, "bound"),
    "print-green": ((92, 122, 92), 0.85, 0, None),
    "print-orange": ((190, 116, 80), 0.85, 0, None),
    "fold-orange": ((190, 116, 80), 0.85, 0, None),
    "print-blue": ((92, 114, 142), 0.85, 0, None),
    "print-dark": ((64, 66, 74), 0.85, 0, None),
    # Cloth, skins and threads.
    "umbrella": ((50, 58, 82), 0.72, 0, "bound"),
    "tan": ((126, 77, 57), 0.42, 0, "leather"),
    "tan-edge": ((92, 52, 38), 0.6, 0, None),
    "suede": ((92, 78, 66), 0.95, 0, None),
    "linen": ((130, 164, 176), 0.92, 0, "linen"),
    "linen-pipe": ((108, 142, 156), 0.92, 0, None),
    "sheet": ((230, 230, 227), 0.92, 0, "weave"),
    "quilt": ((214, 212, 204), 0.94, 0, "weave"),
    "hanky": ((118, 142, 176), 0.92, 0, "weave"),
    "hanky-band": ((222, 221, 214), 0.92, 0, "weave"),
    "shirt": ((146, 164, 198), 0.9, 0, "weave"),
    "button": ((222, 220, 212), 0.3, 0, None),
    "towel": ((230, 230, 225), 0.97, 0, "terry"),
    "knit": ((98, 130, 100), 0.97, 0, "knit"),
    "yarn": ((104, 138, 110), 0.96, 0, "spun"),
    "yarn-deep": ((66, 90, 72), 0.98, 0, None),
    "spool-thread": ((84, 104, 140), 0.7, 0, "wound"),
    "wicker": ((150, 117, 84), 0.68, 0, None),
    "wicker-dark": ((110, 78, 50), 0.8, 0, None),
    "plush": ((194, 179, 160), 0.98, 0, "nap"),
    "plush-pink": ((190, 146, 138), 0.98, 0, "nap"),
    "cushion-red": ((150, 78, 70), 0.93, 0, "nap"),
    # The rooms: the wood of the furniture and doors (along x, along y and upright), walls and what is fixed to them.
    "oak": ((183, 146, 106), 0.5, 0, "wood"),
    "oak-in": ((183, 146, 106), 0.5, 0, "wood_in"),
    "oak-up": ((183, 146, 106), 0.5, 0, "wood_up"),
    "inside": ((206, 200, 188), 0.7, 0, None),
    "quartz": ((224, 222, 216), 0.28, 0, "speckle"),
    "black-glass": ((24, 26, 30), 0.06, 0, None),
    "white-body": ((226, 226, 222), 0.34, 0, None),
    "grey-body": ((150, 152, 154), 0.4, 0, None),
    "alu": ((172, 174, 175), 0.38, 1, "brushed"),
    "plaster": ((225, 222, 214), 0.94, 0, "plaster"),
    "white-paint": ((228, 226, 219), 0.45, 0, None),
    "tile": ((196, 196, 194), 0.26, 0, "speckle"),
    "grout": ((158, 156, 152), 0.95, 0, None),
    "frosted": ((218, 226, 224), 0.6, 0, "glass"),
    "pane": ((214, 224, 224), 0.02, 0, "glass"),
    "opal": ((236, 234, 226), 0.4, 0, None),
    "shade": ((230, 225, 212), 0.95, 0, "fabric"),
    "upholstery": ((206, 198, 185), 0.95, 0, "fabric"),
    "piping": ((176, 166, 152), 0.95, 0, "fabric"),
    "sheer": ((236, 236, 232), 0.9, 0, "tissue"),
    "sheer-hem": ((230, 230, 226), 0.92, 0, "weave"),
    "mat-weave": ((178, 164, 138), 0.95, 0, "basket"),
    "rug-pile": ((168, 160, 148), 0.98, 0, "nap"),
    "rug-edge": ((130, 120, 106), 0.95, 0, "fabric"),
    "ticking": ((224, 222, 214), 0.94, 0, "fabric"),
    "mesh": ((188, 190, 192), 0.35, 1, "net"),
    "white-metal": ((226, 224, 218), 0.35, 0, None),
    "iron": ((64, 70, 74), 0.55, 0, "glaze"),
    "clay-red": ((126, 72, 56), 0.6, 0, "clay"),
    "bristle": ((214, 204, 184), 0.8, 0, None),
    "bristle-dark": ((72, 60, 50), 0.85, 0, None),
    "mitt": ((108, 132, 138), 0.95, 0, "fabric"),
    "brown-leather": ((104, 72, 52), 0.42, 0, "leather"),
    "brown-edge": ((78, 54, 40), 0.6, 0, None),
    "coir": ((132, 104, 74), 0.98, 0, "nap"),
    "mirror": ((232, 234, 234), 0.02, 1, None),
    "dial": ((232, 230, 222), 0.5, 0, None),
    "gem": ((150, 176, 190), 0.02, 0, "glass"),
    "gold": ((190, 158, 100), 0.24, 1, None),
    "ink": ((36, 44, 66), 0.2, 0, None),
    "amber": ((196, 168, 118), 0.04, 0, "glass"),
    "rubber-dark": ((62, 66, 70), 0.75, 0, None),
    "mesh-dark": ((92, 98, 104), 0.85, 0, "fabric"),
    "tea-paper": ((226, 222, 210), 0.85, 0, "tissue"),
    "lcd": ((146, 156, 142), 0.22, 0, None),
    "bag-yellow": ((192, 166, 98), 0.8, 0, "fabric"),
    "glove": ((204, 200, 186), 0.95, 0, "fabric"),
    "glove-rib": ((150, 156, 150), 0.95, 0, "fabric"),
    "glove-grip": ((104, 128, 112), 0.6, 0, None),
    "terra-plastic": ((150, 104, 82), 0.7, 0, None),
    "petal": ((226, 224, 214), 0.7, 0, None),
    "leaf-fallen": ((166, 112, 62), 0.75, 0, "leafy"),
    "leaf-rust": ((140, 78, 56), 0.75, 0, "leafy"),
    "leaf-dry": ((146, 122, 88), 0.8, 0, "leafy"),
    "dry": ((178, 158, 116), 0.85, 0, None),
    "tortoise": ((112, 72, 46), 0.2, 0, "clouded"),
    "sock": ((120, 126, 134), 0.95, 0, "fabric"),
    "pyjama": ((156, 172, 180), 0.94, 0, "fabric"),
    "sack": ((206, 196, 174), 0.95, 0, "fabric"),
    "nap-blue": ((92, 108, 128), 0.98, 0, "nap"),
    # What one eats.
    "eggshell": ((222, 196, 168), 0.6, 0, "peel"),
    "apple": ((156, 58, 52), 0.3, 0, "streaked"),
    "crust": ((158, 104, 60), 0.85, 0, "crumb"),
    "bread": ((230, 214, 184), 0.95, 0, "crumb"),
    "onion": ((190, 136, 80), 0.35, 0, "streaked"),
    "rib": ((206, 214, 176), 0.5, 0, None),
    # What grows, and the ground.
    "lemon": ((206, 172, 74), 0.42, 0, "peel"),
    "tomato": ((168, 62, 48), 0.18, 0, None),
    "leaf": ((84, 116, 66), 0.5, 0, "leafy"),
    "leaf-young": ((122, 148, 82), 0.5, 0, "leafy"),
    "stem": ((112, 130, 78), 0.6, 0, None),
    "bark": ((116, 94, 72), 0.85, 0, None),
    "blade": ((104, 134, 70), 0.5, 0, None),
    "oat": ((206, 184, 146), 0.92, 0, "fibre"),
    "soil": ((78, 62, 50), 0.98, 0, "earth"),
    "granite": ((164, 158, 152), 0.72, 0, "granite"),
    "concrete": ((168, 166, 160), 0.92, 0, "clay"),
    # Paint.
    "paint-green": ((66, 94, 80), 0.42, 0, None),
    "paint-blue": ((86, 104, 122), 0.4, 0, None),
    "axle": ((104, 72, 58), 0.6, 0, None),
    "hose": ((62, 94, 86), 0.5, 0, None),
}
#: Seen from both sides.
THIN = {"mesh", "tea-paper", "film", "tissue", "umbrella", "shirt", "sheer", "sheer-hem", "leaf", "leaf-young", "leaf-fallen", "leaf-rust", "leaf-dry", "shade", "fold-orange"}
#: How much of what is behind it is hidden by it.
CLEAR = {"film": 0.34, "glass": 0.22, "glass-green": 0.72, "lens": 0.14, "clear": 0.4, "frosted": 0.55, "pane": 0.12, "gem": 0.5, "amber": 0.35, "sheer": 0.62, "tea-paper": 0.4}
made = {}


def linear(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def plain(name):
    rgb, rough, metal, _ = KINDS[name]
    return {"color": [round(linear(c), 3) for c in rgb], "rough": rough, "metal": metal, "thin": name in THIN, "alpha": CLEAR.get(name, 1.0)}


def material(name):
    """The material as Cycles draws it."""
    if name in made:
        return made[name]
    rgb, rough, metal, look = KINDS[name]
    m = made[name] = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = name not in THIN
    colour = (*[linear(c) for c in rgb], 1)
    m.diffuse_color, m.roughness, m.metallic = colour, rough, metal
    draw = Draw(m.node_tree)
    body = draw.nodes["Principled BSDF"]
    body.inputs["Base Color"].default_value = colour
    body.inputs["Roughness"].default_value = rough
    body.inputs["Metallic"].default_value = metal
    draw.name, draw.body, draw.colour, draw.rough = name, body, colour, rough
    if look:
        getattr(draw, look)()
    return m


class Draw:
    """Puts a material's finer look together. Lengths are in millimetres."""

    def __init__(self, tree):
        self.tree, self.nodes = tree, tree.nodes

    def node(self, kind, **values):
        n = self.nodes.new("ShaderNode" + kind)
        for key, value in values.items():
            if key in n.bl_rna.properties and not key.isdigit():
                setattr(n, key, value)
        return n

    def link(self, a, b):
        self.tree.links.new(a, b)

    def math(self, op, a, b=0.0, c=0.0):
        n = self.node("Math", operation=op)
        for slot, value in zip(n.inputs, (a, b, c)):
            if isinstance(value, (int, float)):
                slot.default_value = value
            else:
                self.link(value, slot)
        return n.outputs[0]

    def place(self, scale=1000.0):
        """Where it is on the thing, in millimetres."""
        at = self.node("TexCoord").outputs["Object"]
        return self.scaled(at, scale)

    def scaled(self, vector, scale):
        n = self.node("VectorMath", operation="MULTIPLY")
        self.link(vector, n.inputs[0])
        n.inputs[1].default_value = scale if isinstance(scale, tuple) else (scale,) * 3
        return n.outputs[0]

    def cloth(self):
        """Where it is on the cloth, in millimetres: two outputs."""
        n = self.node("UVMap")
        s = self.node("SeparateXYZ")
        self.link(n.outputs[0], s.inputs[0])
        return s.outputs[0], s.outputs[1]

    def noise(self, vector, size, detail=2.0, rough=0.5):
        n = self.node("TexNoise")
        self.link(vector, n.inputs["Vector"])
        n.inputs["Scale"].default_value = 1 / size
        n.inputs["Detail"].default_value = detail
        n.inputs["Roughness"].default_value = rough
        return n.outputs[0]

    def between(self, value, low, high):
        n = self.node("MapRange")
        self.link(value, n.inputs["Value"])
        n.inputs["To Min"].default_value, n.inputs["To Max"].default_value = low, high
        return n.outputs[0]

    def shaded(self, value, low, high):
        """The colour, darker or lighter by value."""
        n = self.node("Mix", data_type="RGBA", blend_type="MULTIPLY")
        n.inputs[0].default_value = 1
        n.inputs[6].default_value = self.colour
        grey = self.node("CombineColor")
        v = self.between(value, low, high)
        for slot in grey.inputs[:3]:
            self.link(v, slot)
        self.link(grey.outputs[0], n.inputs[7])
        self.link(n.outputs[2], self.body.inputs["Base Color"])

    def bump(self, height, deep):
        """`height` from 0 to 1 is `deep` mm."""
        n = self.node("Bump")
        n.inputs["Strength"].default_value = 1
        n.inputs["Distance"].default_value = deep / 1000
        self.link(height, n.inputs["Height"])
        self.link(n.outputs[0], self.body.inputs["Normal"])

    def woven(self, pitch, deep, low, high, tilt=0.0, wild=0.12):
        """Threads over and under one another."""
        u, v = self.cloth()
        if tilt:
            u, v = self.math("ADD", u, self.math("MULTIPLY", v, tilt)), self.math("SUBTRACT", v, self.math("MULTIPLY", u, tilt))
        both = self.node("CombineXYZ")
        self.link(u, both.inputs[0])
        self.link(v, both.inputs[1])
        drift = self.math("MULTIPLY", self.math("SUBTRACT", self.noise(both.outputs[0], pitch * 7), 0.5), wild * pitch * 14)
        k = 3.14159 / pitch
        a = self.math("SINE", self.math("MULTIPLY", self.math("ADD", u, drift), k))
        b = self.math("SINE", self.math("MULTIPLY", self.math("ADD", v, drift), k))
        over = self.math("MULTIPLY", self.math("ADD", self.math("MULTIPLY", a, b), 1), 0.5)
        # Each thread is round: high in its middle.
        warp = self.math("MULTIPLY", self.math("ABSOLUTE", a), over)
        weft = self.math("MULTIPLY", self.math("ABSOLUTE", b), self.math("SUBTRACT", 1, over))
        height = self.math("MAXIMUM", self.math("POWER", warp, 0.6), self.math("POWER", weft, 0.6))
        slub = self.noise(self.scaled(both.outputs[0], (0.12, 1, 1)), pitch * 1.4)
        height = self.math("ADD", self.math("MULTIPLY", height, 0.85), self.math("MULTIPLY", slub, 0.3))
        self.shaded(height, low, high)
        self.bump(height, deep)

    def fuzz(self, weight, rough=0.4):
        self.body.inputs["Sheen Weight"].default_value = weight
        self.body.inputs["Sheen Roughness"].default_value = rough

    def weave(self):
        self.woven(0.75, 0.22, 0.62, 1.08)
        self.fuzz(0.15)

    def canvas(self):
        self.woven(0.8, 0.25, 0.58, 1.08, wild=0.09)
        self.fuzz(0.1)

    def linen(self):
        self.woven(0.95, 0.3, 0.55, 1.12, wild=0.2)
        self.fuzz(0.1)

    def threads(self, pitch, deep, low, high):
        """A weave for what is not laid out as cloth: threads along x, y and z, two of which show on any side."""
        s = self.node("SeparateXYZ")
        self.link(self.place(), s.inputs[0])
        drift = self.math("MULTIPLY", self.noise(self.place(), pitch * 6), pitch * 0.35)
        total = 0.0
        for axis in s.outputs:
            total = self.math("ADD", total, self.math("SINE", self.math("MULTIPLY", self.math("ADD", axis, drift), 6.28318 / pitch)))
        h = self.math("ADD", self.math("MULTIPLY", total, 0.2), 0.5)
        self.shaded(h, low, high)
        self.bump(h, deep)

    def fabric(self):
        self.threads(1.8, 0.5, 0.84, 1.1)

    def basket(self):
        self.threads(5.5, 1.4, 0.82, 1.12)

    def felt(self):
        self.woven(1.1, 0.35, 0.66, 1.1, tilt=0.35, wild=0.12)
        self.fuzz(0.25)

    def nap(self):
        at = self.place()
        h = self.math("ADD", self.math("MULTIPLY", self.noise(at, 0.5, 3), 0.7), self.math("MULTIPLY", self.noise(at, 9), 0.3))
        self.shaded(h, 0.72, 1.18)
        self.bump(h, 0.4)
        self.fuzz(0.5, 0.6)

    def cord(self):
        """A plaited lace: u goes along it, v round it, both in millimetres."""
        u, v = self.cloth()
        a = self.math("SINE", self.math("MULTIPLY", self.math("ADD", u, v), 3.6))
        b = self.math("SINE", self.math("MULTIPLY", self.math("SUBTRACT", u, v), 3.6))
        h = self.math("MULTIPLY", self.math("ADD", self.math("MAXIMUM", a, b), 1), 0.5)
        self.shaded(h, 0.66, 1.06)
        self.bump(h, 0.22)
        self.fuzz(0.15)

    def glaze(self):
        at = self.place()
        self.shaded(self.noise(at, 16, 3), 0.9, 1.08)
        self.bump(self.noise(at, 9, 1), 0.16)
        self.body.inputs["Coat Weight"].default_value = 0.4
        self.body.inputs["Coat Roughness"].default_value = 0.05

    def brushed(self):
        at = self.scaled(self.place(), (0.06, 1, 1))
        n = self.noise(at, 0.22, 2)
        self.link(self.between(n, self.rough * 0.75, self.rough * 1.35), self.body.inputs["Roughness"])

    def rubber(self):
        at = self.place()
        self.shaded(self.noise(at, 22, 2), 0.92, 1.06)
        self.link(self.between(self.noise(at, 5, 3), self.rough * 0.8, self.rough * 1.4), self.body.inputs["Roughness"])

    def leather(self):
        at = self.place()
        n = self.node("TexVoronoi", feature="DISTANCE_TO_EDGE")
        self.link(at, n.inputs["Vector"])
        n.inputs["Scale"].default_value = 1 / 0.9
        cells = self.math("MINIMUM", self.math("MULTIPLY", n.outputs[0], 4), 1)
        self.shaded(self.noise(at, 12, 4), 0.78, 1.18)
        self.bump(self.math("ADD", self.math("MULTIPLY", cells, 0.6), self.math("MULTIPLY", self.noise(at, 0.6, 3), 0.4)), 0.07)

    def grain(self):
        self.bump(self.noise(self.place(), 0.35, 2), 0.03)

    def straw(self):
        """Fibres that run along the strand: u along it, v across."""
        u, v = self.cloth()
        both = self.node("CombineXYZ")
        self.link(self.math("MULTIPLY", u, 0.05), both.inputs[0])
        self.link(v, both.inputs[1])
        about = self.node("ObjectInfo").outputs["Random"]
        self.link(self.math("MULTIPLY", about, 90), both.inputs[2])
        h = self.noise(both.outputs[0], 0.45, 3, 0.6)
        tone = self.math("ADD", self.math("MULTIPLY", h, 0.65), self.math("MULTIPLY", about, 0.35))
        self.shaded(tone, 0.5, 1.3)
        self.bump(h, 0.35)

    def film(self):
        self.body.inputs["Alpha"].default_value = CLEAR["film"]
        self.bump(self.noise(self.scaled(self.place(), (0.35, 1, 1)), 9, 2), 1.2)

    def glass(self):
        """Solid glass for Cycles; for the quick pictures, and on the web, a thing half seen through."""
        self.body.inputs["Transmission Weight"].default_value = 1
        self.body.inputs["IOR"].default_value = 1.46
        hidden = CLEAR.get(self.name, 0.3)
        if hidden < 0.3:
            # (Light goes through four walls to what stands in a glass and back: a clear one hardly takes colour from it.)
            self.body.inputs["Base Color"].default_value = (*(1 - (1 - c) * hidden for c in self.colour[:3]), 1)
        out = self.nodes["Material Output"]
        out.target = "CYCLES"
        thin, clear, both, edge = self.node("BsdfPrincipled"), self.node("BsdfTransparent"), self.node("MixShader"), self.node("LayerWeight")
        thin.inputs["Base Color"].default_value, thin.inputs["Roughness"].default_value = self.colour, self.rough
        self.link(self.math("MINIMUM", self.math("ADD", hidden, self.math("MULTIPLY", self.math("POWER", edge.outputs["Facing"], 3), 0.6)), 1), both.inputs[0])
        self.link(clear.outputs[0], both.inputs[1])
        self.link(thin.outputs[0], both.inputs[2])
        quick = self.node("OutputMaterial")
        quick.target = "EEVEE"
        self.link(both.outputs[0], quick.inputs[0])

    def clay(self):
        at = self.place()
        self.shaded(self.math("ADD", self.math("MULTIPLY", self.noise(at, 18, 4), 0.7), self.math("MULTIPLY", self.noise(at, 0.7, 2), 0.3)), 0.8, 1.16)
        self.bump(self.noise(at, 0.8, 4), 0.09)

    def grained(self, along):
        """The grain of wood: long fibres one way, rings and pores across it."""
        at = self.scaled(self.place(), tuple(0.045 if k == along else 1.0 for k in range(3)))
        rings = self.noise(at, 6.5, 5, 0.62)
        pores = self.noise(self.scaled(at, tuple(2.2 if k == along else 1.0 for k in range(3))), 0.55, 2)
        tone = self.math("ADD", self.math("MULTIPLY", rings, 0.72), self.math("MULTIPLY", pores, 0.28))
        self.shaded(tone, 0.52, 1.42)
        self.bump(tone, 0.09)

    def wood(self):
        self.grained(0)

    def wood_in(self):
        self.grained(1)

    def wood_up(self):
        self.grained(2)

    def wood_end(self):
        n = self.node("TexWave", wave_type="RINGS", rings_direction="SPHERICAL")
        self.link(self.scaled(self.place(), 0.1), n.inputs[0])
        n.inputs["Distortion"].default_value = 3
        self.shaded(n.outputs[1], 0.78, 1.12)

    def net(self):
        """Fine wires with nothing between them."""
        s = self.node("SeparateXYZ")
        self.link(self.place(), s.inputs[0])
        lines = [self.math("POWER", self.math("ABSOLUTE", self.math("SINE", self.math("MULTIPLY", axis, 1.57))), 6) for axis in s.outputs]
        self.link(self.math("MINIMUM", self.math("ADD", self.math("MAXIMUM", lines[0], self.math("MAXIMUM", lines[1], lines[2])), 0.12), 1), self.body.inputs["Alpha"])

    def streaked(self):
        """Fine streaks from one pole to the other."""
        self.shaded(self.noise(self.scaled(self.place(), (1, 1, 0.08)), 2.4, 4, 0.7), 0.72, 1.3)

    def crumb(self):
        h = self.noise(self.place(), 1.8, 4, 0.75)
        self.shaded(h, 0.78, 1.12)
        self.bump(h, 0.7)

    def clouded(self):
        self.shaded(self.noise(self.place(), 9, 3), 0.35, 1.7)

    def speckle(self):
        self.shaded(self.noise(self.place(), 1.4, 3, 0.7), 0.93, 1.06)

    def plaster(self):
        h = self.noise(self.place(), 9, 5, 0.6)
        self.shaded(h, 0.97, 1.03)
        self.bump(h, 0.12)

    def peel(self):
        h = self.noise(self.place(), 1.5, 1)
        self.shaded(self.noise(self.place(), 22, 2), 0.9, 1.1)
        self.bump(h, 0.22)

    def leafy(self):
        self.shaded(self.noise(self.place(), 7, 4, 0.6), 0.84, 1.14)

    def earth(self):
        h = self.noise(self.place(), 3.2, 6, 0.7)
        self.shaded(h, 0.35, 1.7)
        self.bump(h, 1.2)

    def granite(self):
        n = self.node("TexVoronoi")
        self.link(self.scaled(self.place(), 0.42), n.inputs["Vector"])
        self.shaded(n.outputs["Color"], 0.3, 1.5)
        self.bump(self.noise(self.place(), 2.4, 3), 0.1)

    def leaves(self):
        """The edges of many pages."""
        at = self.scaled(self.place(), (0.02, 0.02, 1))
        h = self.math("ADD", self.math("MULTIPLY", self.noise(at, 0.32, 1), 0.7), self.math("MULTIPLY", self.noise(at, 2.4, 2), 0.3))
        self.shaded(h, 0.6, 1.24)
        self.bump(h, 0.15)

    def fibre(self):
        h = self.noise(self.scaled(self.place(), (0.3, 1, 1)), 1.6, 4)
        self.shaded(h, 0.88, 1.1)

    def bound(self):
        """Fine cloth on something hard, whose threads run along its own axes."""
        at = self.node("SeparateXYZ")
        self.link(self.place(), at.inputs[0])
        a, b, c = (self.math("SINE", self.math("MULTIPLY", out, 8.4)) for out in at.outputs)
        h = self.math("MULTIPLY", self.math("ADD", self.math("MULTIPLY", self.math("ADD", a, c), b), 2), 0.25)
        self.shaded(h, 0.72, 1.16)
        self.bump(h, 0.1)

    def foam(self):
        n = self.node("TexVoronoi")
        self.link(self.place(), n.inputs["Vector"])
        n.inputs["Scale"].default_value = 1 / 1.5
        self.shaded(n.outputs[0], 0.55, 1.12)
        self.bump(n.outputs[0], 0.5)

    def terry(self):
        at = self.place()
        h = self.noise(at, 1.3, 2)
        self.shaded(h, 0.76, 1.1)
        self.bump(h, 0.9)
        self.fuzz(0.4, 0.6)

    def knit(self):
        """Stitches in rows: u along the yarn, v across, in millimetres."""
        u, v = self.cloth()
        h = self.math("ABSOLUTE", self.math("SINE", self.math("ADD", self.math("MULTIPLY", u, 0.55), self.math("MULTIPLY", self.math("ABSOLUTE", v), 0.5))))
        both = self.node("CombineXYZ")
        self.link(u, both.inputs[0])
        self.link(v, both.inputs[1])
        h = self.math("ADD", self.math("MULTIPLY", h, 0.7), self.math("MULTIPLY", self.noise(both.outputs[0], 0.7, 3), 0.4))
        self.shaded(h, 0.55, 1.2)
        self.bump(h, 0.6)
        self.fuzz(0.35, 0.5)

    def spun(self):
        at = self.place()
        h = self.math("ADD", self.math("MULTIPLY", self.noise(at, 0.7, 3), 0.6), self.math("MULTIPLY", self.noise(at, 3, 2), 0.4))
        self.shaded(h, 0.62, 1.2)
        self.bump(h, 0.5)
        self.fuzz(0.35, 0.5)

    def wound(self):
        at = self.node("SeparateXYZ")
        self.link(self.place(), at.inputs[0])
        h = self.math("ABSOLUTE", self.math("SINE", self.math("MULTIPLY", at.outputs[2], 6)))
        self.shaded(h, 0.6, 1.12)
        self.bump(h, 0.14)

    def tissue(self):
        thin = self.node("BsdfTranslucent")
        thin.inputs[0].default_value = self.colour
        both = self.node("MixShader")
        both.inputs[0].default_value = 0.42
        out = self.nodes["Material Output"]
        self.link(self.body.outputs[0], both.inputs[1])
        self.link(thin.outputs[0], both.inputs[2])
        self.link(both.outputs[0], out.inputs[0])
        self.bump(self.noise(self.place(), 0.8, 3), 0.08)
