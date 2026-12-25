"""Moves the sides of the abbey's pieces (./abbey.py) to where the survey has them, and says how well they lie.
  bun scripts/mont/make.ts tune
Its numbers are to be put into ./abbey.py by hand: one looks at them first."""
import pathlib
import sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).parent))
sys.dont_write_bytecode = True
import roofs
from abbey import PIECES, planes_of, walks
from survey import region

X, Y, TOP, GROUND = region(-110, 24, -34, 62)


def moved(poly, k, out):
    """The polygon with its side k moved outwards; its neighbours keep their directions."""
    p = np.array(poly, float)
    n = len(p)
    a, b = p[k], p[(k + 1) % n]
    normal = np.array([(b - a)[1], -(b - a)[0]]) / np.linalg.norm(b - a) * out

    def meet(p1, p2, q1, q2):
        u, v = p2 - p1, q2 - q1
        across = u[0] * v[1] - u[1] * v[0]
        if abs(across) < 1e-3 * np.linalg.norm(u) * np.linalg.norm(v):
            return p1
        return p1 + u * (((q1 - p1)[0] * v[1] - (q1 - p1)[1] * v[0]) / across)

    p[k], p[(k + 1) % n] = meet(a + normal, b + normal, p[k - 1], a), meet(b + normal, a + normal, b, p[(k + 2) % n])
    return [tuple(place) for place in p]


def laid(kind, poly, under):
    """The heights with the piece on what lies under it."""
    there = roofs.within(poly, X, Y)
    out = under.copy()
    out[there] = np.maximum(under[there], roofs.height(planes_of(kind, poly), X[there], Y[there]))
    return out


def miss(top, box):
    return np.minimum(np.abs(top - TOP), 4)[box].sum()


def said(name, off):
    size = np.abs(off)
    print(f"[mont] {name:15s} cells {len(off):5d}  off by {np.median(off):+.2f}  median {np.median(size):.2f}  "
          f"90% {np.percentile(size, 90):5.2f}  within 1 m {np.mean(size < 1):.0%}")


def main():
    frames = {name: (piece.kind, piece.poly) for name, piece in PIECES.items()}
    ring = [("slope", poly) for poly in walks()]
    for step in (0.5, 0.25):
        for name, (kind, poly) in frames.items():
            under = GROUND.copy()
            for other, (k, p) in frames.items():
                if other != name:
                    under = laid(k, p, under)
            for k, p in ring:
                under = laid(k, p, under)
            corners = np.array(poly)
            box = (X > corners[:, 0].min() - 3) & (X < corners[:, 0].max() + 3) & \
                (Y > corners[:, 1].min() - 3) & (Y < corners[:, 1].max() + 3)
            best = miss(laid(kind, poly, under), box)
            for side in range(len(poly)):
                for out in (step, -step):
                    for _ in range(4):
                        other = moved(poly, side, out)
                        score = miss(laid(kind, other, under), box)
                        if score > best - 1 or roofs.area(other) < 4:
                            break
                        best, poly = score, other
            frames[name] = (kind, poly)
    top = GROUND.copy()
    for kind, poly in [*frames.values(), *ring]:
        top = laid(kind, poly, top)
    for name, (kind, poly) in frames.items():
        there = roofs.within(poly, X, Y)
        said(name, (top - TOP)[there])
        print("[mont]", ", ".join(f"({a:.1f}, {b:.1f})" for a, b in poly))


if __name__ == "__main__":
    main()
