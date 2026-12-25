"""A comb that has been somebody a moment ago: a deeper rose than she wears, so that it is seen before cherry trees."""
import math

import kit
from kit import Part, ball, rings

WIDE, HIGH, THICK = 0.172, 0.112, 0.013
TEETH = 15


def built():
    kit.fresh()
    still = Part("still")
    many = 20
    # Its back is an arch over the teeth.
    loops = []
    for i in range(many + 1):
        t = 2 * i / many - 1
        x = t * WIDE / 2 * (1 - 0.012 * abs(t) ** 6)
        top = 0.066 + (HIGH - 0.066) * math.sqrt(max(0, 1 - 0.93 * abs(t) ** 2.4))
        foot = 0.052
        half = THICK / 2
        loops.append([(x, -half * 0.8, foot), (x, half * 0.8, foot), (x, half, foot + 0.010), (x, half * 0.6, top - 0.003), (x, 0, top), (x, -half * 0.6, top - 0.003), (x, -half, foot + 0.010)])
    places, faces = rings([loop[::-1] for loop in loops])
    still.add(places, [f[::-1] for f in faces], "lacquer-rose")
    # A band as dark as her sash is.
    for s in (-1, 1):
        still.add(*kit.block((WIDE * 0.985, 0.0026, 0.011), (0, s * THICK * 0.53, 0.068), 0.001), "enamel-navy")
    for i in range(TEETH):
        t = 2 * i / (TEETH - 1) - 1
        x = t * (WIDE / 2 - 0.0045)
        wide = 0.0036 if abs(t) < 0.99 else 0.0050
        still.add(*rings([[(x + a * wide * r, b * 0.0044 * r, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, r in ((0, 0.45), (0.012, 0.9), (0.056, 1))]), "lacquer-rose")
    # A cherry blossom, for those who watch and for whoever holds it.
    for s in (-1, 1):
        for k in range(5):
            a = math.pi / 2 + 2 * math.pi * k / 5
            still.add(*ball(0.0082, (0.0095 * math.cos(a), s * THICK * 0.50, 0.090 + 0.0095 * math.sin(a)), (1, 0.38, 1), 7, 4), "enamel-white")
        still.add(*ball(0.0045, (0, s * THICK * 0.66, 0.090), (1, 0.7, 1), 6, 4), "amber")
    objects = [still.built(36)]
    kit.opened(objects, far=0.02, least=0.65)
    kit.told("comb", objects, "comb")
