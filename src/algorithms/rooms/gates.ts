/**
 * Wide doors that go up out of the way, as for a car. What there is of one in a room follows from here: how high it is
 * clear under it, for light to come in there; and how far the rails go into the room that one in panels runs back on.
 */
import type { Opening, P, RoomPlan } from "./kinds";
import { after, wallAt } from "./outline";

/** So much of its height at the top is what it goes up into, or past. */
export const HEAD = 0.3;
/** Where its panels stand when it is shut, behind the face of the wall; and how wide a bend takes them back under the ceiling. */
export const PLANE = -0.045;
export const BEND = 0.22;
/** Its rails go on so far past the panels, and end so far before the next wall. */
const PAST = 0.08;
const SHORT = 0.25;
/** One can stand before it so near without its being in the way of anything. */
const BEFORE = 2.4;

/** The way that the panels go: `s` metres along it from the floor. */
export function trackOf(high: number) {
	const top = high - HEAD;
	const round = (BEND * Math.PI) / 2;
	return (s: number): { z: number; y: number } => {
		if (s <= top) return { z: PLANE, y: s };
		const a = (s - top) / BEND;
		if (s >= top + round)
			return { z: PLANE + BEND + s - top - round, y: top + BEND };
		return {
			z: PLANE + BEND * (1 - Math.cos(a)),
			y: top + BEND * Math.sin(a),
		};
	};
}
/** How far its rails go on after the bend: as far as it needs, and there is; and how far up it gets on those. */
export function railsOf(high: number, most = Infinity) {
	const bend = (BEND * Math.PI) / 2;
	const long = Math.max(0.05, Math.min(high - HEAD - bend + PAST, most));
	return { long, up: Math.min(high - HEAD, bend + long - PAST) };
}

/** Metres from the face of a wall to the next one, before all of an opening. */
function roomBefore(
	plan: Pick<RoomPlan, "outline">,
	wall: number,
	{ at, wide }: Pick<Opening, "at" | "wide">,
) {
	const { outline } = plan;
	const { on, inward } = wallAt(plan, wall);
	let least = Infinity;
	for (const x of [at - wide / 2, at, at + wide / 2]) {
		const from = on(x);
		for (const [i, a] of outline.entries()) {
			if (i === wall) continue;
			const b = after(outline, i);
			const [ux, uz] = [b[0] - a[0], b[1] - a[1]];
			const across = inward[0] * uz - inward[1] * ux;
			if (Math.abs(across) < 1e-9) continue;
			const [dx, dz] = [a[0] - from[0], a[1] - from[1]];
			const far = (dx * uz - dz * ux) / across;
			const along = (dx * inward[1] - dz * inward[0]) / across;
			if (far > 1e-6 && along >= -1e-9 && along <= 1 + 1e-9)
				least = Math.min(least, far);
		}
	}
	return least;
}
/** How a gate is there in its room: how high it is clear under it, how far open that is, and how long its rails are. */
export function gateIn(
	plan: Pick<RoomPlan, "outline">,
	wall: number,
	gate: Pick<Opening, "at" | "wide" | "high" | "kind" | "open">,
) {
	const { kind, high, open = 0 } = gate;
	const all = high - HEAD;
	if (kind !== "sectional") return { clear: all * open, open, rails: 0 };
	const most = roomBefore(plan, wall, gate) - PLANE - BEND - SHORT;
	const { long, up } = railsOf(high, most);
	const clear = Math.min(all * open, up);
	return { clear, open: clear / all, rails: long };
}
type Walls = Pick<RoomPlan, "outline" | "walls">;
/** How far into the room a gate is overhead, up or not: its rails are there either way. */
const reach = (rails: number) => (rails ? PLANE + BEND + rails : 0);
/** Whether a place on the floor is before a gate, or less than `off` beside that: where nothing stands in the way of a car, nor in that of its rails; `under`: only where those are overhead. */
export function beforeGates(
	plan: Walls,
	off: number,
	under = false,
): (at: P) => boolean {
	const all = plan.walls.flatMap(({ openings }, i) =>
		openings.flatMap((gate) => {
			if (gate.is !== "gate") return [];
			const over = reach(gateIn(plan, i, gate).rails);
			if (under && !over) return [];
			const far = under ? over : Math.max(BEFORE, over);
			return [{ ...gate, wall: wallAt(plan, i), far }];
		}),
	);
	return (p) =>
		all.some(({ at, wide, wall: { from, along, inward }, far }) => {
			const [dx, dz] = [p[0] - from[0], p[1] - from[1]];
			const x = dx * along[0] + dz * along[1];
			const out = dx * inward[0] + dz * inward[1];
			return out < far + off && out > -0.1 && Math.abs(x - at) < wide / 2 + off;
		});
}
/** The gates whose rails would run into those of one before them, each as its wall and its place there. */
export function crossedGates(
	plan: Walls,
): readonly (readonly [number, number])[] {
	const laid: P[][] = [];
	const crossed: [number, number][] = [];
	for (const [i, { openings }] of plan.walls.entries())
		for (const [k, gate] of openings.entries()) {
			if (gate.is !== "gate") continue;
			const { rails } = gateIn(plan, i, gate);
			if (!rails) continue;
			const { on } = wallAt(plan, i);
			// (With a hand's breadth between them.)
			const half = gate.wide / 2 + 0.05;
			const far = reach(rails) + 0.05;
			const own = [
				on(gate.at - half),
				on(gate.at + half),
				on(gate.at + half, far),
				on(gate.at - half, far),
			];
			if (laid.some((it) => overlap(it, own))) crossed.push([i, k]);
			else laid.push(own);
		}
	return crossed;
}
/** Whether two shapes without a corner that goes in have any ground in common: if so, no side of either has all of the other past it. */
function overlap(a: readonly P[], b: readonly P[]) {
	const parted = (one: readonly P[], other: readonly P[]) =>
		one.some((p, i) => {
			const q = after(one, i);
			const past = ([x, z]: P) =>
				(q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0]);
			const own = Math.sign(past(after(one, (i + 1) % one.length)));
			return other.every((at) => past(at) * own <= 0);
		});
	return !parted(a, b) && !parted(b, a);
}
