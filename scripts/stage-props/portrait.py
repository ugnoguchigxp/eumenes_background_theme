"""A small painting in its frame, that stands on its lower edge: of a fool, in a cheap frame, or of a lady, in a fine one."""
import math

from mathutils import Matrix

import kit
from kit import Part, ball, block, spiral, tube

WIDE, HIGH = 0.230, 0.290
INNER = (0.176, 0.236)


def frame(part, rows, of):
    """A moulding all round the picture: rows of (metres in from the outer edge, -y)."""
    loops = []
    for inside, y in rows:
        w, h = WIDE / 2 - inside, HIGH / 2 - inside
        loops.append([(-w, y, HIGH / 2 - h), (w, y, HIGH / 2 - h), (w, y, HIGH / 2 + h), (-w, y, HIGH / 2 + h)])
    places, faces = kit.rings(loops, False, False)
    part.add(places, faces, of)


def built(of, image):
    kit.fresh()
    kit.picture("painting", image)
    still = Part("still")
    fine = of == "lady"
    metal = "gold" if fine else "pine"
    edge = (WIDE - INNER[0]) / 2
    rows = [(0, 0.012), (0, -0.004), (0.004, -0.010), (0.010, -0.011), (0.014, -0.006), (0.019, -0.006), (0.023, -0.009), (edge, -0.004), (edge, 0.0)]
    if not fine:
        rows = [(0, 0.012), (0, -0.008), (0.002, -0.010), (edge - 0.002, -0.010), (edge, -0.008), (edge, 0.0)]
    frame(still, rows, metal)
    w, h = INNER
    mid = HIGH / 2
    still.add([(-w / 2, -0.001, mid - h / 2), (w / 2, -0.001, mid - h / 2), (w / 2, -0.001, mid + h / 2), (-w / 2, -0.001, mid + h / 2)],
              [(0, 1, 2, 3)], "painting", uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
    still.add([(-WIDE / 2, 0.012, 0), (WIDE / 2, 0.012, 0), (WIDE / 2, 0.012, HIGH), (-WIDE / 2, 0.012, HIGH)], [(3, 2, 1, 0)], "back")
    if fine:
        for x in (-1, 1):
            for z in (-1, 1):
                at = Matrix.Translation((x * (WIDE / 2 - 0.013), -0.012, mid + z * (HIGH / 2 - 0.013))) @ Matrix.Diagonal((x, 1, z, 1))
                still.add(*ball(0.0085, scale=(1, 0.6, 1), n=8, m=5), "gold-deep", at)
                for turn in (0, 1):
                    swing = Matrix.Rotation(-math.pi / 2, 4, "Y") if turn else Matrix()
                    line = [(-p.x - 0.012, 0, p.z * 0.8) for p in spiral(0.011, 1.3, 13)]
                    still.add(*tube(line, 0.0026, 5), "gold-deep", at @ swing)
        for s in (-1, 1):
            still.add(*ball(0.010, (0, -0.010, mid + s * (HIGH / 2 - 0.012)), (1.7, 0.6, 0.8), 10, 5), "garnet")
    else:
        for x in (-1, 1):
            for z in (-1, 1):
                still.add(*ball(0.0032, (x * (WIDE / 2 - 0.013), -0.0105, mid + z * (HIGH / 2 - 0.013)), n=6, m=3), "iron")
    # What it is put up with.
    still.add(*block((0.030, 0.006, 0.20), (0, 0.016, 0.11)), "back")
    objects = [still.built(35)]
    kit.opened(objects, far=0.03)
    kit.told(f"portrait-{of}", objects, f"portrait-{of}")
