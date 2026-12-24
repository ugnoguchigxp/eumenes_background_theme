"""A carp, straight, as it lies in the water: a theme bends it along z. Its paint says how much of a pattern it takes."""
import math

from joinery import disc, fresh, loft, sheet
from kit import Stuff, ink, shade

white = ink(196, 192, 184, tint=1.0, stuff=Stuff.PLASTIC)
belly = ink(208, 204, 196, tint=0.25, stuff=Stuff.PLASTIC)
fin = ink(212, 208, 202, tint=0.3, stuff=Stuff.LEAF)
eye = ink(26, 25, 26, stuff=Stuff.RUBBER)
# How high its middle line lies over the tips of its fins.
UP = 0.118


def carp(size, far):
    m = fresh()
    # Its sections from the mouth on: z, how far its back and its belly reach, and half its width.
    sections = [(0.3, -0.008, 0.024, 0.012), (0.286, 0.012, 0.03, 0.023), (0.25, 0.038, 0.042, 0.037), (0.2, 0.058, 0.053, 0.045),
                (0.12, 0.072, 0.062, 0.049), (0.03, 0.07, 0.062, 0.048), (-0.05, 0.057, 0.05, 0.039), (-0.12, 0.04, 0.036, 0.026),
                (-0.175, 0.03, 0.026, 0.015), (-0.205, 0.031, 0.027, 0.006)]
    if far:
        rows = [sections[i] for i in (0, 3, 5, 9)]
        loft(m, [[(0, UP + up, z), (wide, UP, z), (0, UP - down, z), (-wide, UP, z)] for z, up, down, wide in rows], white, first=True)
        sheet(m, [[(0, UP + 0.03, -0.2), (0, UP - 0.03, -0.2)], [(0, UP + 0.08, -0.3), (0, UP - 0.08, -0.3)]], fin)
        sheet(m, [[(-0.1, 0.075, 0.12), (0, 0.075, 0.17), (0.1, 0.075, 0.12)], [(-0.09, 0.07, 0.09), (0, 0.0, 0.0), (0.09, 0.07, 0.09)]], fin)
        return m
    sides = 10
    rings, paints = [], []
    for z, up, down, wide in sections:
        ring = []
        # (Its mouth lies low.)
        middle = min(0.0, (up - down) / 2) if z > 0.28 else 0.0
        for k in range(sides):
            t = math.tau * k / sides + math.pi / 2
            c, s = math.cos(t), math.sin(t)
            # (Fuller than an egg's section at its sides.)
            ring.append((math.copysign(abs(c) ** 0.85, c) * wide, UP + middle + (s * (up - middle) if s > 0 else s * (down + middle)), z))
        rings.append(ring)
    start = len(m.p)
    loft(m, rings, white, first=True, last=True)
    for i in range(start, len(m.p)):
        if m.n[i].y < -0.35:
            m.paint[i] = belly
    # The head has no scales: paler.
    for i in range(start, len(m.p)):
        if m.p[i].z > 0.21:
            m.paint[i] = shade(m.paint[i], 1.06)
    edge = shade(fin, 1.12)
    # Tail, back and belly fins, then those in pairs; rows go from the body out.
    sheet(m, [[(0, UP + 0.028, -0.19), (0, UP + 0.008, -0.2), (0, UP - 0.01, -0.2), (0, UP - 0.026, -0.19)],
              [(0, UP + 0.062, -0.245), (0, UP + 0.02, -0.24), (0, UP - 0.02, -0.24), (0, UP - 0.062, -0.245)],
              [(0, UP + 0.088, -0.296), (0, UP + 0.036, -0.272), (0, UP - 0.034, -0.272), (0, UP - 0.084, -0.3)]], [fin, fin, edge])
    # (The one on its back runs along a third of it, high before and low behind.)
    sheet(m, [[(0, UP + 0.066, 0.1), (0, UP + 0.066, 0.05), (0, UP + 0.06, -0.01), (0, UP + 0.05, -0.06), (0, UP + 0.036, -0.115)],
              [(0, UP + 0.104, 0.068), (0, UP + 0.13, 0.024), (0, UP + 0.106, -0.036), (0, UP + 0.08, -0.09), (0, UP + 0.056, -0.138)]], [fin, edge])
    sheet(m, [[(0, UP - 0.044, -0.055), (0, UP - 0.032, -0.115)], [(0, UP - 0.085, -0.105), (0, UP - 0.066, -0.14)]], [fin, edge])
    for s in (-1, 1):
        sheet(m, [[(s * 0.038, UP - 0.034, 0.185), (s * 0.038, UP - 0.044, 0.155)],
                  [(s * 0.092, UP - 0.06, 0.17), (s * 0.066, UP - 0.066, 0.118)],
                  [(s * 0.106, UP - 0.068, 0.135), (s * 0.088, UP - 0.072, 0.112)]], [fin, fin, edge])
        sheet(m, [[(s * 0.024, UP - 0.055, 0.045), (s * 0.02, UP - 0.055, 0.015)],
                  [(s * 0.05, UP - 0.1, 0.0), (s * 0.034, UP - 0.118, -0.03)]], [fin, edge])
        disc(m, (s * 0.0347, UP + 0.012, 0.252), (s, 0.2, 0.35), 0.0062, 7, eye)
        # Barbels.
        sheet(m, [[(s * 0.014, UP - 0.018, 0.292), (s * 0.0165, UP - 0.0165, 0.291)], [(s * 0.021, UP - 0.029, 0.297), (s * 0.0215, UP - 0.0285, 0.297)]],
              fin)
    return m


makers = {"carp": carp}
