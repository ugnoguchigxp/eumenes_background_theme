import { randomOf } from "../random";
import { mix } from "../vector";
import { type Fence, FENCE, walled } from "./fences";
import type { Bush } from "./hedges";
import { besideOf, groundOf } from "./islands";
import { court } from "./kinds";
import { type Bed, type Raking, rakingOf } from "./raking";
import { brook, LOWER, pool, rimHigh, type Water } from "./rim";
import {
	type Cape,
	edgeAt,
	offShore,
	type Shored,
	shored,
	shoreOf,
} from "./shore";
import {
	arranged,
	type Count,
	type Group,
	type Stone,
	stoneOf,
} from "./stones";

/**
 * What a dry garden may be about, and what each may end at and be raked like: any one of the fences goes with any one of
 * the beds. What lies in it is then made anew for each garden, by its own number.
 */
const themes = {
	/** Groups of stones on islands of moss, and mostly a trained pine. */
	islands: {
		fences: ["earth", "white", "bamboo", "hedge"],
		beds: ["rows", "waves", "scales"],
	},
	/** A shore of moss across the back, with bays and capes. */
	shore: { fences: ["earth", "hedge"], beds: ["rows", "waves"] },
	/** High surf, out of which pointed stones climb on to a cape. */
	cape: { fences: ["hedge", "bamboo"], beds: ["surf", "waves"] },
	/** A coast with many capes and islands off it, and pines that lean out over the sea. */
	coast: { fences: ["open", "bamboo"], beds: ["surf", "scales"] },
	/** Raked bands and a cone of sand, and pines behind. */
	heap: { fences: ["open", "hedge"], beds: ["bands", "rows"] },
	/** Sand that ends at green ground, with great single stones along its edge. */
	lawn: { fences: ["open", "bamboo"], beds: ["rows", "waves"] },
	/** Its sand goes down to a brook that really runs there. */
	brook: { fences: ["open"], beds: ["waves", "surf", "rows"] },
	/** It is but the near part of a garden with a pond, an island in it, and clipped shrubs. */
	pool: { fences: ["open"], beds: ["rows", "bands", "scales"] },
	/** Hills and cushions of moss from the veranda to the wood, under maples and cedars. (No sand of it is seen.) */
	moss: { fences: ["open", "bamboo", "earth"], beds: ["rows"] },
	/** Square stones and moss by turns. (All its sand is under those.) */
	board: { fences: ["white", "earth", "hedge"], beds: ["rows"] },
	/** Sand alone. */
	empty: { fences: ["white", "earth"], beds: ["checks", "bands"] },
} as const satisfies Record<
	string,
	{ fences: readonly Fence[]; beds: readonly Bed[] }
>;
export type Theme = keyof typeof themes;
export type Look = { theme: Theme; fence: Fence; bed: Bed };

/** Every garden there is, but for what each makes of its own number: a court's `set` is a place in this list. */
export const looks: readonly Look[] = Object.entries(themes).flatMap(
	([theme, { fences, beds }]) =>
		fences.flatMap((fence: Fence) =>
			beds.map((bed: Bed): Look => ({ theme: theme as Theme, fence, bed })),
		),
);
const every = looks.map((_, set) => set);
/**
 * Those that may come next after `set` in the same part of the way, or any: nothing about the two is the same, and one
 * of them at the most has a wall that one does not see over.
 */
export function looksAfter(set?: number): readonly number[] {
	if (set === undefined) return every;
	const last = looks[set]!;
	return every.filter((k) => {
		const { theme, fence, bed } = looks[k]!;
		return (
			theme !== last.theme &&
			bed !== last.bed &&
			fence !== last.fence &&
			!(walled(fence) && walled(last.fence))
		);
	});
}
/** How far away from its veranda a garden goes, with its fence or its ground without one: no wood is there. */
export function farOf(set: number) {
	const { theme, fence } = looks[set]!;
	if (theme === "brook" || theme === "pool") return court.sand[1] + 9.4;
	return court.deep + (fence === "open" || theme === "heap" ? 3.8 : 3);
}

/** A tree that is set there: a trained pine, whose long branch reaches towards the veranda, or one that grew as it would. */
export type Set = {
	sort: "trained" | "pine" | "maple" | "cedar";
	right: number;
	away: number;
	/** How high the ground is there. */
	ground: number;
	/** For the size that its model has. */
	size: number;
};
export type Garden = Look & {
	seed: number;
	raking: Raking;
	/** What the rake goes round: islands, a shore, a cone. */
	groups: Group[];
	/** How high the ground is outside of its sand, where no wall hides that; and stones that lie there. */
	rim?: (right: number, away: number) => number;
	outside: Group[];
	bushes: Bush[];
	trees: Set[];
	lanterns: {
		model: "lantern-snow" | "lantern-tall" | "lantern-planted";
		right: number;
		away: number;
		ground: number;
	}[];
	water?: Water;
	/** How high its hedge is. */
	hedge: number;
};
/** What the theme makes of its number; the rest is the same for all. */
type Made = Partial<
	Pick<
		Garden,
		"groups" | "bushes" | "trees" | "lanterns" | "water" | "rim" | "outside"
	>
>;

const { side, sand } = court;
type Chance = () => number;
const of = (random: Chance, least: number, most: number) =>
	mix(least, most, random());
const one = <T>(random: Chance, all: readonly T[]) =>
	all[Math.floor(random() * all.length)]!;

/** `many` capes along the shore, each somewhere in its own part of it. */
const capesOf = (
	random: Chance,
	many: number,
	out: readonly [number, number],
	broad: readonly [number, number],
): Cape[] =>
	Array.from({ length: many }, (_, k) => ({
		at: ((k + of(random, 0.25, 0.75)) / many) * 2 * side - side,
		out: of(random, ...out),
		broad: of(random, ...broad),
	}));
/** How high something stands outside: on the ground there, or, where that has sunk under it, on the land. */
const standing = (
	rim: NonNullable<Garden["rim"]>,
	right: number,
	away: number,
) => Math.max(-LOWER, rim(right, away));
const rimOn = (fence: Fence, groups: readonly Group[], water?: Water) =>
	walled(fence) ? undefined : rimHigh(besideOf(groups), water);
/** Places on a shore or on the ground behind it, that keep `room` metres from its stones, from water and from each other. */
function freeOn(
	groups: readonly Group[],
	random: Chance,
	rim: Garden["rim"],
	water?: Water,
) {
	// (Whatever its fence is, nothing stands in it.)
	const last = groups[0]!.shore!.closed ? sand[1] : Number.POSITIVE_INFINITY;
	const [land] = groups;
	const inner = groundOf(land!);
	const ground = (right: number, away: number) =>
		rim && away > sand[1] ? standing(rim, right, away) : inner(right, away);
	const taken = land!.stones.map(
		({ right, away, wide }) => [right, away, wide / 2] as const,
	) as (readonly [number, number, number])[];
	/** `half`: metres from its middle to its side, at its foot. */
	return (
		room: number,
		from: readonly [number, number],
		[least, most]: readonly [number, number],
		half = 0.35,
	) => {
		for (let k = 0; k < 40; k++) {
			const right = of(random, ...from);
			const edge = edgeAt(land!.shore!, right);
			const away = of(random, edge + least, Math.min(edge + most, last - half));
			if (away < edge + least) continue;
			if (-offShore(land!.shore!, right, away) < room + 0.15) continue;
			if (water && water.off(right, away) < room + 0.3) continue;
			if (
				taken.some(
					([x, y, own]) => Math.hypot(x - right, y - away) < own + room,
				)
			)
				continue;
			taken.push([right, away, room]);
			// (On a slope, as low as it is on the lower side.)
			return { right, away, ground: ground(right, away - 0.25) };
		}
		return undefined;
	};
}
const whole = [-side + 1.5, side - 1.5] as const;

type Coast = {
	bay: readonly [number, number];
	capes: Parameters<typeof capesOf> extends [Chance, ...infer Rest]
		? Rest
		: never;
	hills: readonly [number, number];
	cushions?: number;
	least?: number;
	stood: Shored;
	/** Clipped rounds of so many metres. */
	bushes?: number;
	pines?: number;
	maples?: number;
	cedars?: number;
	/** How far in from its edge the maples and the cedars stand. */
	wooded?: readonly [number, number];
	lantern?: Garden["lanterns"][number]["model"];
	water?: Water;
};
/** Everything whose sand ends at a shore. */
function coast(seed: number, random: Chance, fence: Fence, what: Coast): Made {
	const { bay, capes: likes, hills, stood, water } = what;
	// (Each draws its lot first: how often a sort compares two is the engine's own affair.)
	const capes = capesOf(random, ...likes)
		.map((cape) => [random(), cape] as const)
		.sort(([a], [b]) => a - b)
		.map(([, cape]) => cape);
	const shore = shoreOf(seed, {
		bay: of(random, ...bay),
		capes,
		hills,
		cushions: what.cushions,
		least: what.least,
		closed: fence !== "open",
	});
	const groups = shored(seed, shore, capes, stood);
	const rim = rimOn(fence, groups, water);
	const free = freeOn(groups, random, rim, water);
	/** Behind its edge there is so much room before the kerb. */
	const inland = [0.9, fence === "open" && !water ? 5 : 3.2] as const;
	const trees: Set[] = [];
	for (let k = 0; k < (what.pines ?? 0); k++) {
		const spot = free(0.9, whole, inland);
		if (spot)
			trees.push({ ...spot, sort: "trained", size: of(random, 0.85, 1.2) });
	}
	for (let k = 0; k < (what.maples ?? 0); k++) {
		const spot = free(1.1, whole, what.wooded ?? [2, 5]);
		if (spot)
			trees.push({ ...spot, sort: "maple", size: of(random, 0.42, 0.6) });
	}
	for (let k = 0; k < (what.cedars ?? 0); k++) {
		const spot = free(1.1, whole, what.wooded ?? [2, 5]);
		if (spot)
			trees.push({ ...spot, sort: "cedar", size: of(random, 0.5, 0.75) });
	}
	const lanterns: Garden["lanterns"] = [];
	if (what.lantern) {
		const spot = free(0.6, [-side * 0.6, side * 0.6], [0.8, 2]);
		if (spot) lanterns.push({ ...spot, model: what.lantern });
	}
	const bushes: Bush[] = [];
	for (let k = 0; k < (what.bushes ?? 0); k++) {
		const wide = of(random, 0.7, 2);
		const spot = free(wide * 0.52, whole, inland, wide / 2);
		if (!spot) continue;
		bushes.push({
			...spot,
			wide,
			deep: wide * of(random, 0.8, 1),
			high: wide * of(random, 0.48, 0.66),
		});
	}
	const outside: Group[] = [];
	if (water) {
		outside.push({ right: 0, away: 0, stones: banked(water, random) });
		for (const [right, away] of water.mouths)
			for (const [aside, wide] of [
				[-1.5, 2.6],
				[1.1, 3],
			] as const)
				bushes.push({
					right: right + aside,
					away: away + 0.4 * Math.abs(aside),
					wide,
					deep: wide * 0.9,
					high: wide * 0.5,
					ground: 0,
				});
		if (water.island) {
			const [right, away] = water.island;
			trees.push({
				sort: "trained",
				right,
				away,
				ground: rim!(right, away) - 0.05,
				size: of(random, 0.62, 0.8),
			});
		}
	}
	return { groups, trees, lanterns, bushes, water, rim, outside };
}
/** Stones along the water's edge, some half in it: a few together, then none for a while. */
function banked(water: Water, random: Chance): Stone[] {
	const stones: Stone[] = [];
	for (let k = 0; k < 1500 && stones.length < 26; k++) {
		const right = of(random, -side - 1, side + 1);
		const away = of(random, sand[1] + 0.8, sand[1] + 8.4);
		const off = water.off(right, away);
		// (By a wave along it: here many, there few.)
		if (Math.abs(off - 0.1) > 0.28 || Math.sin(right * 1.1 + 2) < -0.1)
			continue;
		const stone = stoneOf("low", of(random, 0.24, 0.62), random);
		if (
			stones.every(
				(other) =>
					Math.hypot(other.right - right, other.away - away) >
					0.42 * (other.wide + stone.wide),
			)
		)
			stones.push({ ...stone, right, away });
	}
	return stones;
}

const make: Readonly<
	Record<Theme, (seed: number, random: Chance, fence: Fence) => Made>
> = {
	islands(seed, random) {
		const counts = one<readonly Count[]>(random, [
			[5, 2, 3, 2, 3],
			[7, 3, 5, 2],
			[3, 5, 2, 3],
			[5, 3, 3, 2, 2],
			[7, 5, 3],
		]);
		const groups = arranged(seed, counts, { tree: random() < 0.65 });
		return {
			groups,
			trees: groups
				.filter(({ tree }) => tree)
				.map(({ right, away }) => ({
					sort: "trained",
					right,
					away,
					ground: 0.05,
					size: 1,
				})),
		};
	},
	shore: (seed, random, fence) =>
		coast(seed, random, fence, {
			bay: [6.6, 7.6],
			capes: [2 + Math.floor(random() * 2), [1.6, 3.2], [2.6, 4.4]],
			hills: [0.08, of(random, 0.4, 0.75)],
			stood: {
				on: one<readonly Count[]>(random, [
					[7, 3],
					[5, 3],
					[5, 2, 3],
				]),
				high: of(random, 1.2, 1.75),
				isles: one<readonly Count[]>(random, [[3], [3, 2], [2]]),
				low: 0.7,
				clear: 1.4,
			},
			bushes: Math.floor(random() * 4),
			pines: random() < 0.5 ? 1 : 0,
		}),
	cape: (seed, random, fence) =>
		coast(seed, random, fence, {
			bay: [7.4, 8.2],
			capes: [2, [2.8, 4], [3.4, 5.4]],
			hills: [0.15, of(random, 0.7, 1)],
			stood: {
				on: one<readonly Count[]>(random, [[3], [5], [3, 2]]),
				high: of(random, 1.3, 1.7),
				isles: one<readonly Count[]>(random, [[2], [3], [2, 2]]),
				low: 0.6,
				clear: 1.9,
				climbs: 6 + Math.floor(random() * 4),
			},
			bushes: 3 + Math.floor(random() * 4),
		}),
	coast: (seed, random, fence) =>
		coast(seed, random, fence, {
			bay: [7.6, 8.6],
			capes: [4 + Math.floor(random() * 2), [1.4, 4.2], [1.3, 2.8]],
			hills: [0.1, of(random, 0.5, 0.9)],
			stood: {
				on: one<readonly Count[]>(random, [
					[3, 2, 2],
					[5, 2, 3],
					[3, 3, 2],
				]),
				high: of(random, 0.9, 1.4),
				isles: one<readonly Count[]>(random, [
					[3, 2, 2],
					[2, 3],
					[5, 2],
				]),
				low: 0.75,
				clear: 1.7,
				lone: 3,
			},
			pines: 3 + Math.floor(random() * 3),
		}),
	heap(_, random, fence) {
		const foot = of(random, 2.1, 2.7);
		const right = (random() < 0.5 ? -1 : 1) * of(random, 6, 14);
		const away = of(random, 5.2, 6.2);
		const heap = {
			foot,
			top: foot * of(random, 0.3, 0.42),
			high: of(random, 1.5, 1.8),
		};
		const back = fence === "open" ? sand[1] + 1 : sand[1] + FENCE.off + 1.6;
		const groups: Group[] = [{ right, away, stones: [], heap }];
		const rim = rimOn(fence, groups)!;
		return {
			groups,
			rim,
			trees: Array.from({ length: 5 }, (_, k) => {
				const at = {
					right: ((k + of(random, 0.2, 0.8)) / 5) * 2 * side - side,
					away: back + of(random, 0, 1.4),
				};
				return {
					...at,
					sort: k % 2 ? "pine" : "trained",
					ground: standing(rim, at.right, at.away) - 0.05,
					size: k % 2 ? of(random, 0.4, 0.55) : of(random, 0.9, 1.25),
				};
			}),
		};
	},
	lawn: (seed, random, fence) =>
		coast(seed, random, fence, {
			bay: [6.2, 7.2],
			capes: [3, [1.2, 2.6], [2.4, 4.6]],
			hills: [0.03, 0.22],
			stood: {
				on: one<readonly Count[]>(random, [[3], [2, 3]]),
				high: of(random, 1, 1.4),
				isles: one<readonly Count[]>(random, [[], [2]]),
				low: 0.6,
				clear: 1.2,
				lone: 6 + Math.floor(random() * 4),
			},
			bushes: 2 + Math.floor(random() * 3),
			maples: fence === "open" ? 2 : 1,
			lantern: "lantern-tall",
		}),
	brook: (seed, random, fence) =>
		coast(seed, random, fence, {
			bay: [7.4, 8.2],
			capes: [3, [0.8, 2.4], [2.2, 4.4]],
			hills: [0.02, 0.16],
			stood: {
				on: one<readonly Count[]>(random, [[3, 2], [5], [3, 3]]),
				high: of(random, 0.7, 1.1),
				isles: one<readonly Count[]>(random, [[2], [3], []]),
				low: 0.55,
				clear: 1.4,
				lone: 4,
			},
			bushes: 2,
			maples: 1,
			water: brook(random),
		}),
	pool: (seed, random, fence) =>
		coast(seed, random, fence, {
			bay: [6.8, 7.8],
			capes: [3, [1, 2.8], [2.4, 4.8]],
			hills: [0.03, 0.2],
			stood: {
				on: one<readonly Count[]>(random, [[3, 2], [5, 2], [3]]),
				high: of(random, 0.8, 1.2),
				isles: one<readonly Count[]>(random, [[], [2]]),
				low: 0.55,
				clear: 1.4,
				lone: 3,
			},
			bushes: 6 + Math.floor(random() * 4),
			pines: 1,
			maples: 1,
			lantern: "lantern-snow",
			water: pool(random),
		}),
	moss: (seed, random, fence) =>
		coast(seed, random, fence, {
			// (Its edge is the kerb before the veranda.)
			bay: [0, 0],
			least: sand[0] - 0.05,
			capes: [3, [0, 0], [3, 5]],
			hills: [0.04, of(random, 0.35, 0.7)],
			cushions: of(random, 0.1, 0.17),
			stood: {
				on: one<readonly Count[]>(random, [[3, 2], [5], [3, 2, 2]]),
				high: of(random, 0.6, 1),
				isles: [],
				low: 0,
				clear: 0,
				inland: [1.6, 6.4],
			},
			maples: 5 + Math.floor(random() * 3),
			cedars: 3 + Math.floor(random() * 4),
			wooded: [2.4, fence === "open" ? 10.6 : 7.4],
			bushes: Math.floor(random() * 3),
			lantern: "lantern-planted",
		}),
	board: (_, random) => ({
		bushes: Array.from({ length: 3 + Math.floor(random() * 3) }, () => {
			const wide = of(random, 0.9, 1.9);
			return {
				right: of(random, ...whole),
				away: sand[1] - wide * of(random, 0.6, 1.2),
				wide,
				deep: wide * 0.9,
				high: wide * of(random, 0.5, 0.62),
				ground: 0.05,
			};
		}).filter((bush, k, all) =>
			all
				.slice(0, k)
				.every(
					(before) =>
						Math.hypot(bush.right - before.right, bush.away - before.away) >
						(bush.wide + before.wide) / 2,
				),
		),
	}),
	empty: () => ({}),
};

/** The garden with this place in `looks` as chance has it for `seed`. */
/**
 * The same garden without all that `hides` what is to stay in sight: something at that place, `round` metres wide
 * about it, whose top is `high` over the sand. A shore stays, but for its stones.
 */
export function opened(
	garden: Garden,
	hides: (right: number, away: number, round: number, high: number) => boolean,
): Garden {
	const stoneHides = ({ right, away, wide, high }: Stone) =>
		hides(right, away, wide / 2, high);
	const left = (groups: readonly Group[]) =>
		groups.flatMap((group) => {
			const stones = group.stones.filter((stone) => !stoneHides(stone));
			if (stones.length === group.stones.length) return [group];
			return group.shore ? [{ ...group, stones }] : [];
		});
	return {
		...garden,
		groups: left(garden.groups),
		outside: left(garden.outside),
		bushes: garden.bushes.filter(
			({ right, away, wide, high, ground }) =>
				!hides(right, away, wide / 2, ground + high),
		),
		// (None is lower than a man, and its crown is as wide as it is high.)
		trees: garden.trees.filter(
			({ right, away, ground }) => !hides(right, away, 1.5, ground + 3),
		),
		lanterns: garden.lanterns.filter(
			({ right, away, ground }) => !hides(right, away, 0.3, ground + 1.8),
		),
	};
}
export function composed(set: number, seed: number): Garden {
	const look = looks[set]!;
	const random = randomOf(seed, 443);
	const made = make[look.theme](seed, random, look.fence);
	return {
		...look,
		seed,
		raking: rakingOf(look.bed, seed),
		groups: [],
		bushes: [],
		trees: [],
		lanterns: [],
		hedge: of(random, 1, 1.45),
		outside: [],
		rim: rimOn(look.fence, made.groups ?? []),
		...made,
	};
}
