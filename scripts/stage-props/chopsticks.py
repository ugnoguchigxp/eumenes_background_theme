"""A pair of chopsticks, as they come down a river from where somebody lives."""
import kit
from kit import Part, tube

LONG = 0.262


def built():
    kit.fresh()
    still = Part("still")
    for s in (-1, 1):
        ends = [(-LONG / 2, s * 0.018, 0.0092), (LONG * 0.18, s * 0.0085, 0.0085), (LONG / 2 - 0.05, s * 0.004, 0.0080), (LONG / 2, s * 0.0062 * -1, 0.0076)]
        still.add(*tube(ends[:3], [0.0092, 0.0076, 0.0062], 8), "lacquer-red")
        still.add(*tube([ends[2], ends[3]], [0.0062, 0.0042], 8), "walnut")
        still.add(*tube([(-LONG / 2 + 0.030, s * 0.0172, 0.0092), (-LONG / 2 + 0.052, s * 0.0160, 0.0092)], 0.0098, 8), "gold")
    low = min(p.z for p in still.places)
    for p in still.places:
        p.z -= low
    objects = [still.built(40)]
    kit.opened(objects, far=0.01, least=0.7)
    kit.told("chopsticks", objects, "chopsticks")
