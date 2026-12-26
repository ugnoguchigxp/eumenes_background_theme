"""A robot that is there for one thing alone, to lay a mat of fluff on a battery, and such a mat by itself."""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, block, lathe, tube

SHOULDER = (0.42, 0, 0.44)
PACK = (-0.265, 0, 0.60)
# Where its elbow and its wrist are: it has hung the mat over its own arm, lays it down as it should, or has nothing to do any more.
ARM = {
    "misses": ((0.36, 0, 1.12), (-0.26, 0, 1.08)),
    "places": ((0.44, 0, 1.13), (-0.265, 0, 1.00)),
    "rests": ((0.30, 0, 1.13), (0.02, 0, 0.88)),
}


def tuft(part, at, seed, r=0.056):
    """Bits of fluff, no two of them alike."""
    wave = lambda k: math.sin(seed * 12.9898 + k * 78.233) * 0.5 + 0.5
    aside = Vector((wave(3) - 0.5, wave(4) - 0.5, wave(5) - 0.5)) * r * 0.5
    part.add(*ball(r * (0.92 + 0.34 * wave(1)), Vector(at) + aside, (1, 1, 1), 8, 5), "enamel-white")


def laid(part, many, step, place):
    """A mat out of tufts, `place` says where each is."""
    across, along = many
    for i in range(across):
        for k in range(along):
            tuft(part, place((i - (across - 1) / 2) * step, (k - (along - 1) / 2) * step), i * 17 + k * 5 + 1)


def robot(does):
    kit.fresh()
    still = Part("still")
    elbow, wrist = ARM[does]
    # The battery, on a frame of steel: cells under a lid with ribs, and the plugs that it is joined by.
    x, _, z = PACK
    still.add(*block((0.74, 0.50, 0.115), (x, 0, z), 0.012), "steel")
    for i in range(6):
        still.add(*block((0.020, 0.46, 0.010), (x - 0.275 + i * 0.11, 0, z + 0.061)), "enamel-grey")
    for s in (-1, 1):
        still.add(*block((0.060, 0.022, 0.040), (x + s * 0.22, -0.258, z), 0.004), "amber")
        for b in (-1, 1):
            still.add(*tube([(x + s * 0.31, b * 0.19, 0.0), (x + s * 0.31, b * 0.19, z - 0.055)], 0.020, 6), "iron")
        still.add(*tube([(x + s * 0.31, -0.19, 0.16), (x + s * 0.31, 0.19, 0.16)], 0.013, 5), "iron")
    still.add(*tube([(x - 0.31, -0.19, 0.16), (x + 0.31, -0.19, 0.16)], 0.013, 5), "iron")
    # The robot: a foot screwed to the floor, and an arm of two parts, thick where it turns.
    sx, _, sz = SHOULDER
    still.add(*lathe([(0.210, 0), (0.210, 0.030), (0.200, 0.040), (0.140, 0.046), (0.125, 0.120), (0.115, 0.330)], 18, True, True), "iron", Matrix.Translation((sx, 0, 0)))
    flat = Matrix.Rotation(math.pi / 2, 4, "X")
    for at, r, wide in ((SHOULDER, 0.120, 0.120), (elbow, 0.088, 0.100), (wrist, 0.058, 0.072)):
        still.add(*lathe([(r - 0.012, -wide), (r, -wide + 0.012), (r, wide - 0.012), (r - 0.012, wide)], 16), "enamel-rust", Matrix.Translation(at) @ flat)
        still.add(*lathe([(r * 0.52, wide), (r * 0.52, wide + 0.010)], 12, False, True), "iron", Matrix.Translation(at) @ flat)
    still.add(*tube([SHOULDER, elbow], [0.088, 0.070], 12), "enamel-rust")
    still.add(*tube([elbow, wrist], [0.062, 0.046], 12), "enamel-rust")
    # Its hand, always straight down, and the eye above it with which it looks for the fluff.
    wx, _, wz = wrist
    still.add(*tube([(wx, 0, wz - 0.03), (wx, 0, wz - 0.125)], 0.030, 10), "steel")
    still.add(*block((0.150, 0.056, 0.026), (wx, 0, wz - 0.132), 0.005), "iron")
    apart = 0.032 if does == "rests" else 0.062
    for s in (-1, 1):
        still.add(*block((0.018, 0.046, 0.080), (wx + s * apart, 0, wz - 0.182), 0.004), "steel")
    still.add(*block((0.076, 0.070, 0.062), (wx - 0.010, -0.098, wz + 0.030), 0.010), "enamel-white")
    still.add(*lathe([(0.026, 0), (0.026, 0.014), (0.018, 0.018)], 12, False, True), "ink" if does == "rests" else "enamel-teal", Matrix.Translation((wx - 0.010, -0.132, wz + 0.030)) @ flat)
    # The fluff.
    if does == "misses":
        way = (Vector(wrist) - Vector(elbow)).normalized()
        mid = (Vector(wrist) + Vector(elbow)) / 2

        def hung(u, v):
            # Over the arm, and down on both sides of it.
            r, bend = 0.088, 0.088 * math.pi / 2
            if abs(v) < bend:
                y, up = r * math.sin(v / r), r * math.cos(v / r)
            else:
                y, up = math.copysign(r, v), -(abs(v) - bend)
            return mid + way * u + Vector((0, y, up))

        laid(still, (5, 8), 0.076, hung)
    elif does == "places":
        laid(still, (8, 5), 0.080, lambda u, v: (x + u, v, z + 0.085))
    objects = [still.built(40)]
    kit.opened(objects, far=0.12)
    kit.told(f"fluffbot-{does}", objects, f"fluffbot-{does}")


def mat():
    kit.fresh()
    still = Part("still")
    laid(still, (6, 4), 0.078, lambda u, v: (u, 0, 0.1920 + v))
    # (Where hands take it, it is as thick on both sides.)
    for s in (-1, 1):
        still.add(*ball(0.060, (s * 0.208, 0, 0.192), (1, 1, 1), 8, 5), "enamel-white")
    objects = [still.built(50)]
    kit.opened(objects, far=0.05, least=0.7)
    kit.told("fluff", objects, "fluff")
