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
    # What it shows: plain strokes in the way of three figures, which nobody has to read.
    for i in range(3):
        x = 0.008 + i * 0.022
        for k in (-1, 0, 1):
            still.add(*block((0.013, 0.003, 0.0036), (x, -0.0222, high - 0.044 + k * 0.0115)), "ink")
        still.add(*block((0.0036, 0.003, 0.0266), (x + 0.0065, -0.0222, high - 0.044)), "ink")
    for row in range(4):
        for col in range(4):
            stuff = "enamel-rust" if col == 3 else "enamel-white"
            still.add(*block((0.026, 0.012, 0.024), (-0.054 + col * 0.036, -0.020, 0.030 + row * 0.038), 0.003), stuff)
    objects = [still.built(40)]
    kit.opened(objects, far=0.05, least=0.7)
    kit.told("calculator", objects, "calculator")
