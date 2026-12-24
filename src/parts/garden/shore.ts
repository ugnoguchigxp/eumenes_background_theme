import { noise2 } from "../value-noise";
import { randomOf } from "../random";
import { clamp, mix, smooth } from "../vector";
import { court } from "./kinds";
import {
	best,
	type Count,
	faultsOf,
	type Group,
	groupOf,
	type Stone,
	stoneOf,
} from "./stones";

/** Where a shore reaches out into the sand: so far along the veranda, by so many metres, and how broad. */
export type Cape = { at: number; out: number; broad: number };
/**
 * A shore of moss or grass across a court, from its one side to the other: the sand before it is the sea. `line`: how
 * far away its edge lies, every `STEP` metres along the veranda from `-REACH` on. `hills`: how high they are, from the
 * lowest to the highest. `closed`: behind it is a kerb, to which it runs out level; otherwise its ground goes on.
 */
export type Shore = {
	line: Float64Array;
	seed: number;
	hills: readonly [number, number];
	closed: boolean;
	/** Metres that its moss stands up in cushions, big and small. */
	cushions: number;
};
const STEP = 0.15;
const REACH = court.side + 5;

export function shoreOf(
	seed: number,
	{
		bay,
		capes,
		hills,
		closed,
		cushions = 0,
		least = court.sand[0] + 1.7,
	}: Pick<Shore, "hills" | "closed"> & {
		bay: number;
		capes: readonly Cape[];
		cushions?: number;
		/** Nowhere does it come nearer to the veranda. */
		least?: number;
	},
): Shore {
	const random = randomOf(seed, 431);
	const [turn, sway] = [random() * 6.3, random() * 6.3];
	const [most, long] = [mix(0.2, 0.42, random()), mix(0.55, 0.85, random())];
	return {
		seed: seed % 4096,
		hills,
		closed,
		cushions,
		line: Float64Array.from({ length: (2 * REACH) / STEP + 1 }, (_, k) => {
			const x = k * STEP - REACH;
			const out = capes.reduce(
				(sum, cape) =>
					sum + cape.out * Math.exp(-(((x - cape.at) / cape.broad) ** 2)),
				0,
			);
			return clamp(
				bay -
					out +
					most * Math.sin(x * long + turn) +
					0.12 * Math.sin(x * 1.9 + sway),
				least,
				court.sand[1] - 0.9,
			);
		}),
	};
}

/** The edge of `shore` there, metres from the veranda. */
export function edgeAt({ line }: Shore, right: number) {
	const at = clamp((right + REACH) / STEP, 0, line.length - 1.001);
	const k = Math.floor(at);
	return mix(line[k]!, line[k + 1]!, at - k);
}

/** Further in than this one is not told how far the edge is, but that it is as far as this at least. */
const INNER = 2.6;
/** Metres to the shore's edge, less than 0 on the moss; no more than `most` out on the sand. */
export function offShore(shore: Shore, right: number, away: number, most = 9) {
	const over = away - edgeAt(shore, right);
	const side = over > 0 ? -1 : 1;
	// (Nothing of it is nearer than what lies so far to either side.)
	const wide = Math.min(Math.abs(over), side < 0 ? INNER : most);
	const { line } = shore;
	const at = (right + REACH) / STEP;
	const from = Math.max(0, Math.floor(at - wide / STEP));
	const to = Math.min(line.length - 1, Math.ceil(at + wide / STEP));
	// (Asked for at each place of a court's sheet: in plain numbers, and squared.)
	let least = wide * wide;
	for (let k = from; k < to; k++) {
		const rise = line[k + 1]! - line[k]!;
		const x = right + REACH - k * STEP;
		const y = away - line[k]!;
		const on = clamp((x * STEP + y * rise) / (STEP * STEP + rise * rise));
		const dx = x - on * STEP;
		const dy = y - on * rise;
		least = Math.min(least, dx * dx + dy * dy);
	}
	return side * Math.sqrt(least);
}

/** How high its hills rise over the sand, `off` metres from its edge. */
export function riseAt(
	{ seed, hills, closed, cushions }: Shore,
	off: number,
	right: number,
	away: number,
) {
	const kerb = Math.min(court.sand[1] - away, court.side - Math.abs(right));
	return (
		smooth(0, 2.3, -off) *
		(closed ? smooth(0, 1.2, kerb) : 1) *
		(mix(...hills, smooth(0.25, 0.8, noise2(right * 0.34, away * 0.3, seed))) +
			(cushions &&
				cushions *
					(0.7 * smooth(0.35, 0.75, noise2(right * 1.4, away * 1.4, seed + 1)) +
						0.3 * noise2(right * 3.1, away * 3.1, seed + 2))))
	);
}

/** Its stones stand so far in from its edge at the least. */
const INLAND = 0.35;
/** What stands on a shore and before it. */
export type Shored = {
	/** The groups on its capes, from the tallest on: how many stones each has, and how high the first is. */
	on: readonly Count[];
	high: number;
	/** Islands off it, and how high they are. */
	isles: readonly Count[];
	low: number;
	/** Metres that these keep from its edge: its rings and theirs lie between them. */
	clear: number;
	/** So many stones climb in a line out of the sand onto the first cape. */
	climbs?: number;
	/** So many great stones lie alone, half in the sand. */
	lone?: number;
	/** The groups on land stand so far in from its edge. */
	inland?: readonly [number, number];
};

const moved = (
	{ stones, ...group }: Group,
	right: number,
	away: number,
): Group => ({
	...group,
	right,
	away,
	stones: stones.map((stone) => ({
		...stone,
		right: stone.right + right,
		away: stone.away + away,
	})),
});

/** Stones that rise one after the other out of the sea to the hill behind: pointed, each higher than the one before. */
function climbing(
	shore: Shore,
	cape: Cape,
	many: number,
	high: number,
	random: () => number,
): Stone[] {
	const lean = (random() - 0.5) * 1.6;
	const zero = edgeAt(shore, cape.at);
	return Array.from({ length: many }, (_, k) => {
		const on = k / (many - 1);
		const own = high * mix(0.3, 1, on ** 1.2) * mix(0.86, 1.08, random());
		// (From well within the kerb before the veranda, however near the cape comes to it.)
		const away = mix(Math.max(zero - 1.7, court.sand[0] + 0.5), zero + 2.3, on);
		const aside = (k % 2 ? 1 : -1) * mix(0.1, 0.34, random());
		const stone = stoneOf(own > 0.42 ? "tall" : "low", own, random);
		const reach = court.side - 0.3 - stone.wide / 2;
		return {
			...stone,
			right: clamp(cape.at + lean * (on - 0.3) * 2 + aside, -reach, reach),
			away: Math.min(away, court.sand[1] - 0.2 - stone.wide / 2),
			lean: [lean * 0.06, 0.1] as const,
		};
	});
}

/**
 * A court with a shore: its stones on the capes, each group on its own, what stands off it, and great stones here and
 * there along its edge. The first group is all that is on land, and has the shore; the islands follow.
 */
export function shored(
	seed: number,
	shore: Shore,
	capes: readonly Cape[],
	{
		on,
		high,
		isles,
		low,
		clear,
		climbs = 0,
		lone = 0,
		inland: back = [0.8, 3],
	}: Shored,
): Group[] {
	const random = randomOf(seed, 407);
	const [near, far] = court.sand;
	const { side } = court;
	const land = on.map((count, k) =>
		groupOf(
			count,
			high * (k ? mix(0.45, 0.7, random()) : 1),
			0,
			0,
			random,
			k > 0 && random() < 0.5,
		),
	);
	const sea = isles.map((count) =>
		groupOf(count, low * mix(0.8, 1.15, random()), 0, 0, random, true),
	);
	/** Metres by which its stones stand too near the edge, on whichever side of it they belong, or the court's kerbs. */
	const astray = ({ stones }: Group, inland: boolean) =>
		stones.reduce((sum, { right, away, wide }) => {
			const off = offShore(shore, right, away) * (inland ? -1 : 1);
			const kerb = Math.min(
				away - near,
				far - away,
				side - right,
				side + right,
			);
			return (
				sum +
				Math.max(0, (inland ? INLAND : clear) + wide / 2 - off) +
				Math.max(0, 0.45 + wide / 2 - kerb)
			);
		}, 0);
	const taken = climbs ? 1 : 0;
	const all = best(
		500,
		() => [
			...land.map((group, k) => {
				const cape = capes[(k + taken) % capes.length]!;
				const right = clamp(
					cape.at + (random() - 0.5) * cape.broad * (k < capes.length ? 1 : 4),
					2 - side,
					side - 2,
				);
				return moved(
					group,
					right,
					edgeAt(shore, right) + mix(...back, random()),
				);
			}),
			...sea.map((group, k) => {
				const right = mix(-side + 3, side - 3, (k + random()) / sea.length);
				return moved(
					group,
					right,
					edgeAt(shore, right) - clear - mix(0.3, 1.8, random()),
				);
			}),
		],
		(all) =>
			faultsOf(all) +
			all.reduce((sum, one, k) => sum + astray(one, k < land.length), 0),
	);
	const stones = all.slice(0, land.length).flatMap((group) => group.stones);
	if (climbs)
		stones.unshift(...climbing(shore, capes[0]!, climbs, high * 1.2, random));
	/** (None lies where a group is, or another.) */
	const free = (right: number) =>
		Math.min(
			9,
			...stones.map((stone) => Math.abs(stone.right - right) - stone.wide / 2),
		);
	for (let k = 0; k < lone; k++) {
		const stone = stoneOf("low", mix(0.6, 1.15, random()), random);
		const half = stone.wide / 2;
		const reach = side - 0.3 - half;
		const right = best(
			30,
			() => mix(-reach, reach, (k + random()) / lone),
			(right) => Math.max(0, 1.4 + half - free(right)),
		);
		if (free(right) < 0.6 + half) continue;
		stones.push({
			...stone,
			right,
			away: clamp(
				edgeAt(shore, right) + mix(-0.35, 0.5, random()),
				near + 0.5 + half,
				far - 0.2 - half,
			),
		});
	}
	const [first] = stones;
	return [
		{
			right: first?.right ?? 0,
			away: first?.away ?? far,
			stones,
			shore,
		},
		...all.slice(land.length),
	];
}
