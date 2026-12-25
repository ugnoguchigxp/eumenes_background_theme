"""The visitor's way as a whole: over the bridge, up the street and the great stairs, through the abbey from the top down,
over the gardens and the ramparts back to the gate. Its floor is what ./build.py finds under it. And what is shown of the
abbey's outside on each part of it: where one is inside, that is gone."""
import numpy as np

import bridge
from church import SHELLS
from frame import church
from gates import CLIMB, SILL, gate
from rooms import uv_of
from street import DOWN, drawn
from upper import CHOIR, CHURCH, CLOISTER, DEGREES, RING, WALK
from lower import CRYPT, GUESTS, KNIGHTS, LOW, PROMENADE, rooms

ALL = tuple(SHELLS)
# In rooms whose doors all lead to other rooms nothing at all is left of what stands outside.
CLOSED = ("", *SHELLS)
# The places on the street where the great stairs begin, where one comes in from the gardens, and where one leaves them
# for the ramparts.
FOOT, FROM_GARDENS, TO_RAMPARTS = (55.3, 50.1), (10.7, 62.8), (27.9, 76.7)


def walk(k):
    """The middle of the walk round the choir, beside its pier k."""
    (a, b), (c, d) = RING[k], WALK[k]
    return a * 0.46 + c * 0.54, b * 0.46 + d * 0.54, CHOIR


# In the church's frame, with heights: (name of what begins here, its outsides that are gone, places).
INSIDE = [
    ("guards", ("plain", "hall", "courts"), [(46.0, -6.4, SILL), (44.0, -6.6, 60.9), (41.0, -6.3, 61.9), (38.0, -6.1, 63.06)]),
    ("degrees", ("plain", "courts", "hall"), [*DEGREES, (-26.4, -19.0, 80.1)]),
    ("house", ("plain", "courts", "house"), [(-27.0, -14.6, 80.1), (-28.2, -12.2, 80.1), (-30.4, -12.1, 80.1), (-34.4, -12.2, 80.1), (-35.6, -11.2, 80.1), (-35.9, -9.4, 80.0)]),
    ("terrace", ("plain",), [(-38.6, -7.8, CHURCH), (-44.0, -6.6, CHURCH), (-49.0, -2.6, CHURCH), (-49.4, 2.6, CHURCH), (-45.4, 5.6, CHURCH),
                             (-41.0, 3.2, CHURCH), (-37.8, 0.4, CHURCH), (-34.0, 0.0, CHURCH)]),
    ("porch", ("plain", "church"), [(-30.2, 0.0, CHURCH), (-28.0, -0.1, CHURCH)]),
    ("nave", ALL, [(-22.0, -0.5, CHURCH), (-10.0, -0.5, CHURCH), (-3.0, -1.4, CHURCH), (1.6, -4.4, CHURCH), (3.4, -7.4, CHURCH)]),
    ("choir", ALL, [(6.4, -7.7, CHOIR), walk(9), walk(8), walk(7), walk(6), walk(5), walk(4), walk(3), walk(2), walk(1), walk(0), (6.4, 6.9, CHOIR),
                    (3.2, 6.9, CHURCH), (-1.4, 6.3, CHURCH), (-6.0, 6.3, CHURCH), (-9.0, 6.4, CHURCH), (-10.2, 7.6, CHURCH)]),
    ("link", ALL, [(-10.2, 10.0, CHURCH), (-10.2, 14.2, CHURCH), (-10.0, 16.4, CLOISTER), (-10.0, 18.6, CLOISTER)]),
    # (Round the cloister, against the sun.)
    ("cloister", ("plain", "round-cloister"), [(-9.6, 20.9, CLOISTER), (-7.0, 21.3, CLOISTER), (2.0, 20.6, CLOISTER), (4.1, 21.4, CLOISTER), (5.0, 26.0, CLOISTER),
                               (5.9, 34.6, CLOISTER), (4.8, 36.6, CLOISTER), (-4.0, 38.4, CLOISTER), (-14.8, 40.2, CLOISTER), (-16.7, 38.8, CLOISTER),
                               (-18.4, 31.4, CLOISTER), (-19.9, 24.0, CLOISTER), (-18.6, 21.9, CLOISTER), (-9.0, 21.4, CLOISTER), (2.0, 20.7, CLOISTER),
                               (4.0, 21.4, CLOISTER), (5.0, 26.6, CLOISTER), (5.7, 29.8, CLOISTER)]),
    ("threshold", ALL, [(6.9, 30.8, CLOISTER), (9.6, 30.8, CLOISTER)]),
    ("refectory", CLOSED, [(11.2, 30.7, CLOISTER), (16.0, 29.6, CLOISTER), (36.0, 26.2, CLOISTER), (39.6, 25.0, CLOISTER),
                        (39.0, 23.0, CLOISTER), (35.0, 23.4, CLOISTER), (17.0, 26.4, CLOISTER), (14.8, 25.6, CLOISTER)]),
    ("down", CLOSED, [(14.6, 24.0, CLOISTER), (14.4, 21.6, CLOISTER), (22.4, 20.3, 75.0), (24.0, 19.7, 75.0), (24.5, 18.4, 75.0), (23.7, 17.2, 75.0), (22.2, 16.9, 75.0), (13.0, 18.4, 70.9),
                   (11.3, 19.8, 70.9), (11.4, 21.2, 70.9), (11.6, 24.0, GUESTS)]),
    ("guests", CLOSED, [(11.8, 27.0, GUESTS), (12.4, 30.6, GUESTS), (15.4, 31.4, GUESTS), (20.0, 30.2, GUESTS), (37.0, 27.4, GUESTS), (40.6, 25.4, GUESTS), (39.0, 22.6, GUESTS),
                     (34.0, 23.0, GUESTS), (31.4, 22.2, GUESTS), (31.2, 20.6, GUESTS), (31.0, 18.4, GUESTS), (30.4, 16.8, GUESTS)]),
    ("crypt", CLOSED, [(27.7, 16.6, GUESTS), (21.0, 16.2, GUESTS), (15.6, 14.6, 71.6), (15.0, 13.2, 72.0), (15.0, 9.0, CRYPT), (14.9, 7.2, CRYPT), walk(2)[:2] + (CRYPT,),
                    walk(3)[:2] + (CRYPT,), walk(4)[:2] + (CRYPT,), walk(5)[:2] + (CRYPT,), walk(6)[:2] + (CRYPT,), walk(7)[:2] + (CRYPT,),
                    walk(8)[:2] + (CRYPT,), (11.0, -7.4, CRYPT), (8.9, -7.6, CRYPT)]),
    ("martin", CLOSED, [(6.4, -7.7, CRYPT), (5.8, -9.4, 71.8), (5.4, -11.4, KNIGHTS), (4.0, -11.8, KNIGHTS), (1.6, -13.6, KNIGHTS), (-1.6, -14.4, KNIGHTS),
                     (-4.2, -13.2, KNIGHTS), (-9.0, -13.4, KNIGHTS), (-14.0, -14.6, KNIGHTS), (-17.7, -15.0, KNIGHTS)]),
    ("ossuary", CLOSED, [(-20.4, -14.9, KNIGHTS), (-22.8, -14.6, KNIGHTS), (-25.0, -14.8, KNIGHTS), (-27.4, -14.6, KNIGHTS), (-29.6, -15.0, KNIGHTS)]),
    ("stephen", CLOSED, [(-31.6, -15.0, KNIGHTS), (-33.4, -14.9, KNIGHTS), (-42.8, -14.5, KNIGHTS), (-43.9, -14.4, KNIGHTS)]),
    ("through", CLOSED, [(-47.4, -14.2, KNIGHTS), (-49.6, -12.2, 71.2), (-50.0, -8.0, 71.6), (-50.0, -1.6, 71.8), (-50.0, 1.4, 72.9), (-50.0, 6.6, 73.1),
                      (-50.0, 10.0, PROMENADE), (-49.8, 12.6, PROMENADE), (-47.6, 15.6, PROMENADE)]),
    ("promenade", CLOSED, [(-46.0, 16.4, PROMENADE), (-24.0, 16.4, PROMENADE), (-21.3, 16.4, PROMENADE), (-18.4, 16.4, PROMENADE), (-17.0, 17.2, PROMENADE),
                        (-15.9, 18.8, 74.2), (-15.4, 21.0, 73.0), (-15.4, 23.1, 73.0)]),
    ("knights", CLOSED, [(-15.2, 27.8, KNIGHTS), (-14.2, 29.2, KNIGHTS), (-12.6, 28.6, KNIGHTS), (1.0, 26.2, KNIGHTS), (4.4, 26.6, KNIGHTS), (5.4, 30.0, KNIGHTS),
                      (3.4, 31.9, KNIGHTS), (-8.0, 33.8, KNIGHTS), (-10.6, 35.0, KNIGHTS), (-8.6, 38.4, KNIGHTS), (-6.0, 38.0, KNIGHTS), (4.0, 36.1, KNIGHTS),
                      (6.6, 35.2, KNIGHTS)]),
    ("newel", CLOSED, "newel"),
    ("almonry", CLOSED, [(12.0, 32.2, LOW), (17.0, 31.0, LOW), (36.0, 27.8, LOW), (40.4, 25.8, LOW), (39.4, 22.6, LOW), (35.0, 22.9, LOW), (17.0, 26.0, LOW),
                      (12.4, 28.0, LOW), (9.8, 31.4, LOW)]),
    ("cellar", ALL, [(6.9, 31.0, LOW), (4.0, 31.7, LOW), (-10.0, 34.1, LOW), (-15.0, 34.8, LOW), (-17.7, 35.0, LOW)]),
    ("door", ("plain", "round-cloister", "round-refectory"), [(-19.4, 35.3, LOW), (-20.9, 35.6, LOW), (-22.8, 35.9, LOW), (-24.0, 36.1, 61.9)]),
]
# Over the gardens on the north, and down to the great stairs: in the island's frame.
GARDENS = [(*church(u, v), z) for u, v, z in (
    (-30.6, 37.2, 58.3), (-37.0, 37.9, 58.2), (-45.4, 39.6, 54.2), (-50.6, 41.8, 51.2), (-51.8, 44.8, 49.6), (-49.0, 46.9, 49.0), (-46.0, 47.6, 49.0),
    (-36.0, 47.4, 49.3), (-22.0, 47.4, 49.6), (-8.0, 46.8, 49.5), (6.0, 46.6, 49.5), (20.0, 46.0, 49.5), (31.0, 43.6, 49.4), (39.0, 41.6, 49.2),
    (44.0, 40.6, 49.0))] + [(-6.0, 59.9, 49.0), (0.0, 60.4, 48.8), (5.0, 61.7, 45.9), (8.8, 62.9, 44.0)]
# Where there is a roof over it.
ROOFED = ("climb", "guards", "house", "nave", "choir", "link", "cloister", "threshold", *(name for name, gone, _ in INSIDE if gone == CLOSED), "cellar")
# Those that the sun itself does not come into: its light would find its way in wherever two of them meet.
DEEP = [*(name for name, gone, _ in INSIDE if gone == CLOSED and name != "refectory"), "cellar"]
# What draws the eyes on some of its parts: in the church's frame.
SIGHTS = {"stairs": (49.5, 5.6, 64.0), "degrees": (1.0, -23.5, 83.0), "terrace": (-160.0, 30.0, 70.0), "nave": (15.0, -0.4, 93.0),
          "refectory": (43.0, 24.7, 84.0), "crypt": (14.0, -0.3, 75.6), "martin": (6.4, -15.0, 74.0), "ossuary": (-25.4, -21.3, 73.4),
          "cloister": (-7.0, 30.0, 80.0)}


def legs(street, walk):
    """The way in its parts: name, what is gone there, and its places, a metre apart in all. `walk`: the middle of the one on
    the ramparts (./ramparts.py)."""
    def on(x, y):
        return street.near(x, y)

    def line(a, b):
        step = 2 if b > a else -2
        return [(*street.at[k], street.high[k]) for k in range(a, b, step)]

    end = len(street.at) - 1
    parts = [("bridge", (), [(*p, None) for p in bridge.way() if p[1] < street.at[4][1] - 2 or p[0] < street.at[4][0] - 2]),
             ("village", ("plain",), line(4, on(*FOOT))),
             ("stairs", ("plain",), line(on(*FOOT), end - 16)),
             ("gate", ("plain", "hall"), [(10.6, 45.6, 51.7), (*gate(56.2, 20.2), 51.7), *((*gate(u, v), z) for u, v, z in ((55.4, 17.4, 51.7), (52.6, 12.4, 51.7), *CLIMB[:2]))]),
             ("climb", ("plain", "hall"), [(*gate(u, v), z) for u, v, z in CLIMB[2:]])]
    for name, gone, places in INSIDE:
        places = rooms["newel"] if places == "newel" else places
        parts.append((name, gone, [(*(gate(u, v) if name == "guards" else church(u, v)), z) for u, v, z in places]))
    parts.append(("gardens", ("plain",), GARDENS))
    parts.append(("descent", ("plain",), line(on(*FROM_GARDENS), on(*TO_RAMPARTS))))
    parts.append(("ramparts", ("plain",), [(29.8, 80.2, 35.6), (31.6, 82.8, 35.8), *(tuple(p) for p in walk[1::2]), *DOWN, (22.6, -96.4, 8.2), (20.4, -96.7, 8.2)]))
    return parts


def even(parts):
    """Places a metre apart along the whole, rounded where it bends; of each the number of its part."""
    p = np.array([(x, y, np.nan if z is None else z) for _, _, places in parts for x, y, z in places], float)
    whose = np.concatenate([[k] * len(places) for k, (_, _, places) in enumerate(parts)])
    lost = np.isnan(p[:, 2])
    p[lost, 2] = np.interp(np.flatnonzero(lost), np.flatnonzero(~lost), p[~lost, 2])
    fine = drawn(np.c_[p, whose], 1.0, 2)
    return fine[:, :3], np.round(fine[:, 3]).astype(int)
