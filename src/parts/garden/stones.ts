import { randomOf } from "../random";
import { clamp, mix, sub, unit } from "../vector";
import type { Heap } from "./heap";
import { court, type Place, rake, stoneForms, type StoneForm } from "./kinds";
import { modelsOf, SUNK, type Thing } from "./models";
import type { Shore } from "./shore";

/** One stone of a court, in the court's own axes (./kinds.ts). */
export type Stone = {
	form: StoneForm;
	right: number;
	away: number;
	/** Metres over the sand; along its longer side and across that. */
	high: number;
	wide: number;
	thick: number;
	/** Which way its longer side goes, an angle from `right` towards `away`. */
	turn: number;
	/** How far its top leans `right` and `away`, for its height. */
	lean: readonly [number, number];
	seed: number;
};
/** Stones that belong together, on one island of moss. The first is its highest. */
export type Group = {
	right: number;
	away: number;
	stones: Stone[];
	/** A trained tree stands in its middle, with a stone at its foot. */
	tree?: true;
	/** Its moss is no island's, but goes on from there to the court's far side. */
	shore?: Shore;
	/** No stones, but a cone of sand. */
	heap?: Heap;
};

/** A stone's longest measure. */
export const longest = ({ high, wide }: Stone) => Math.max(high, wide);

/**
 * How stones stand together, after 48 groups in thirteen gardens (Miya and Takayama 2007). All groups are made of
 * twos and threes: a five of a three and a two, a seven of a three and two twos.
 */
const TOGETHER: Readonly<Record<number, readonly (2 | 3)[]>> = {
	2: [2],
	3: [3],
	5: [3, 2],
	7: [3, 2, 2],
};
export type Count = 2 | 3 | 5 | 7;
/** The second stone is so much lower than the first, the third than that again. */
const HALF = 0.5;
/** The second stands before the first, to the right, so often; the three go round clockwise from the highest so often. */
const RIGHT = 0.71;
const CLOCKWISE = 0.82;
/** The others' middles are so far from the first's, for its longest measure. */
const APART = 0.5;
/** Two stones' middles are at least so far from each other, for how wide both are: they touch, and no more. */
const TOUCH = 0.42;
/** None is lower than this: the moss would hide it. */
const LEAST = 0.17;
/** Of the groups after the first so many have a highest stone that lies, and one that lies is so much lower than one that stands. */
const LYING = 0.5;
const LOWER = 0.62;

export function stoneOf(
	form: StoneForm,
	high: number,
	random: () => number,
): Omit<Stone, "right" | "away"> {
	const own = stoneForms[form];
	const of = ([least, most]: readonly [number, number]) =>
		mix(least, most, random());
	const wide = "wide" in own ? high * of(own.wide) : high / of(own.high);
	return {
		form,
		high,
		wide,
		thick: ("wide" in own ? high : wide) * of(own.thick),
		turn: (random() - 0.5) * 1.6,
		lean: [(random() - 0.5) * 0.06, (random() - 0.5) * 0.06],
		seed: Math.floor(random() * 997),
	};
}

/** A two or a three round a first stone so `high` at `right`, `away`; `lies`: that one is longer than it is high. */
function together(
	count: 2 | 3,
	high: number,
	right: number,
	away: number,
	random: () => number,
	lies: boolean,
): Stone[] {
	const first: Stone = {
		...stoneOf(lies || high < 0.55 ? "low" : "tall", high, random),
		right,
		away,
	};
	const side = random() < RIGHT ? 1 : -1;
	// Before the first one, aside: the angle from `right` towards `away`.
	const before = -mix(0.35, 0.95, random());
	const second = side > 0 ? before : -Math.PI - before;
	const round = random() < CLOCKWISE ? 1 : -1;
	const angles =
		count === 2
			? [second]
			: [second, second - round * mix(1.75, 2.3, random())];
	const stones = [first];
	angles.forEach((angle, k) => {
		const own = Math.max(LEAST, high * HALF ** (k + 1));
		const form = k === 0 && own > 0.45 ? "tall" : own < 0.24 ? "flat" : "low";
		const stone = stoneOf(form, own, random);
		// (Not into each other, however broad they are.)
		const off = Math.max(
			longest(first) * APART,
			TOUCH * (first.wide + stone.wide),
		);
		stones.push({
			...stone,
			right: right + Math.cos(angle) * off,
			away: away + Math.sin(angle) * off,
		});
	});
	// The first stands upright; the second leans to between the others, or in a two often to the first.
	const [, next, third] = stones;
	if (next && (third || random() < 0.7)) {
		const to = third
			? [(first.right + third.right) / 2, (first.away + third.away) / 2]
			: [first.right, first.away];
		const way = [to[0]! - next.right, to[1]! - next.away] as const;
		const far = Math.hypot(...way) || 1;
		const much = mix(0.06, 0.14, random());
		next.lean = [(way[0] / far) * much, (way[1] / far) * much];
	}
	return stones;
}

type Spot = Pick<Group, "right" | "away">;
/** How far the middle one of three stands from the line through the others. */
export function offLine(a: Spot, b: Spot, c: Spot) {
	const area = Math.abs(
		(b.right - a.right) * (c.away - a.away) -
			(c.right - a.right) * (b.away - a.away),
	);
	const side = (p: Spot, q: Spot) =>
		Math.hypot(p.right - q.right, p.away - q.away);
	return area / Math.max(side(a, b), side(b, c), side(c, a));
}

/** Metres by which stones of one group stand in each other. */
export function sunkIn(stones: readonly Stone[]) {
	let all = 0;
	stones.forEach((a, i) => {
		for (const b of stones.slice(i + 1)) {
			const off = Math.hypot(a.right - b.right, a.away - b.away);
			// (As they are set down they touch: that is not in each other.)
			all += Math.max(0, TOUCH * (a.wide + b.wide) - off - 1e-6);
		}
	});
	return all;
}
/** Metres by which three of them stand too nearly in a row. */
export function inRow(stones: readonly Stone[]) {
	// (Seven of them make thirty-five threes: those cannot all be far from it.)
	const least = (stones.length > 5 ? 0.06 : 0.12) * longest(stones[0]!);
	let all = 0;
	stones.forEach((a, i) =>
		stones.slice(i + 1).forEach((b, j) => {
			for (const c of stones.slice(i + j + 2))
				all += Math.max(0, least - offLine(a, b, c));
		}),
	);
	return all;
}

/** What `make` gives that `fault` finds nothing in, or the least of all it was tried for. */
export function best<T>(
	tries: number,
	make: () => T,
	fault: (made: T) => number,
): T {
	let least = Number.POSITIVE_INFINITY;
	let found: T | undefined;
	for (let k = 0; k < tries && least > 0; k++) {
		const made = make();
		const own = fault(made);
		if (own >= least) continue;
		[least, found] = [own, made];
	}
	return found!;
}

/** `count` stones on one island, the highest `high`, or, if that one lies, somewhat lower. */
export function groupOf(
	count: Count,
	high: number,
	right: number,
	away: number,
	random: () => number,
	lies = false,
): Group {
	const own = lies ? high * LOWER : high;
	const stones = best(
		240,
		() => {
			const all: Stone[] = [];
			TOGETHER[count]!.forEach((many, k) => {
				if (!k)
					return all.push(...together(many, own, right, away, random, lies));
				// The next two or three stands beside the last, nearer than another group would.
				const next = own * mix(0.42, 0.62, random());
				const way = (k % 2 ? 0 : Math.PI) + (random() - 0.5) * 2.4;
				const off = longest(all[0]!) * mix(1.05, 1.45, random());
				return all.push(
					...together(
						many,
						next,
						right + Math.cos(way) * off,
						away + Math.sin(way) * off * mix(0.6, 1, random()),
						random,
						// (One that stands wants some that lie beside it.)
						!lies && random() < 0.7,
					),
				);
			});
			return all;
		},
		(all) => sunkIn(all) + inRow(all),
	);
	return { right, away, stones };
}

/** How far it is between two groups, from stone to stone. */
export function between(a: Group, b: Group) {
	let least = Number.POSITIVE_INFINITY;
	for (const p of a.stones)
		for (const q of b.stones)
			least = Math.min(
				least,
				Math.hypot(p.right - q.right, p.away - q.away) - (p.wide + q.wide) / 2,
			);
	return least;
}
/** How far from alike the left and the right are: 0 where one is the other's mirror picture. */
export const lopsided = (groups: readonly Spot[]) =>
	Math.max(
		...groups.map((a) =>
			Math.min(
				...groups.map((b) => Math.hypot(a.right + b.right, a.away - b.away)),
			),
		),
	);

/**
 * Metres by which the groups stand too near each other, three of them too nearly in a row, or one side too much like the
 * other (van Tonder and Lyons).
 */
export function faultsOf(groups: readonly Group[]) {
	if (!groups.length) return 0;
	let all = Math.max(0, 1.2 - lopsided(groups));
	groups.forEach((a, i) =>
		groups.slice(i + 1).forEach((b, j) => {
			const wide = Math.max(...[...a.stones, ...b.stones].map(longest));
			all += Math.max(0, wide - between(a, b));
			for (const c of groups.slice(i + j + 2))
				all += Math.max(0, 0.75 - offLine(a, b, c));
		}),
	);
	return all;
}

/** The island of a tree, far off at the court's other end: its crown wants room before the wall. */
function underTree(right: number, random: () => number): Group {
	const at = {
		right: right * mix(0.72, 0.86, random()),
		away: court.deep - mix(2.3, 2.7, random()),
	};
	const way = -mix(0.5, 2.4, random());
	const stone = stoneOf("low", 0.36, random);
	return {
		...at,
		tree: true,
		stones: [
			{
				...stone,
				right: at.right + Math.cos(way) * 0.85,
				away: at.away + Math.sin(way) * 0.85,
			},
		],
	};
}

/** How many arrangements are tried before the one with the least amiss is let stand. */
const TRIES = 1200;

/**
 * The stones of a court, group after group as one comes by from the left (or, with `from` 1, from the right): the
 * highest group is met first, and the further on and away the lower they are. Without any `counts` it is sand alone.
 */
export function arranged(
	seed: number,
	counts: readonly Count[],
	{
		high = 1.35,
		from = -1,
		tree = false,
	}: { high?: number; from?: -1 | 1; tree?: boolean } = {},
): Group[] {
	const random = randomOf(seed, 401);
	const room = court.side - 2;
	const lower = (i: number) =>
		i
			? (1 - 0.5 * (i / Math.max(1, counts.length - 1))) *
				mix(0.8, 1.05, random())
			: 1;
	const own = counts.map((count, i) =>
		groupOf(count, high * lower(i), 0, 0, random, i > 0 && random() < LYING),
	);
	return best(
		TRIES,
		() => {
			const all = own.map((group, i) => {
				const on = (i + 0.5 + (random() - 0.5) * 0.9) / counts.length;
				return within(
					group,
					-from * mix(-room, room, clamp(on)),
					mix(3, court.deep - 1.8, random()),
				);
			});
			if (tree) all.push(underTree(-from * room, random));
			return all;
		},
		faultsOf,
	);
}
/** Room for the moss past a stone, and for the rings round that. */
const ROUND = 0.36 + rake.rings * rake.apart;
/** The group with its first stone there, or as near to that as leaves it and its rings on the sand. */
function within({ stones, ...group }: Group, right: number, away: number) {
	const reach = (of: "right" | "away", side: 1 | -1) =>
		Math.max(...stones.map((s) => side * s[of] + s.wide / 2)) + ROUND;
	const [near, far] = court.sand;
	const at = {
		right: clamp(
			right,
			reach("right", -1) - court.side,
			court.side - reach("right", 1),
		),
		away: clamp(away, near + reach("away", -1), far - reach("away", 1)),
	};
	return {
		...group,
		...at,
		stones: stones.map((stone) => ({
			...stone,
			right: stone.right + at.right,
			away: stone.away + at.away,
		})),
	};
}

/**
 * The stones as models, each as high, as wide and as thick as it is asked to be, and no model twice while others wait.
 * `ground`: how high over the sand the ground lies that one of a group is set down on.
 */
export function stonesOf(
	groups: readonly Group[],
	place: Place,
	ground: (group: Group, stone: Stone) => number = () => 0,
): Thing[] {
	const foot = place(0, 0, 0);
	const used: Partial<Record<StoneForm, number>> = {};
	return groups.flatMap((group) =>
		group.stones.map((stone) => {
			const { form, right, away, high, wide, thick, turn, lean, seed } = stone;
			const own = modelsOf[form];
			const next = (used[form] = (used[form] ?? seed) + 1);
			// (Either of its long sides may be to the front.)
			const side = seed % 2 ? turn + Math.PI : turn;
			return {
				model: own[next % own.length]!,
				at: place(right, ground(group, stone) - SUNK, away),
				along: sub(place(Math.cos(side), 0, Math.sin(side)), foot),
				up: unit(sub(place(lean[0], 1, lean[1]), foot)),
				size: [wide, high + SUNK, thick],
				// (On one that is level and low it would hide the stone.)
				moss: form === "flat" ? 0.6 : 1,
				seed,
			};
		}),
	);
}
