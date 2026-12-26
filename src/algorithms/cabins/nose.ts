/**
 * The front of an aeroplane from within: walls that go in towards its nose and lean in over whoever sits there, with
 * windows in one band of them, between a wall at the back with a way through it and a level ceiling. From outside
 * nothing of it is drawn: whoever looks in from there does so past a dark face, as into a doll's house.
 */
import { level } from "../rooms/faces";
import type { P } from "../rooms/kinds";
import { createPieces } from "../rooms/pieces";
import { cross, dot, sub, unit, type V } from "../vector";
import { endOf } from "./ends";
import { type Corner, facing, holed, type On } from "./faces";
import type { Section, WayIn, XY } from "./kinds";

/** Metres from one corner to the next, for shade to lie in it: along a wall, and on the floor. */
const CELL = 0.4;
const FLOOR = 0.25;
/** How far one sees past the way at the back, and how much wider than that what is there is. */
const [DEEP, MORE] = [1.1, 1.6] as const;
/** How far what is over one there is over the way in. */
const OVER = 0.3;
/** How far the dark face goes from the middle. */
const FAR = 14;

/** Half of its outline at a height, on the right: from the wall at the back to the middle of the front. */
export type Ring = { high: number; half: readonly P[] };
export type NosePlan<Stuff extends string = string> = {
	/** From the floor to the ceiling. Each has as many places as the others, and all begin at the same wall. */
	rings: readonly Ring[];
	/** What is between each and the next. */
	bands: readonly {
		stuff: Stuff;
		/** The faces with a window in them, from the back on. */
		glazed?: readonly number[];
	}[];
	/** How wide the frame round a window is, how round its corners are, and how far back in the wall it is. */
	windows: { rim: number; round: number; deep: number; frame: Stuff };
	/** The way through the wall at the back. */
	door: Omit<WayIn, "is"> & { high: number; stuff: Stuff };
	floor: Stuff;
	ceiling: Stuff;
	/** What is round it for whoever looks in from outside; and from where to the front it is open for them. */
	round: { stuff: Stuff; from: number };
};

/** One flat face between two rings, as places on it are in the room: so far along it, and so far up. */
function faceOf([a, b, c, d]: readonly [V, V, V, V], side: 1 | -1) {
	const gap = (p: V, q: V) => Math.hypot(...sub(p, q));
	const [long, up] = [(gap(a, b) + gap(d, c)) / 2, (gap(a, d) + gap(b, c)) / 2];
	const right = unit(sub(b, a));
	const over = unit(sub(d, a));
	/** To whoever is in it: the way that is not away from the middle. */
	const own = unit(cross(right, over));
	const look = (dot(own, [-(a[0] + b[0]), 0, -(a[2] + b[2])]) < 0
		? own.map((k) => -k)
		: own) as unknown as V;
	const turned = ([x, y, z]: V): V => [side * x, y, z];
	return {
		long,
		up,
		/** A place on it, `back` metres behind it. */
		as([x, y]: On, back = 0): Corner {
			const [s, t] = [x / long, y / up];
			const at = [0, 1, 2].map(
				(k) =>
					(a[k]! * (1 - s) + b[k]! * s) * (1 - t) +
					(d[k]! * (1 - s) + c[k]! * s) * t -
					look[k]! * back,
			) as unknown as V;
			return { at: turned(at), look: turned(look), lies: [x, y, back] };
		},
		/** Which way is along it and up it. */
		way: ([x, y]: On): V =>
			turned([0, 1, 2].map((k) => right[k]! * x + over[k]! * y) as never as V),
	};
}

/** Tells of what no nose can be built from. */
function sound({ rings, bands, door, windows }: NosePlan) {
	const many = rings[0]?.half.length ?? 0;
	if (rings.length < 2 || many < 2)
		throw new RangeError("a nose has two rings of two places at the least");
	if (bands.length !== rings.length - 1)
		throw new RangeError("there is one band from each ring to the next");
	for (const [i, { high, half }] of rings.entries()) {
		if (half.length !== many)
			throw new RangeError(`ring ${i} has ${half.length} places, not ${many}`);
		if (!(high > (rings[i - 1]?.high ?? -Infinity)))
			throw new RangeError(`ring ${i} is not over the one before it`);
		for (const [x, z] of half)
			if (!(x >= 0) || !Number.isFinite(x) || !Number.isFinite(z))
				throw new RangeError(`ring ${i} has a place at ${x}, ${z}`);
		if (half[0]![1] !== rings[0]!.half[0]![1])
			throw new RangeError(`ring ${i} begins at another wall`);
	}
	for (const { glazed = [] } of bands)
		for (const i of glazed)
			if (!(i in rings[0]!.half) || i >= many - 1)
				throw new RangeError(`there is no face ${i} for a window`);
	if (!(windows.rim > 0) || !(windows.round >= 0) || !(windows.deep >= 0))
		throw new RangeError("a window has a frame");
	if (
		!(door.wide > 0) ||
		!(door.high > 0) ||
		!(door.open >= 0 && door.open <= 1)
	)
		throw new RangeError("the way in is so wide and so high, and open or shut");
}

/** Half of how wide it is at so many metres from the middle of its length, for each ring. */
const halfOf = ({ half }: Ring, z: number) => {
	for (let i = 1; i < half.length; i++) {
		const [a, b] = [half[i - 1]!, half[i]!];
		if (z >= a[1] && z <= b[1] && b[1] > a[1])
			return a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]);
	}
	return 0;
};

/** Its right half cut across at so many metres from the middle of its length, from the floor up: where a ring does not go as far as that, it closes over the middle on the way there. */
function cutAcross(rings: readonly Ring[], z: number): XY[] {
	const reaches = ({ half }: Ring) => z <= half.at(-1)![1];
	return rings.flatMap((ring, i) => {
		const own = reaches(ring) ? [[halfOf(ring, z), ring.high] as XY] : [];
		const under = rings[i - 1];
		if (!under || reaches(under) === reaches(ring)) return own;
		/** Where the edges from the one to the other are cut, from its side to the middle. */
		const edges = under.half.flatMap(([x, far], j): XY[] => {
			const [over, back] = ring.half[j]!;
			if (far < z === back < z) return [];
			const t = (far - z) / (far - back);
			return [[x + (over - x) * t, under.high + (ring.high - under.high) * t]];
		});
		return own.length ? [...edges.toReversed(), ...own] : edges;
	});
}

/** How high it is over a place on the floor. */
export function overNose({ rings }: Pick<NosePlan, "rings">, [x, z]: P) {
	const ends = rings.map(({ half }) => half.at(-1)![1]);
	const cut = cutAcross(rings, Math.min(z, Math.max(...ends)));
	const at = Math.min(Math.abs(x), Math.max(...cut.map(([half]) => half)));
	for (let i = cut.length - 1; i > 0; i--) {
		const [[upper, high], [lower, low]] = [cut[i]!, cut[i - 1]!];
		if (at <= upper) return high;
		if (at <= lower)
			return high - ((at - upper) / (lower - upper)) * (high - low);
	}
	return cut[0]![1];
}

/** All of its outline at a height, going round so that it is on the right hand on a map with +z down. */
export function outlineOf({ half }: Ring): P[] {
	const left = half.map(([x, z]): P => [-x, z]);
	return [left[0]!, ...half, ...left.slice(1).toReversed()].filter(
		([x, z], i, all) => {
			const [px, pz] = all[(i + all.length - 1) % all.length]!;
			return Math.hypot(x - px, z - pz) > 1e-6;
		},
	);
}

export function noseOf<S extends string>(plan: NosePlan<S>) {
	sound(plan);
	const { rings, bands, windows, door, floor, ceiling } = plan;
	const out = createPieces<S>();
	const walls = new Map<S, ReturnType<typeof facing>>();
	const [frames, sides] = [facing(), facing()];
	for (const [k, { stuff, glazed = [] }] of bands.entries()) {
		const wall = walls.get(stuff) ?? facing();
		walls.set(stuff, wall);
		const [low, high] = [rings[k]!, rings[k + 1]!];
		const at = ({ half, high }: Ring, i: number): V => [
			half[i]![0],
			high,
			half[i]![1],
		];
		for (let i = 0; i < low.half.length - 1; i++)
			for (const side of [1, -1] as const) {
				const { long, up, as, way } = faceOf(
					[at(low, i), at(low, i + 1), at(high, i + 1), at(high, i)],
					side,
				);
				if (glazed.includes(i)) {
					const { rim, deep } = windows;
					const [wide, tall] = [long - 2 * rim, up - 2 * rim];
					const hole = holed([long / 2, up / 2], wide, tall, windows.round);
					const ring: On[] = [
						[0, 0],
						[long, 0],
						[long, up],
						[0, up],
					];
					frames.pierced([ring, hole.map(({ on }) => on)], as);
					const inward = (back: number) =>
						hole.map(({ on, out }) => ({
							...as(on, back),
							look: way([-out[0], -out[1]]),
						}));
					sides.between(inward(0), inward(deep));
					continue;
				}
				const [across, over] = [long, up].map((it) =>
					Math.max(1, Math.round(it / CELL)),
				) as [number, number];
				for (let m = 0; m < across; m++)
					for (let n = 0; n < over; n++)
						wall.four([
							as([(m / across) * long, (n / over) * up]),
							as([((m + 1) / across) * long, (n / over) * up]),
							as([((m + 1) / across) * long, ((n + 1) / over) * up]),
							as([(m / across) * long, ((n + 1) / over) * up]),
						]);
			}
	}
	for (const [stuff, own] of walls) out.add("nose", "wall", stuff, own.mesh());
	out.add("window-frames", "wall", windows.frame, frames.mesh());
	const top = rings.at(-1)!;
	out.add(
		"ceiling",
		"wall",
		ceiling,
		level(outlineOf(top), FLOOR, { up: () => top.high, looks: -1 }),
	);
	out.add("floor", "floor", floor, level(outlineOf(rings[0]!), FLOOR));

	const back = rings[0]!.half[0]![1];
	const section: Section<S> = {
		from: [rings[0]!.half[0]![0], 0],
		bands: [
			...rings.slice(1).map(({ high, half }, i) => ({
				to: [half[0]![0], high] as XY,
				stuff: bands[i]!.stuff,
			})),
			...(top.half[0]![0] > 0
				? [{ to: [0, top.high] as XY, stuff: ceiling }]
				: []),
		],
	};
	const { high, stuff, ...way } = door;
	const wall = createPieces<S>();
	const end = {
		stuff: bands[0]!.stuff,
		high,
		ways: [{ ...way, is: "none" as const }],
		filled: stuff,
	};
	endOf(wall, section, end, back, 1, floor);
	/** Whatever has a depth is there only for whoever is in it: from outside it would hang in the air. */
	out.nearer(() => {
		out.add("window-sides", "wall", windows.frame, sides.mesh());
		for (const { name, role, stuff, shape } of wall.all)
			if (name.startsWith("way-")) out.add(name, role, stuff, shape);
	});
	for (const it of wall.all)
		if (it.name === "end") out.add(it.name, it.role, it.stuff, it.shape);
	past(plan, back, out);
	around(plan, section, back, out);
	return out.all;
}

/** What is behind the way in, closed all round: little light gets there, and none of it stands before whoever looks in from behind. */
function past<S extends string>(
	{ rings, door, bands, floor }: NosePlan<S>,
	back: number,
	out: ReturnType<typeof createPieces<S>>,
) {
	const wide = Math.max(...rings.map(({ half }) => half[0]![0]));
	const half = door.wide / 2;
	const [a, b] = [
		Math.min(door.at - half, Math.max(door.at - half - MORE, -wide)),
		Math.max(door.at + half, Math.min(door.at + half + MORE, wide)),
	];
	const [far, top] = [back - 0.06 - DEEP, door.high + OVER];
	const [wall, foot, leaf, rim] = [facing(), facing(), facing(), facing()];
	const at =
		(look: V) =>
		(place: V): Corner => ({ at: place, look, lies: place });
	const [ahead, up, down] = [at([0, 0, 1]), at([0, 1, 0]), at([0, -1, 0])];
	wall.four([
		ahead([a, 0, far]),
		ahead([b, 0, far]),
		ahead([b, top, far]),
		ahead([a, top, far]),
	]);
	for (const [x, look] of [
		[a, 1],
		[b, -1],
	] as const) {
		const aside = at([look, 0, 0]);
		wall.four([
			aside([x, 0, far]),
			aside([x, 0, back]),
			aside([x, top, back]),
			aside([x, top, far]),
		]);
	}
	wall.four([
		down([a, top, far]),
		down([b, top, far]),
		down([b, top, back]),
		down([a, top, back]),
	]);
	// (A little lower than the threshold, that one sees only from within.)
	foot.four([
		up([a, -0.004, far]),
		up([b, -0.004, far]),
		up([b, -0.004, back]),
		up([a, -0.004, back]),
	]);
	// (`hall`: as what is past the door of a room, ../../stages/rooms/build.ts.)
	out.add("hall-wall", "wall", bands[0]!.stuff, wall.mesh());
	out.add("hall-floor", "wall", floor, foot.mesh());
	// It slides aside behind the wall.
	const middle = door.at + door.open * door.wide * 0.96;
	const [c, d] = [middle - door.wide / 2, middle + door.wide / 2];
	const z = back - 0.02;
	const edge = at([-1, 0, 0]);
	leaf.four([
		ahead([c, 0.004, z]),
		ahead([d, 0.004, z]),
		ahead([d, door.high, z]),
		ahead([c, door.high, z]),
	]);
	rim.four([
		edge([c, 0.004, z]),
		edge([c, 0.004, z - 0.035]),
		edge([c, door.high, z - 0.035]),
		edge([c, door.high, z]),
	]);
	out.add("way-door", "wall", door.stuff, leaf.mesh());
	// (Whoever looks in from behind would see a rod where its edge is.)
	out.nearer(() => out.add("way-door-edge", "wall", door.stuff, rim.mesh()));
}

/** The dark faces that one looks in past: where its front is open, and at its back. */
function around<S extends string>(
	{ rings, round }: NosePlan<S>,
	section: Section<S>,
	back: number,
	out: ReturnType<typeof createPieces<S>>,
) {
	const dark = facing();
	const ringAt = (half: readonly XY[]): On[] => [
		...half,
		...half
			.toReversed()
			.filter(([x]) => x > 1e-6)
			.map(([x, y]): On => [-x, y]),
	];
	const outer: On[] = [
		[-FAR, -FAR],
		[FAR, -FAR],
		[FAR, FAR],
		[-FAR, FAR],
	];
	const front = cutAcross(rings, round.from);
	for (const [half, z, look] of [
		[front, round.from, 1],
		[[section.from, ...section.bands.map(({ to }) => to)], back, -1],
	] as const)
		dark.pierced([outer, ringAt(half)], ([x, y]) => ({
			at: [x, y, z],
			look: [0, 0, look],
			lies: [x, y, 0],
		}));
	out.add("hall-round", "wall", round.stuff, dark.mesh());
}
