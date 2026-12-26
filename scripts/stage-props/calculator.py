"""A pocket calculator from the eighties, a little larger than it was so that it is seen what it is."""
import kit
from kit import Part, block


def built():
    kit.fresh()
    still = Part("still")
    wide, high = 0.168, 0.252
    still.add(*block((wide, 0.030, high), (0, 0, high / 2), 0.006), "enamel-navy")
    still.add(*block((wide - 0.022, 0.004, 0.058), (0, -0.0165, high - 0.044)), "ink")
    still.add(*block((wide - 0.036, 0.004, 0.042), (0, -0.0195, high - 0.044)), "belly")
    # What it shows: the sum that is said of it in the tale of the ship.
    for i, strokes in enumerate(("abgcd", "abged", "fgbc")):
        x, z = 0.004 + i * 0.024, high - 0.044
        for stroke in strokes:
            if stroke in "agd":
                still.add(*block((0.014, 0.003, 0.0036), (x, -0.0222, z + {"a": 1, "g": 0, "d": -1}[stroke] * 0.0125)), "ink")
            else:
                side, half = {"b": (1, 1), "c": (1, -1), "e": (-1, -1), "f": (-1, 1)}[stroke]
                still.add(*block((0.0036, 0.003, 0.0130), (x + side * 0.0070, -0.0222, z + half * 0.0062)), "ink")
    for row in range(4):
        for col in range(4):
            stuff = "enamel-rust" if col == 3 else "enamel-white"
            still.add(*block((0.026, 0.012, 0.024), (-0.054 + col * 0.036, -0.020, 0.030 + row * 0.038), 0.003), stuff)
    objects = [still.built(40)]
    kit.opened(objects, far=0.05, least=0.7)
    kit.told("calculator", objects, "calculator")
