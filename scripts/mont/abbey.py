"""The abbey, piece by piece: the frame of each roof, terrace and court, as read off the survey and Corroyer's plan. What
its roof is like is not written here: ./roofs.py finds the planes that the survey's cells lie on. ./tune.py moves the
frames' sides to where the survey has them, and says how well they lie."""
from dataclasses import dataclass

import numpy as np

import roofs
from survey import cells_of


@dataclass
class Piece:
    # "flat"; "slope", one plane; "gable", two that meet over a ridge along the first side.
    kind: str
    # Where its walls begin.
    foot: float
    # Its corners, so that inside lies on the left as one goes round.
    poly: list
    # What lies on it; what stands under it is the abbey's stone.
    roof: str = "slate"


PIECES = {
    # The church.
    "nave": Piece("gable", 78, [(-67.7, -4.0), (-44.0, 2.1), (-47.1, 14.1), (-70.8, 8.0)]),
    "aisle-n": Piece("slope", 78, [(-70.4, 7.3), (-46.4, 13.5), (-47.7, 18.4), (-71.6, 12.2)]),
    "aisle-s": Piece("slope", 78, [(-65.6, -8.3), (-42.8, -2.4), (-44.1, 2.4), (-66.8, -3.5)]),
    "crossing-n": Piece("gable", 78, [(-33.3, 17.4), (-34.4, 21.6), (-48.5, 18.0), (-47.4, 13.8)]),
    "crossing-s": Piece("gable", 78, [(-30.4, 2.2), (-31.5, 6.5), (-44.4, 3.2), (-43.3, -1.1)]),
    "transept-n": Piece("gable", 76, [(-34.6, 21.3), (-36.9, 30.5), (-52.1, 26.6), (-49.7, 17.4)]),
    "transept-s": Piece("gable", 70, [(-26.4, -8.6), (-29.3, 2.5), (-43.4, -1.2), (-40.5, -12.2)]),
    "stair-s": Piece("flat", 78, [(-43.7, -5.4), (-40.2, -4.5), (-41.2, -0.4), (-44.8, -1.3)], "abbey"),
    "dormitory": Piece("gable", 76, [(-71.8, 12.0), (-59.6, 15.2), (-62.3, 25.3), (-74.5, 22.2)]),
    "lost-dormitory": Piece("flat", 66, [(-62.1, 14.7), (-49.8, 17.8), (-52.2, 27.1), (-64.5, 24.0)], "paved"),
    # The Merveille, on the north.
    "refectory": Piece("gable", 46, [(-39.0, 34.5), (-1.8, 38.2), (-3.0, 52.2), (-40.3, 48.5)]),
    "cloister": Piece("flat", 70, [(-61.9, 30.6), (-43.8, 33.2), (-44.0, 43.9), (-62.5, 42.5)], "garden"),
    "nw-turret": Piece("flat", 50, [(-72.9, 42.7), (-67.0, 42.9), (-67.0, 48.4), (-73.3, 48.0)], "abbey"),
    "west-link": Piece("slope", 58, [(-75.0, 21.4), (-65.1, 24.1), (-66.2, 30.3), (-76.1, 27.4)]),
    "annex-w": Piece("gable", 70, [(-36.2, 27.7), (-21.3, 28.9), (-21.7, 36.3), (-36.2, 35.1)]),
    "annex-e": Piece("slope", 70, [(-22.1, 29.9), (-5.0, 31.6), (-5.9, 38.0), (-22.4, 36.5)], "lead"),
    "foot-ne": Piece("slope", 40, [(-1.9, 41.0), (1.6, 41.0), (0.6, 53.6), (-3.0, 53.4)], "abbey"),
    # Between the chapels of the choir, the transepts and what lies beside them.
    "chapels-n": Piece("flat", 66, [(-35.6, 25.4), (-23.4, 27.0), (-21.4, 28.9), (-36.2, 27.8)], "lead"),
    "corner-n": Piece("flat", 66, [(-38.6, 29.4), (-36.2, 29.0), (-36.2, 34.8), (-39.0, 34.5)], "lead"),
    "corner-s": Piece("flat", 62, [(-27.4, -6.4), (-24.0, -2.6), (-25.2, 1.2), (-29.4, 2.0)], "lead"),
    # East: the entrance, the hall of justice, and the abbots' lodgings that bend with the rock.
    "belle-chaise": Piece("gable", 46, [(-10.1, 10.5), (10.8, 9.4), (11.8, 22.5), (-7.6, 24.7)]),
    "gatehouse": Piece("slope", 44, [(2.8, 22.4), (11.7, 22.4), (11.9, 31.5), (2.5, 31.1)], "abbey"),
    "wing-e": Piece("gable", 56, [(-4.0, -8.4), (4.7, 9.7), (-5.6, 10.2), (-12.7, -2.7)]),
    "block-e": Piece("gable", 54, [(0.6, 4.0), (6.9, 3.5), (9.2, 9.6), (1.05, 10.0)]),
    "lodging-1": Piece("gable", 54, [(-47.0, -27.0), (-30.8, -23.0), (-32.6, -14.9), (-48.2, -17.2)]),
    "lodging-2": Piece("gable", 54, [(-30.8, -23.0), (-14.8, -15.6), (-18.6, -6.9), (-32.6, -14.9)]),
    "lodging-3": Piece("gable", 54, [(-15.2, -20.0), (-3.6, -11.2), (-10.6, -1.2), (-21.2, -8.6)]),
    "link-e": Piece("flat", 60, [(-13.0, -3.4), (-10.0, -3.0), (-10.0, -1.2), (-13.0, -1.6)], "abbey"),
    "chevet-e": Piece("slope", 62, [
        (-12.4, 3.4), (-9.6, 3.6), (-6.6, 8.0), (-6.8, 11.0), (-9.2, 11.4), (-9.4, 7.6), (-11.7, 6.9)]),
    "yard-e": Piece("flat", 44, [(6.8, 1.6), (13.4, 3.6), (14.0, 12.6), (9.4, 12.6), (8.8, 8.0), (6.9, 3.8)], "paved"),
    # West and south: the houses round the terraces, and what bears them.
    "west-house": Piece("gable", 56, [(-78.8, -20.5), (-61.5, -16.2), (-64.1, -7.5), (-79.9, -11.9)]),
    "west-turret": Piece("flat", 56, [(-65.0, -21.6), (-61.0, -20.8), (-61.8, -15.8), (-65.0, -16.4)], "abbey"),
    "court-block": Piece("flat", 66, [(-49.4, -13.1), (-41.8, -11.9), (-42.0, -6.2), (-49.4, -6.4)], "abbey"),
    "terrace-w": Piece("flat", 52, [
        (-96.5, 13.6), (-95.6, 1.3), (-94.8, -15.6), (-80.4, -13.2), (-73.9, -10.1), (-64.4, -8.4),
        (-72.6, 19.9), (-91.7, 16.2)], "paved"),
    "terrace-sw": Piece("flat", 52, [(-95.6, 1.3), (-102.6, -1.1), (-98.8, -17.0), (-80.4, -15.6), (-80.4, -13.2),
                                     (-94.8, -15.6)], "paved"),
    "under-w": Piece("flat", 38, [(-96.8, -24.2), (-76.0, -28.6), (-74.6, -21.6), (-79.0, -20.0), (-96.4, -17.8)], "abbey"),
    "ledge-w": Piece("flat", 34, [(-99.4, -27.0), (-76.2, -31.2), (-76.0, -28.6), (-96.8, -24.2), (-99.2, -23.0)], "abbey"),
    "court-high": Piece("flat", 62, [
        (-49.5, -4.0), (-63.7, -7.8), (-62.6, -17.6), (-57.0, -17.6), (-56.6, -10.4), (-49.5, -8.9)], "paved"),
    "court-ramp": Piece("slope", 62, [
        (-49.4, -8.8), (-57.0, -10.4), (-57.0, -17.6), (-50.0, -17.4), (-33.0, -14.6), (-31.5, -11.2), (-39.7, -11.2),
        (-49.0, -13.2)], "paved"),
    "porch-s": Piece("flat", 62, [(-32.8, -14.6), (-29.6, -13.8), (-29.4, -9.8), (-32.8, -10.6)], "abbey"),
    "court-link": Piece("flat", 66, [(-49.6, -6.3), (-42.4, -6.1), (-42.8, -3.2), (-49.6, -4.6)], "lead"),
    "court-wall": Piece("flat", 56, [(-61.6, -20.2), (-47.9, -20.4), (-47.8, -17.4), (-61.6, -17.4)], "abbey"),
    "court-s": Piece("slope", 60, [
        (-17.9, 1.4), (-27.1, -1.4), (-27.4, -6.6), (-30.1, -10.4), (-30.7, -13.8), (-20.9, -8.0), (-11.8, -1.8),
        (-13.2, 2.0)], "paved"),
    "court-n": Piece("slope", 60, [
        (-23.7, 26.3), (-13.4, 26.3), (-9.0, 22.6), (-0.9, 23.5), (-2.2, 32.1), (-5.6, 31.9), (-22.2, 29.8)], "paved"),
    "stairs-e": Piece("flat", 52, [(-0.9, 23.3), (3.0, 23.3), (2.8, 36.4), (-2.6, 36.2)], "paved"),
}
# The outer corners of the cloister's walks: they lie round its garden, a roof to each side.
CLOISTER = [(-65.9, 24.6), (-38.2, 30.2), (-40.0, 49.6), (-68.0, 46.8)]


def walks():
    """The four roofs of the cloister's walks: for each its frame, the outer side first."""
    inner = PIECES["cloister"].poly
    return [[CLOISTER[k], CLOISTER[(k + 1) % 4], inner[(k + 1) % 4], inner[k]] for k in range(4)]


def planes_of(kind, poly):
    x, y, top, _, inside = cells_of(poly)
    own = roofs.shrunk(inside)
    x, y, z = x[own], y[own], top[own]
    if kind == "flat":
        return roofs.level(z)[1]
    if kind == "gable":
        (ax, ay), (bx, by), (cx, cy), (dx, dy) = poly
        along = np.array([bx - ax, by - ay]) / np.hypot(bx - ax, by - ay)
        along = along + np.array([cx - dx, cy - dy]) / np.hypot(cx - dx, cy - dy)
        along /= np.hypot(*along)
        found = roofs.gabled(x, y, z, along, np.linspace(0.2, 0.8, 25), rising=True)
        if found:
            return roofs.hipped(x, y, z, along, found)
    return roofs.sloping(x, y, z)[1]
