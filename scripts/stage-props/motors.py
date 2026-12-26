"""What Tesla's motor came out of and came to: the machine of his class, whose brushes throw sparks; the motor that he saw
in the park, whose four coils pull one after the other and have the iron run after them; and its lines, as he drew them.
The parts `lit-0` to `lit-3` are its coils as they pull, from the top on with the clock; `spark-0` on are sparks."""
import math

from mathutils import Matrix

import kit
from kit import Part, ball, block, lathe, tube

# What is turned here is made standing up, and laid so that its top looks at those who watch (-y).
FACE = Matrix.Rotation(math.pi / 2, 4, "X")
TURN = [Matrix.Rotation(-math.pi / 2 * k, 4, "Y") for k in range(4)]


def disc(rows, n, at):
    """A turned shape about the line towards those who watch: rows of (radius, metres before the middle)."""
    places, faces = lathe(rows, n)
    to = Matrix.Translation(at) @ FACE
    return [tuple(to @ v) for v in map(_vector, places)], faces


def _vector(p):
    from mathutils import Vector

    return Vector(p)


def ringed(outer, inner, deep, n, at):
    """A ring that looks at those who watch."""
    places, faces = [], []
    for i in range(n):
        a = 2 * math.pi * i / n
        for r, y in ((outer, -deep / 2), (outer, deep / 2), (inner, deep / 2), (inner, -deep / 2)):
            places.append((at[0] + r * math.sin(a), at[1] + y, at[2] + r * math.cos(a)))
    for i in range(n):
        j = (i + 1) % n
        for k in range(4):
            l = (k + 1) % 4
            faces.append((4 * i + k, 4 * j + k, 4 * j + l, 4 * i + l))
    return places, faces


def star(r, at, points=4, thin=0.28):
    """A spark, flat towards those who watch."""
    rim = []
    for i in range(2 * points):
        a = math.pi * i / points
        reach = r if i % 2 == 0 else r * thin
        rim.append((at[0] + reach * math.sin(a), at[1], at[2] + reach * math.cos(a)))
    front = (at[0], at[1] - r * 0.25, at[2])
    back = (at[0], at[1] + r * 0.25, at[2])
    n = len(rim)
    faces = [(n, i, (i + 1) % n) for i in range(n)] + [(n + 1, (i + 1) % n, i) for i in range(n)]
    return rim + [front, back], faces


# --- the motor that he saw ---

R_OUT, R_IN, DEEP = 0.60, 0.49, 0.30
STUFFS_OF = {
    "dream": dict(ring="glow-gold", pole="glow-gold", coil="glow-copper", iron="glow-pale", bar="glow-copper", foot="glow-gold"),
    "steel": dict(ring="iron", pole="iron", coil="copper", iron="steel", bar="brass", foot="iron"),
}


def field(still, lid, parts, looks, at, by, lit):
    """About `at`, `by` times as large."""
    to = Matrix.Translation(at) @ Matrix.Scale(by, 4)
    s = STUFFS_OF[looks]
    still.add(*ringed(R_OUT, R_IN, DEEP, 40, (0, 0, 0)), s["ring"], to)
    for k, turn in enumerate(TURN):
        # Its foot on the ring, the coil round it, and its broad end near what turns.
        still.add(*block((0.15, 0.20, 0.15), (0, 0, 0.425)), s["pole"], to @ turn)
        still.add(*block((0.27, 0.23, 0.045), (0, 0, 0.345), 0.012), s["pole"], to @ turn)
        for z in (0.395, 0.428, 0.461):
            still.add(*block((0.235, 0.275, 0.028), (0, 0, z), 0.010), s["coil"], to @ turn)
        if lit:
            part = parts[k]
            for z in (0.395, 0.428, 0.461):
                part.add(*block((0.262, 0.302, 0.032), (0, 0, z), 0.012), "glow-lit", to @ turn)
            # What it pulls with: three bows from its end in towards the iron.
            for x in (-0.075, 0, 0.075):
                bow = [(x * (1 - 0.25 * t), -0.155 - 0.03 * math.sin(math.pi * t), 0.36 - 0.16 * t) for t in (0, 0.25, 0.5, 0.75, 1)]
                part.add(*tube(bow, [0.014, 0.014, 0.013, 0.011, 0.004], 5), "glow-lit", to @ turn)
    # What turns: iron alone, with nothing that touches it, and a bar over its front that shows how it goes.
    lid.add(*disc([(0.02, -0.14), (0.285, -0.14), (0.30, -0.125), (0.30, 0.125), (0.285, 0.14), (0.02, 0.14)], 32, (0, 0, 0)), s["iron"], to)
    lid.add(*block((0.085, 0.030, 0.50), (0, -0.150, 0), 0.010), s["bar"], to)
    head = [(-0.115, -0.166, 0.115), (0.115, -0.166, 0.115), (0, -0.166, 0.275), (-0.115, -0.138, 0.115), (0.115, -0.138, 0.115), (0, -0.138, 0.275)]
    lid.add(head, [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], s["bar"], to)
    lid.add(*disc([(0.060, 0.14), (0.060, 0.19), (0.045, 0.205)], 14, (0, 0, 0)), s["pole"], to)


def motor(of):
    kit.fresh()
    still, lid = Part("still"), Part("lid")
    parts = [Part(f"lit-{k}") for k in range(4)]
    small = of == "small"
    looks = "dream" if of in ("dream", "back") else "steel"
    at, by = ((0, 0, 1.09), 0.40) if small else ((0, 0, 0.78), 1.0)
    field(still, lid, parts, looks, at, by, looks == "dream")
    foot = STUFFS_OF[looks]["foot"]
    if small:
        bench(still, 1.10, 0.52, 0.80, "pine")
        still.add(*block((0.52, 0.20, 0.035), (0, 0, 0.8175), 0.006), "walnut")
        still.add(*block((0.20, 0.10, 0.04), (0, 0, 0.850), 0.006), foot)
        # Two wires to it from a jar at either side.
        for x in (-1, 1):
            still.add(*lathe([(0.055, 0.80), (0.055, 0.94), (0.040, 0.95)], 12, False), "enamel-teal", Matrix.Translation((x * 0.42, 0.06, 0)))
            line = [(x * 0.42, 0.06, 0.95), (x * 0.40, 0.03, 1.02), (x * 0.33, 0.0, 1.06), (x * 0.25, 0.0, 1.08)]
            still.add(*tube(line, 0.007, 5), "copper")
    else:
        for x in (-1, 1):
            leg = [(x * 0.52, 0, 0), (x * 0.30, 0, 0), (x * 0.22, 0, 0.235), (x * 0.40, 0, 0.36)]
            n = len(leg)
            places = [(p[0], y, p[2]) for y in (-0.11, 0.11) for p in leg]
            faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1)), *((i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n))]
            if x > 0:
                faces = [f[::-1] for f in faces]
            still.add(places, faces, foot)
        still.add(*block((1.16, 0.34, 0.045), (0, 0, 0.0225), 0.010), foot)
    objects = [still.built(40), lid.built(40)]
    if looks == "dream":
        objects += [part.built(40) for part in parts]
    kit.opened(objects, far=0.08, least=0.6)
    kit.told(f"fieldmotor-{of}", objects, f"fieldmotor-{of}")


def bench(still, wide, deep, high, of):
    still.add(*block((wide, deep, 0.045), (0, 0, high - 0.0225), 0.008), of)
    still.add(*block((wide - 0.12, deep - 0.10, 0.08), (0, 0, high - 0.085)), of)
    for x in (-1, 1):
        for y in (-1, 1):
            still.add(*block((0.06, 0.06, high - 0.045), (x * (wide / 2 - 0.07), y * (deep / 2 - 0.06), (high - 0.045) / 2), 0.006), of)


# --- the machine of his class ---


def dynamo():
    kit.fresh()
    still, lid = Part("still"), Part("lid")
    sparks = [Part(f"spark-{k}") for k in range(3)]
    high = 0.76
    bench(still, 1.06, 0.56, high, "walnut")
    middle = high + 0.21
    still.add(*block((0.62, 0.30, 0.04), (0, 0, high + 0.02), 0.008), "iron")
    # The magnet: leaves of steel that stand up as a horseshoe and hold the ring between their ends.
    leaf = [(-0.225, high + 0.04), (-0.225, high + 0.42)]
    leaf += [(-0.225 * math.cos(a), high + 0.42 + 0.225 * math.sin(a)) for a in (math.pi * i / 12 for i in range(1, 12))]
    leaf += [(0.225, high + 0.42), (0.225, high + 0.04)]
    for y, of in ((-0.055, "iron"), (0.0, "steel"), (0.055, "iron")):
        places, faces = [], []
        for i, (x, z) in enumerate(leaf):
            before, after = leaf[max(0, i - 1)], leaf[min(len(leaf) - 1, i + 1)]
            way = math.hypot(after[0] - before[0], after[1] - before[1])
            nx, nz = -(after[1] - before[1]) / way, (after[0] - before[0]) / way
            for w, d in ((0.038, -0.025), (0.038, 0.025), (-0.038, 0.025), (-0.038, -0.025)):
                places.append((x + nx * w, y + d, z + nz * w))
        for i in range(len(leaf) - 1):
            for k in range(4):
                l = (k + 1) % 4
                faces.append((4 * i + k, 4 * i + l, 4 * i + 4 + l, 4 * i + 4 + k))
        last = 4 * (len(leaf) - 1)
        faces += [(3, 2, 1, 0), (last, last + 1, last + 2, last + 3)]
        still.add(places, faces, of)
    for x in (-1, 1):
        still.add(*block((0.075, 0.19, 0.20), (x * 0.176, 0, middle), 0.010), "iron")
    # The ring that turns, its coils one beside the other, and the copper that is rubbed.
    at = (0, 0, middle)
    lid.add(*ringed(0.128, 0.075, 0.13, 28, at), "copper")
    for i in range(10):
        a = 2 * math.pi * i / 10
        to = Matrix.Translation(at) @ Matrix.Rotation(a, 4, "Y")
        lid.add(*block((0.020, 0.150, 0.072), (0, 0, 0.102), 0.004), "ink", to)
        lid.add(*block((0.010, 0.050, 0.030), (0, -0.115, 0.042)), "ink", to)
    lid.add(*disc([(0.012, -0.10), (0.050, -0.10), (0.050, 0.155), (0.044, 0.162), (0.012, 0.162)], 20, at), "brass")
    lid.add(*disc([(0.013, 0.16), (0.013, 0.20)], 8, at), "steel")
    # The two brushes that grind on it.
    for x in (-1, 1):
        still.add(*block((0.022, 0.030, 0.17), (x * 0.115, -0.175, high + 0.125), 0.004), "brass")
        brush = [(x * 0.118, -0.150, middle + 0.02), (x * 0.085, -0.142, middle + 0.022), (x * 0.052, -0.138, middle + 0.012)]
        still.add(*tube(brush, [0.013, 0.013, 0.010], 6), "copper")
        still.add(*ball(0.020, (x * 0.115, -0.175, high + 0.222), n=8, m=5), "brass")
    for k, spots in enumerate((((-0.060, 0.020, 0.075), (0.068, -0.004, 0.045)), ((0.060, 0.022, 0.080), (-0.085, 0.045, 0.036)), ((-0.056, -0.006, 0.060), (0.064, 0.040, 0.066)))):
        for x, z, r in spots:
            sparks[k].add(*star(r, (x, -0.185, middle + z), 5), "glow-lit")
    objects = [still.built(40), lid.built(40), *(it.built(40) for it in sparks)]
    kit.opened(objects, far=0.08, least=0.6)
    kit.told("dynamo", objects, "dynamo")


# --- its lines, in the sand and on a sheet ---


def lines(part, of, to, r):
    """As one draws it: the ring, the iron in it, four coils and which way it goes."""
    flat = lambda x, y: (x, y, 0.0)
    rod = lambda points, closed=False, thick=r: part.add(*tube([flat(*p) for p in points], thick, 5, closed), of, to)
    ring = lambda q, n: [(q * math.cos(2 * math.pi * i / n), q * math.sin(2 * math.pi * i / n)) for i in range(n)]
    rod(ring(0.50, 36), True)
    rod(ring(0.20, 20), True)
    for k in range(4):
        a = math.pi / 2 * k
        cos, sin = math.cos(a), math.sin(a)
        put = lambda x, y: (x * cos - y * sin, x * sin + y * cos)
        rod([put(x, y) for x, y in ((-0.085, 0.49), (-0.085, 0.425), (0.085, 0.405), (-0.085, 0.375), (0.085, 0.350), (-0.085, 0.320), (0.085, 0.295))])
    # The arrow round the iron.
    way = [(0.13 * math.cos(a), 0.13 * math.sin(a)) for a in (math.radians(200 - 25 * i) for i in range(10))]
    rod(way, thick=r * 1.15)
    x, y = way[-1]
    rod([(x + 0.035, y + 0.055), (x, y), (x - 0.065, y + 0.030)], thick=r * 1.15)


def sketch(of):
    kit.fresh()
    still = Part("still")
    if of == "sand":
        places, faces = lathe([(0.74, 0.0), (0.70, 0.010), (0.55, 0.013)], 28, False)
        still.add(places, faces, "sand")
        lines(still, "sand-deep", Matrix.Translation((0, 0, 0.014)) @ Matrix.Scale(1.18, 4), 0.012)
    else:
        lean = Matrix.Translation((0, 0.06, 1.12)) @ Matrix.Rotation(math.pi / 2 - 0.10, 4, "X")
        still.add(*block((1.22, 1.22, 0.022), (0, 0, 0), 0.004), "walnut", lean)
        still.add(*block((1.14, 1.14, 0.006), (0, 0, 0.0135)), "paper", lean)
        lines(still, "ink", lean @ Matrix.Translation((0, 0, 0.018)), 0.0095)
        for x in (-1, 1):
            still.add(*tube([(x * 0.40, -0.02, 0), (x * 0.26, 0.10, 1.05), (x * 0.10, 0.20, 1.80)], 0.020, 6), "pine")
        still.add(*tube([(0, 0.52, 0), (0, 0.22, 1.74)], 0.020, 6), "pine")
        still.add(*block((1.00, 0.07, 0.030), (0, -0.045, 0.488), 0.006), "pine")
    objects = [still.built(40)]
    kit.opened(objects, far=0.04, least=0.7)
    kit.told(f"motorsketch-{of}", objects, f"motorsketch-{of}")
