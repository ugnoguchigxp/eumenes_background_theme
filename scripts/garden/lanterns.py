"""Three lanterns of stone, one of bronze that hangs. (Where two parts of one meet, both are closed: an open end turns
inside out when the shape is made plainer.)"""
import math

from kit import Stuff, ink, shade
from joinery import bar, crisp, disc, fresh, loft, round_, square, tunnel, turned

granite = ink(112, 108, 99, stuff=Stuff.STONE)
cut = crisp(granite)
worn = crisp(shade(granite, 0.88), 0.6)
# The light's room: dark by day, and it shines by night.
inside = crisp(ink(48, 45, 40, glow=0.6, stuff=Stuff.STONE))
bronze = ink(86, 80, 72, stuff=Stuff.METAL)


def firebox(mesh, r, y0, y1, half, low, high, round_hole, wall=cut):
    """Six-sided, a square window through from front to back, a round one in each of its other sides."""
    z = r * math.cos(math.pi / 6)
    # (Side k goes from corner k to the next: 1 looks to the front, 4 to the back.)
    tunnel(mesh, round_(r, y0, 6), round_(r, y1, 6), 1, 4, half, low, high, z, wall, inside)
    for k in (0, 2, 3, 5):
        t = math.pi / 3 * (k + 0.5)
        n = (math.cos(t), 0, math.sin(t))
        disc(mesh, (n[0] * (z + 0.002), (low + high) / 2, n[2] * (z + 0.002)), n, round_hole, 6, inside)


def snow_viewing(size, far):
    """Low and wide, for the edge of a pond: a round hat over three spread legs."""
    m = fresh()
    if far:
        turned(m, [(0.24, 0.0), (0.13, 0.27), (0.14, 0.4)], 4, granite)
        turned(m, [(0.33, 0.42), (0.04, 0.51), (0.0, 0.6)], 5, granite, first=True)
        return m
    # Legs: square, each a quarter of an arch, out and down.
    leg = fresh()
    rings = []
    for out, y, lean in ((0.0, 0.212, 0.0), (0.085, 0.206, 0.25), (0.15, 0.176, 0.72), (0.193, 0.115, 1.2), (0.212, 0.0, 1.5)):
        half, thick = 0.05, 0.031
        # (Across it, and along the way its back looks.)
        up = (math.sin(lean), math.cos(lean))
        rings.append([(w, max(0.0, y + up[1] * h), out + up[0] * h) for w, h in ((-half, -thick), (half, -thick), (half, thick), (-half, thick))])
    loft(leg, rings, crisp(granite, 0.5), True, True)
    m.repeat(leg, [(0, 0, 0, math.tau * k / 3, 0, 1, 1) for k in range(3)])
    turned(m, [(0.1, 0.225), (0.165, 0.25), (0.165, 0.272), (0.13, 0.29)], 6, cut, first=True, last=True)
    firebox(m, 0.125, 0.29, 0.402, 0.042, 0.315, 0.378, 0.016)
    # Its hat: a stout rim, and over it an even curve.
    turned(m, [(0.11, 0.402), (0.312, 0.405), (0.325, 0.438), (0.25, 0.462), (0.15, 0.494), (0.05, 0.514)], 13,
           crisp(worn, 0.0), first=True, last=True)
    turned(m, [(0.05, 0.5), (0.034, 0.524), (0.045, 0.548), (0.0, 0.6)], 6, granite)
    return m


def eaves(corner, middle, up, droop, sides=6):
    """A ring of a many-sided roof: its corners further out and higher than the middles of its sides."""
    out = []
    for k in range(sides * 2):
        t = math.pi * k / sides
        r, y = (corner, up) if k % 2 == 0 else (middle, up - droop)
        out.append((r * math.cos(t), y, r * math.sin(t)))
    return out


def tall_lantern(size, far):
    """As they stand in rows before a shrine: a foot, a round shaft, and a six-sided house with a curved roof."""
    m = fresh()
    if far:
        # (Foot, shaft and house, one over the other: as one piece it would have a waist.)
        turned(m, [(0.27, 0.0), (0.25, 0.23)], 4, granite, last=True, turn=0.5)
        turned(m, [(0.1, 0.23), (0.1, 1.1)], 3, granite)
        turned(m, [(0.17, 1.12), (0.17, 1.52)], 4, granite, first=True, turn=0.5)
        turned(m, [(0.32, 1.53), (0.07, 1.66), (0.0, 1.8)], 4, granite, first=True, turn=0.5)
        return m
    turned(m, [(0.27, 0.0), (0.27, 0.165), (0.24, 0.225), (0.165, 0.232), (0.16, 0.29)], 6, crisp(worn), last=True)
    # Its shaft, with a band at either end and one in the middle.
    turned(m, [(0.105, 0.29), (0.087, 0.31), (0.086, 0.7), (0.1, 0.722), (0.086, 0.744),
               (0.086, 1.05), (0.1, 1.065), (0.1, 1.115)], 7, crisp(granite, 0.12), True, True)
    turned(m, [(0.1, 1.1), (0.21, 1.17), (0.21, 1.237)], 6, cut, True, True)
    firebox(m, 0.156, 1.237, 1.505, 0.054, 1.315, 1.44, 0.042)
    loft(m, [eaves(0.15, 0.13, 1.505, 0.0), eaves(0.3, 0.253, 1.533, 0.018), eaves(0.3, 0.255, 1.577, 0.026),
             eaves(0.085, 0.074, 1.655, 0.0)], crisp(granite, 0.8), last=True)
    # Its jewel, in a dish.
    turned(m, [(0.064, 1.65), (0.07, 1.684)], 6, crisp(granite, 0.6), last=True)
    turned(m, [(0.046, 1.683), (0.07, 1.733), (0.05, 1.776), (0.0, 1.8)], 6, crisp(granite, 0.1))
    return m


def planted_lantern(size, far):
    """A square post let into the ground, with its light on top."""
    m = fresh()
    if far:
        loft(m, [square(0.062, 0.0), square(0.062, 1.04)], granite)
        loft(m, [square(0.085, 1.03), square(0.078, 1.19)], granite, first=True)
        loft(m, [square(0.15, 1.19), square(0.03, 1.25), square(0.03, 1.3)], granite, first=True, last=True)
        return m
    post = crisp(granite, 0.85)
    loft(m, [square(0.064, 0.0, 0.01), square(0.061, 1.0, 0.01)], [worn, post], last=True)
    loft(m, [square(0.075, 1.0, 0.012), square(0.094, 1.015, 0.014), square(0.094, 1.038, 0.014),
             square(0.08, 1.052, 0.012)], post, first=True, last=True)
    z = 0.074
    tunnel(m, square(z, 1.052), square(z, 1.19), 0, 2, 0.034, 1.087, 1.155, z, post, inside)
    for s in (-1, 1):
        disc(m, (s * (z + 0.002), 1.121, 0), (s, 0, 0), 0.033, 9, inside)
    loft(m, [square(0.12, 1.185, 0.01), square(0.152, 1.19, 0.014), square(0.152, 1.208, 0.014),
             square(0.05, 1.242, 0.008)], post, first=True, last=True)
    loft(m, [square(0.034, 1.242, 0.008), square(0.037, 1.288, 0.012), square(0.024, 1.3, 0.008)], post, True, True)
    return m


def hanging(size, far):
    """Of bronze, six-sided, its sides openwork, hung by a ring from the eaves."""
    m = fresh()
    if far:
        turned(m, [(0.1, 0.0), (0.095, 0.185), (0.125, 0.187), (0.03, 0.24), (0.0, 0.29)], 4, bronze, turn=0.5)
        return m
    edge = crisp(bronze, 0.9)
    pane = crisp(ink(104, 97, 86, glow=0.7, stuff=Stuff.GLASS))
    turned(m, [(0.1, 0.008), (0.1, 0.022), (0.08, 0.026)], 6, edge, first=True)
    foot = fresh()
    bar(foot, (0.083, 0.01, 0.0), (0.083, 0.0, 0.0), 0.03, 0.022, edge, up=(1, 0, 0), first=False)
    m.repeat(foot, [(0, 0, 0, math.tau * k / 6, 0, 1, 1) for k in range(6)])
    turned(m, [(0.087, 0.02), (0.087, 0.184)], 6, pane)
    # Its corners' posts, and the rail below the panes.
    post = fresh()
    bar(post, (0.088, 0.02, 0), (0.088, 0.184, 0), 0.008, 0.008, edge, up=(1, 0, 0), first=False, last=False)
    m.repeat(post, [(0, 0, 0, math.pi / 3 * k, 0, 1, 1) for k in range(6)])
    loft(m, [eaves(0.088, 0.076, 0.183, 0.0), eaves(0.128, 0.106, 0.192, 0.007), eaves(0.128, 0.106, 0.196, 0.007),
             eaves(0.1, 0.084, 0.199, 0.002), eaves(0.07, 0.06, 0.212, 0.0), eaves(0.034, 0.03, 0.237, 0.0)], crisp(bronze, 0.75), last=True)
    turned(m, [(0.036, 0.23), (0.034, 0.246), (0.022, 0.25), (0.026, 0.262), (0.0, 0.276)], 6, crisp(bronze, 0.1))
    # (Its last ring lies on its first.)
    loft(m, [[(math.cos(t) * r, 0.307 + math.sin(t) * r, z) for r, z in ((0.0365, 0.0042), (0.0365, -0.0042), (0.043, 0))]
             for t in (math.tau * k / 12 for k in range(13))], crisp(bronze, 0.0))
    return m


makers = {
    "lantern-snow": snow_viewing, "lantern-tall": tall_lantern, "lantern-planted": planted_lantern,
    "lantern-hanging": hanging,
}
