/** Where things may stand on a square: they hide nobody, stand in nobody's way and not in one another. */
import { mostAt } from "../sights";
import {
	fallsFrom,
	type Layout,
	offWay,
	roomToFall,
	sightsOf,
	type Spot,
} from "./layouts/kind";
import type { Step } from "./stairs";
import type { Waters } from "./waters";

/** What is to be put somewhere: how far it goes round its middle, and how high it is. */
export type Item = {
	round: number;
	high: number;
	/** Of a tree: how far its crown goes round, and from how high up. */
	crown?: { round: number; low: number };
};
export type Taken = Item & { x: number; z: number };

/** One goes by a thing with so much room, and stands before one with so much. */
const [PASSING, STANDING] = [0.42, 0.62] as const;
/** And whoever lies on the ground has so much to either side. */
const LYING = 0.5;
/** Under this a crown is before the faces of those who stand behind it. */
const OVER = 2.3;
/** So many metres off its place is something at the most, if there is no room for it there. */
const FAR = 2.4;
const TRIES = 80;
/** From the room that things may stand in it is so far to the houses. */
const EAVES = 0.45;
/** What a post right behind a head is worth, in metres. */
const BEHIND = 1.5;

/** From the edge of a pond or a river, or from the slope down to it, so far off something stands. */
const ASHORE = 0.2;

/** The room that a layout leaves; `boards`: how high one stands on a bridge or a jetty, if there is one there. */
export function roomOf(
	layout: Layout,
	steps: readonly Step[],
	waters?: Waters,
	boards: (x: number, z: number) => number | undefined = () => undefined,
) {
	const sights = sightsOf(layout);
	const [level, over] = [
		sights.filter(({ up }) => up < 3.5),
		sights.filter(({ up }) => up >= 3.5),
	];
	const ways = layout.ways.flatMap(({ between: [a, b], by }) => {
		const line = [layout.marks[a]!.at, ...by, layout.marks[b]!.at];
		return line.slice(1).map((to, i) => [line[i]!, to] as const);
	});
	const stood: Spot[] = Object.values(layout.marks).flatMap(({ at, spot }) => [
		at,
		spot,
	]);
	/** Where somebody may lie who has fallen. */
	const falls = Object.values(layout.marks).flatMap((mark) => {
		const [behind, before] = fallsFrom(mark);
		const free = roomToFall(layout, mark);
		return [
			...(free.behind ? [[mark.at, behind] as const] : []),
			...(free.before ? [[mark.at, before] as const] : []),
		];
	});
	const seat = layout.bench;
	const close = Object.entries(layout.shots).flatMap(([name, { eye, fov }]) =>
		name === "wide" || name === "above"
			? []
			: Object.values(layout.marks).map(({ at }) => ({
					eye: [eye[0], eye[2]] as Spot,
					at,
					half: Math.tan((fov * Math.PI) / 360) * (16 / 9),
				})),
	);
	const taken: Taken[] = [];

	/** Whether one can go round it and see past it. */
	function clear({ round, high, crown }: Item, x: number, z: number) {
		if (stood.some((at) => Math.hypot(at[0] - x, at[1] - z) < round + STANDING))
			return false;
		if (falls.some(([a, b]) => offWay([x, z], a, b) < round + LYING))
			return false;
		if (ways.some(([a, b]) => offWay([x, z], a, b) < round + PASSING))
			return false;
		if (seat && Math.hypot(seat.at[0] - x, seat.at[1] - z) < round + 1.05)
			return false;
		const lever = layout.water?.lever;
		if (lever && Math.hypot(lever.at[0] - x, lever.at[1] - z) < round + 0.6)
			return false;
		const low = crown && crown.low < OVER;
		// (Under such a crown its leaves are before one's face, even if it stands behind.)
		if (
			low &&
			stood.some((at) => Math.hypot(at[0] - x, at[1] - z) < crown.round)
		)
			return false;
		if (mostAt(level, x, z, low ? crown.round : round) < high) return false;
		return mostAt(over, x, z, crown?.round ?? round) >= high;
	}
	/** Whether there is ground for it: none on the steps, nor in the water. */
	function firm({ round }: Item, x: number, z: number) {
		const { half, back, front } = layout.room;
		const { quay, stairs } = layout;
		const [first, last] = [steps[0], steps.at(-1)];
		if (
			first &&
			last &&
			stairs &&
			z - round < first.z + 0.1 &&
			z + round > last.z - 0.1
		) {
			// (On a landing there is room.)
			const own = steps.filter(
				({ z: edge }) => Math.abs(edge - z) < round + 0.2,
			);
			if (own.length || Math.abs(x) > stairs.half - round) return false;
		}
		if (quay && z < quay.z + round + 0.15 && x > quay.from - round - 0.15)
			return false;
		if (waters) {
			if (waters.dry(x, z) < waters.slope + round + ASHORE) return false;
			const off = round + 0.3;
			for (const a of [-off, 0, off])
				for (const b of [-off, 0, off])
					if (boards(x + a, z + b) !== undefined) return false;
		}
		return (
			(Math.abs(x) <= half + 0.01 &&
				// (What is broad stays off the houses' walls.)
				Math.abs(x) + round <= half + EAVES &&
				z >= back &&
				z - round >= back - EAVES &&
				z <= front) ||
			(!!quay && x < quay.from)
		);
	}
	const apart = ({ round, crown }: Item, x: number, z: number) =>
		taken.every((it) => {
			const far = Math.hypot(it.x - x, it.z - z);
			if (far < it.round + round + 0.06) return false;
			// (Crowns go a little into one another.)
			return !(it.crown && crown && far < 0.6 * (it.crown.round + crown.round));
		});
	/** In how many close pictures it is right behind a head. */
	const behind = ({ round }: Item, x: number, z: number) =>
		close.filter(({ eye, at, half }) => {
			const [dx, dz] = [at[0] - eye[0], at[1] - eye[1]];
			const long = Math.hypot(dx, dz);
			const on = ((x - eye[0]) * dx + (z - eye[1]) * dz) / long;
			if (on < long + 0.3) return false;
			const aside = Math.abs((z - eye[1]) * dx - (x - eye[0]) * dz) / long / on;
			return (
				aside < Math.min(half, (0.17 + round) / Math.max(on, 1) + 0.13 / long)
			);
		}).length;
	/** Where something is wanted that would be in the water there: right by it. */
	function ashore({ round }: Item, [x, z]: Spot): Spot {
		if (!waters) return [x, z];
		for (let i = 0; i < 6; i++) {
			const e = 0.1;
			const off = waters.slope + round + ASHORE + 0.05 - waters.dry(x, z);
			if (off <= 0) break;
			const [dx, dz] = [
				waters.dry(x + e, z) - waters.dry(x - e, z),
				waters.dry(x, z + e) - waters.dry(x, z - e),
			];
			const long = Math.hypot(dx, dz) || 1;
			[x, z] = [x + (dx / long) * off, z + (dz / long) * off];
		}
		return [x, z];
	}
	return {
		taken,
		clear,
		apart,
		behind,
		sights,
		/** Puts it as near to where it is wanted as there is room for it, and answers where; nothing if there is none. */
		put(item: Item, wanted: Spot, far = FAR): Spot | undefined {
			const [x, z] = ashore(item, wanted);
			let best: Spot | undefined;
			let least = Infinity;
			for (let k = 0; k < TRIES; k++) {
				const off = far * Math.sqrt(k / TRIES);
				if (off >= least) break;
				const turn = k * 2.39996;
				const at: Spot = [x + off * Math.cos(turn), z + off * Math.sin(turn)];
				if (!firm(item, ...at) || !apart(item, ...at) || !clear(item, ...at))
					continue;
				// (What is low is behind nobody's head.)
				const cost = off + (item.high > 1.3 ? BEHIND * behind(item, ...at) : 0);
				if (cost < least) [best, least] = [at, cost];
			}
			if (best) taken.push({ ...item, x: best[0], z: best[1] });
			return best;
		},
	};
}
