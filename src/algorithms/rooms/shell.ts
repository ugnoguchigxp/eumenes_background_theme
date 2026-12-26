/**
 * The shell of a room out of its plan: floor, walls with their holes, ceiling and beams, what covers the foot of the
 * walls and goes round the openings, and what one sees past an open door. What fills the openings, stands in the room or
 * hangs in it is not here: `openings` says where that goes.
 */
import { beams, ceilingOf, runOf, type Sky } from "./ceiling";
import { face, level, reveal } from "./faces";
import { gateIn } from "./gates";
import { doors, type Opening, type P, type RoomPlan } from "./kinds";
import {
	framed,
	grown,
	type Hole,
	holeOf,
	isCircle,
	outlineOf,
} from "./openings";
import { after, bendAt, inside, type WallAt, wallAt } from "./outline";
import { createPieces, type Frame, growing, type Pieces } from "./pieces";
import type { Mesh } from "../mesh";
import type { V } from "../vector";

/** What frames and leaves are put into: x along the wall from the middle of the opening, its foot at 0. */
export type Filled<S extends string> = {
	opening: Opening<S>;
	/** The wall that it is in. */
	wall: number;
	frame: Frame;
};

/** Where one looks in, light comes in by tall windows over nearly all of the wall: about so far apart, with so much of the wall between two. */
export const AWAY = {
	side: 0.08,
	low: 0.1,
	high: 0.92,
	each: 1.9,
	between: 0.32,
} as const;
/** Metres that the shadow of such a wall lies once more behind it. */
const BEHIND = 0.06;
/** How deep what covers the foot of a wall is. */
const BOARD = 0.016;

export type Shell<S extends string> = {
	pieces: Pieces<S>["all"];
	openings: Filled<S>[];
	sky: Sky;
};

/** Makes the shell of a plan that is sound (./sound.ts). */
export function shellOf<S extends string>(plan: RoomPlan<S>): Shell<S> {
	const out = createPieces<S>();
	const { outline, walls, finish } = plan;
	const sky = ceilingOf(plan);
	out.add("floor", "floor", finish.floor, level(outline, 0.12));
	out.add(
		"ceiling",
		"wall",
		finish.ceiling,
		level(outline, 0.3, {
			up: sky.up,
			looks: -1,
			side: sky.side,
			// (Sheets lie across what bears them.)
			turned:
				!!plan.ceiling.beams?.over &&
				Math.abs(runOf(plan.ceiling, sky)[1]) > 0.5,
		}),
	);
	beams(plan, out, sky);
	shades(plan, out, sky);
	const all = outline.map((_, i) => wallAt(plan, i));
	const runs = alongRuns(plan, all);
	const openings: Filled<S>[] = [];
	for (const [i, wall] of walls.entries()) {
		const at = all[i]!;
		const frame: Frame = { at: at.from, turn: at.turn };
		const stuff = wall.stuff ?? finish.wall;
		const holes = wall.openings.map(holeOf);
		const roof = (a: number) => sky.up(at.on(a));
		const ridges = ridgesOf(sky, at);
		const { dado } = finish;
		const faced = (holes: readonly Hole[], bands: readonly number[]) =>
			face({
				long: at.long,
				holes,
				roof,
				ridges,
				bands,
				from: runs[i]!,
				bends: bendsOf(plan, i),
			});
		const lined = () => {
			const [lower, upper] = faced(holes, dado ? [dado.high] : []);
			if (upper && dado) {
				out.add("dado", "wall", dado.stuff, lower!, frame);
				out.add("wall", "wall", stuff, upper, frame);
			} else out.add("wall", "wall", stuff, lower!, frame);
		};
		if (wall.away) {
			const light = opened(plan, i, all);
			const [open] = faced(light, []);
			out.add("open", "unseen", stuff, open!, frame);
			// (Whoever is in the room and looks back sees a wall there as any other.)
			out.nearer(() => {
				// (And as `shades` says, its shadow once more a little behind it, open so much wider that no less light comes in.)
				const wider = light.map((it) => ({
					...it,
					from: it.from && it.from - BEHIND,
					to: Math.min(at.long, it.to + BEHIND),
					low: (a: number) => it.low(a) - BEHIND,
					high: (a: number) => it.high(a) + BEHIND,
				}));
				const [shade] = faced(wider, []);
				const behind = { ...frame, at: at.on(0, -BEHIND) };
				out.add("shade", "unseen", stuff, shade!, behind);
				lined();
				footed(plan, out, i, at, frame);
				posted(plan, out, i, at, frame, roof);
			});
			continue;
		}
		lined();
		capped(plan, out, sky, i, all);
		for (const [k, opening] of wall.openings.entries()) {
			const boarded = opening.is === "window" && finish.casing > 0;
			out.add(
				"reveal",
				"solid",
				boarded ? finish.trim : stuff,
				reveal(holes[k]!, plan.thick),
				frame,
			);
			cased(plan, out, opening, frame);
			if (leadsIn(opening) || opening.is === "gate")
				threshold(plan, out, opening, frame);
			if (leadsIn(opening) && seenPast(opening))
				hall(plan, out, opening, at, frame);
			const [x, , z] = at.at(opening.at, 0);
			openings.push({ opening, wall: i, frame: { at: [x, z], turn: at.turn } });
		}
		footed(plan, out, i, at, frame);
		posted(plan, out, i, at, frame, roof);
	}
	return { pieces: out.all, openings, sky };
}

/** Whether one sees through a door to what is past it. */
const seenPast = ({ kind, open = 0 }: Opening) => kind === "none" || open > 0;
/** Whether one comes through it to a hall, and not out of doors. */
export const leadsIn = ({ is, kind }: Opening) =>
	is === "door" && !doors[kind as keyof typeof doors];

/** What the light comes in by where one looks in: walls next to one another there have one row of windows. */
function opened<S extends string>(
	{ walls, high }: RoomPlan<S>,
	i: number,
	all: readonly WallAt[],
): Hole[] {
	const n = walls.length;
	/** How far the row goes on from this wall to that side. */
	const beside = (by: 1 | -1) => {
		let long = 0;
		for (let k = by; Math.abs(k) < n && after(walls, i, k).away; k += by)
			long += after(all, i, k).long;
		return long;
	};
	const { long } = all[i]!;
	const before = beside(-1);
	const row = before + long + beside(1);
	const { side, low, high: top, each, between } = AWAY;
	const free = row * (1 - 2 * side);
	const many = Math.max(1, Math.round(free / each));
	const wide = (free + between) / many - between;
	return Array.from({ length: many }, (_, k): Hole => {
		const from = row * side + k * (wide + between) - before;
		return {
			from: Math.max(0, from),
			to: Math.min(long, from + wide),
			low: () => high * low,
			high: () => high * top,
			breaks: [],
			outline: [],
		};
	}).filter(({ from, to }) => to - from > 1e-3);
}

/**
 * What keeps the sun out besides, a little behind walls and over the ceiling: a face alone lets some of it past its edges,
 * as shadows are soft and begin a little off what throws them.
 */
function shades<S extends string>(plan: RoomPlan<S>, out: Pieces<S>, sky: Sky) {
	const { outline, walls, finish, thick } = plan;
	const { up, side } = sky;
	/** How much further than a corner what is behind the walls there goes. */
	const past = outline.map(
		(_, i) => thick * Math.tan(Math.min(1.2, bendAt(outline, i)) / 2),
	);
	const behind = outline.map((_, i) => wallAt(plan, i).on(-past[i]!, -thick));
	const over = (p: P) => up(p) + 0.06;
	/** (Nobody sees how its stuff lies on it.) */
	const shade = (stuff: S, shape: Mesh, frame?: Frame) =>
		out.add(
			"shade",
			"unseen",
			stuff,
			{
				...shape,
				extra: {
					on: { size: 3, data: new Float32Array(shape.position.length) },
				},
			},
			frame,
		);
	shade(finish.ceiling, level(behind, 1, { up: over, side }));
	for (const [i, { away, openings }] of walls.entries()) {
		if (away) continue;
		const at = wallAt(plan, i);
		const [before, end] = [past[i]!, after(past, i)];
		const [shape] = face({
			long: at.long + before + end,
			// (Past a door that is shut there is no daylight, and past a gate as far as it is up.)
			holes: openings
				.flatMap((it) => {
					if (it.is !== "gate") return !leadsIn(it) || seenPast(it) ? [it] : [];
					const { clear } = gateIn(plan, i, it);
					return clear > 0.02 ? [{ ...it, high: clear }] : [];
				})
				.map((opening) => {
					const { from, to, low, high, breaks } = holeOf(opening);
					return {
						from: from + before,
						to: to + before,
						low: (a) => low(a - before),
						high: (a) => high(a - before),
						breaks: breaks.map((a) => a + before),
						outline: [],
					};
				}),
			roof: (a) => over(at.on(a - before, -thick)),
			ridges: ridgesOf(sky, at).map((a) => a + before),
			bands: [],
			from: 0,
			bends: [0, 0],
			cell: 1,
		});
		shade(finish.wall, shape!, {
			at: at.on(-before, -thick),
			turn: at.turn,
		});
	}
}
/** Where along a wall the ridge of the ceiling is over it. */
function ridgesOf({ side }: Sky, { on, long }: WallAt) {
	if (!side) return [];
	const [a, b] = [side(on(0)), side(on(long))];
	return a * b < 0 ? [(a / (a - b)) * long] : [];
}

/** So many radians and less is no corner to a pattern that goes on over it. */
const SOFT = 0.5;
/** No further than this goes a pattern on: numbers stay small, for whoever draws it to pack them. */
const LONGEST = 12.8;
/** Where on its stuff each wall begins: a pattern goes on from one wall to the next in a curve, and has the middle of all of that at 0. */
function alongRuns({ outline, walls }: RoomPlan, all: readonly WallAt[]) {
	const n = walls.length;
	const goesOn = (i: number) =>
		!walls[i]!.away === !after(walls, i).away &&
		Math.abs(bendAt(outline, (i + 1) % n)) < SOFT;
	const from = all.map(({ long }) => -long / 2);
	const first = walls.findIndex((_, i) => !goesOn((i + n - 1) % n));
	if (first < 0) return from;
	for (let k = 0; k < n;) {
		const run = [(first + k) % n];
		let long = all[run[0]!]!.long;
		while (run.length < n - k && goesOn(run.at(-1)!)) {
			const next = (run.at(-1)! + 1) % n;
			long += all[next]!.long;
			if (long > LONGEST) break;
			run.push(next);
		}
		let at = -run.reduce((sum, i) => sum + all[i]!.long, 0) / 2;
		for (const i of run) {
			from[i] = at;
			at += all[i]!.long;
		}
		k += run.length;
	}
	return from;
}
/** How far the way that a wall looks is turned at its ends, where it goes on in a curve. */
function bendsOf({ outline, walls }: RoomPlan, i: number): P {
	const smooth = (k: number) => walls[i]!.smooth && after(walls, i, k).smooth;
	return [
		smooth(-1) ? bendAt(outline, i) / 2 : 0,
		smooth(1) ? -bendAt(outline, (i + 1) % outline.length) / 2 : 0,
	];
}

/** The top of a wall, cut through, as one sees it from above. */
function capped<S extends string>(
	{ walls, finish, thick }: RoomPlan<S>,
	out: Pieces<S>,
	sky: Sky,
	i: number,
	all: readonly WallAt[],
) {
	const at = all[i]!;
	/** Where its outside ends: at a corner where that of the next one does, and else square to it. */
	const corner = (other: number, x: number): P => {
		const next = all[(i + other + walls.length) % walls.length]!;
		if (after(walls, i, other).away) return at.on(x, -thick);
		const [a, b] = [at.inward, next.inward];
		const by = thick / Math.max(0.3, 1 + a[0] * b[0] + a[1] * b[1]);
		const [px, pz] = at.on(x);
		return [px - (a[0] + b[0]) * by, pz - (a[1] + b[1]) * by];
	};
	const stops = [0, ...ridgesOf(sky, at), at.long];
	const near = stops.map((x) => at.on(x));
	const far = stops.map((x, k) =>
		k === 0
			? corner(-1, 0)
			: k === stops.length - 1
				? corner(1, at.long)
				: at.on(x, -thick),
	);
	const made = growing();
	for (let k = 0; k + 1 < stops.length; k++) {
		const places = [near[k]!, near[k + 1]!, far[k + 1]!, far[k]!];
		const under = [near[k]!, near[k + 1]!, near[k + 1]!, near[k]!];
		const four = places.map(([x, z], m): V => [
			x,
			sky.up(under[m]!) + 0.002,
			z,
		]) as [V, V, V, V];
		made.quad(
			four,
			[0, 1, 0],
			four.map(([x, , z]): V => [x, z, 0]) as [V, V, V, V],
		);
	}
	out.add("top", "solid", finish.trim, made.mesh());
}

/** Boards round an opening, and a sill under a window. */
function cased<S extends string>(
	{ finish }: RoomPlan<S>,
	out: Pieces<S>,
	opening: Opening<S>,
	frame: Frame,
) {
	const { casing, trim } = finish;
	if (!casing) return;
	const stuff = opening.is === "window" ? (opening.stuff ?? trim) : trim;
	const round = isCircle(opening);
	out.add(
		"casing",
		"solid",
		stuff,
		framed(
			grown(opening, casing),
			outlineOf(opening),
			[0, 0.022],
			opening.low === 0,
		),
		frame,
	);
	if (opening.is !== "window" || round || opening.low < 0.1) return;
	const [a, b] = [-1, 1].map(
		(s) => opening.at + s * (opening.wide / 2 + casing + 0.03),
	) as [number, number];
	out.boards(
		"sill",
		stuff,
		[
			[
				[a, opening.low - 0.03, -0.02],
				[b, opening.low, 0.06],
			],
		],
		frame,
		0.006,
	);
}

/** What one sees past a door: the end of a hall. It keeps out of the room itself, where that goes round it. */
function hall<S extends string>(
	{ outline, finish, thick, high }: RoomPlan<S>,
	out: Pieces<S>,
	{ at: middle, wide, high: tall }: Opening<S>,
	{ on }: WallAt,
	frame: Frame,
) {
	const free = ([side, deep]: P) => {
		for (let k = 0; k <= 8; k++)
			for (const z of [0.05, deep / 2, deep]) {
				const x = middle + (k / 4 - 1) * (wide / 2 + side);
				if (inside(outline, on(x, -thick - z))) return false;
			}
		return true;
	};
	const [side, deep] = (
		[
			[0.4, 1.5],
			[0.12, 1.1],
			[0.02, 0.7],
			[0.02, 0.3],
		] as const
	).find(free) ?? [0.01, 0.12];
	const [a, b] = [middle - wide / 2 - side, middle + wide / 2 + side];
	const [z0, z1] = [-thick - deep, -thick];
	const top = Math.min(high, tall + 0.35);
	const wall = (p: P, q: P) => {
		const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
		const look: V = [-(q[1] - p[1]) / long, 0, (q[0] - p[0]) / long];
		walls.quad(
			[
				[p[0], 0, p[1]],
				[q[0], 0, q[1]],
				[q[0], top, q[1]],
				[p[0], top, p[1]],
			],
			look,
			[
				[0, 0, 0],
				[long, 0, 0],
				[long, top, 0],
				[0, top, 0],
			],
		);
	};
	const walls = growing();
	wall([a, z1], [a, z0]);
	wall([a, z0], [b, z0]);
	wall([b, z0], [b, z1]);
	const flat = (y: number, looks: 1 | -1) => {
		const made = growing();
		const four: [V, V, V, V] = [
			[a, y, z1],
			[b, y, z1],
			[b, y, z0],
			[a, y, z0],
		];
		if (looks < 0) four.reverse();
		made.quad(
			four,
			[0, looks, 0],
			four.map(([x, , z]): V => [x - middle, z, 0]) as [V, V, V, V],
		);
		return made.mesh();
	};
	out.add("hall", "solid", finish.wall, walls.mesh(), frame);
	out.add("hall-floor", "solid", finish.floor, flat(0, 1), frame);
	out.add("hall-ceiling", "solid", finish.ceiling, flat(top, -1), frame);
}

/** The floor goes on under a door. */
function threshold<S extends string>(
	{ finish, thick }: RoomPlan<S>,
	out: Pieces<S>,
	{ at: middle, wide }: Opening<S>,
	frame: Frame,
) {
	const sill = growing();
	const four: [V, V, V, V] = [
		[middle - wide / 2, 0.001, 0],
		[middle + wide / 2, 0.001, 0],
		[middle + wide / 2, 0.001, -thick],
		[middle - wide / 2, 0.001, -thick],
	];
	sill.quad(
		four,
		[0, 1, 0],
		four.map(([x, , z]): V => [x - middle, z, 0]) as typeof four,
	);
	out.add("threshold", "solid", finish.floor, sill.mesh(), frame);
}

/** What covers the foot of a wall, and the moulding under a level ceiling. */
function footed<S extends string>(
	{ outline, walls, finish, ceiling, high }: RoomPlan<S>,
	out: Pieces<S>,
	i: number,
	{ long }: WallAt,
	frame: Frame,
) {
	const { skirting, casing, trim, crown, dado } = finish;
	/** At a corner that stands into the room boards go on round it. */
	const juts = (k: number, deep: number) =>
		bendAt(outline, (i + k) % outline.length) < -0.3 ? deep : 0;
	/** The parts of the wall that no opening takes up at those heights. */
	const free = (deep: number, from: number, to: number) => {
		const parts: [P, P][] = [];
		let x = -juts(0, deep);
		const end = long + juts(1, deep);
		const taken = walls[i]!.openings.filter(
			(o) => o.low < to && o.low + o.high > from,
		)
			.map(({ at, wide }): P => [
				at - wide / 2 - casing,
				at + wide / 2 + casing,
			])
			.toSorted((a, b) => a[0] - b[0]);
		for (const [a, b] of [...taken, [end, end] as P]) {
			if (a - x > 0.02)
				parts.push([
					[x, a],
					[from, to],
				]);
			x = Math.max(x, b);
		}
		return parts.map(
			([[a, b], [low, top]]) =>
				[
					[a, low, 0],
					[b, top, deep],
				] as const,
		);
	};
	if (skirting) out.boards("skirting", trim, free(BOARD, 0, skirting), frame);
	if (dado)
		out.boards(
			"rail",
			trim,
			free(0.026, dado.high - 0.02, dado.high + 0.02),
			frame,
			0.006,
		);
	if (crown && ceiling.kind === "flat")
		out.boards(
			"crown",
			trim,
			(
				[
					[0.045, 0.07],
					[0.085, 0.045],
					[0.12, 0.02],
				] as const
			).map(([down, deep]) => [
				[-juts(0, deep), high - down, 0],
				[long + juts(1, deep), high - down + 0.045, deep],
			]),
			frame,
			0.008,
		);
}

/** Posts that stand in a wall, and rails from one to the next: over the doors, and at the top. */
function posted<S extends string>(
	{ walls, finish, high }: RoomPlan<S>,
	out: Pieces<S>,
	i: number,
	{ long }: WallAt,
	frame: Frame,
	roof: (a: number) => number,
) {
	const { posts } = finish;
	if (!posts || long < 0.5) return;
	const { stuff, each } = posts;
	const { openings } = walls[i]!;
	const half = 0.055;
	const many = Math.max(1, Math.round(long / each));
	const stand = new Set<number>();
	for (let k = 0; k <= many; k++)
		stand.add(Math.min(long - half, Math.max(half, (long * k) / many)));
	// (One stands at each side of a door.)
	for (const { at, wide, is } of openings)
		if (is !== "window")
			for (const s of [-1, 1]) stand.add(at + s * (wide / 2 + half));
	const own: number[] = [];
	for (const a of [...stand].toSorted((a, b) => a - b)) {
		const free = openings.every(
			(o) => Math.abs(o.at - a) > o.wide / 2 + half - 1e-6,
		);
		if (
			free &&
			(own.length === 0 || a - own.at(-1)! > 0.3) &&
			a > 0 &&
			a < long
		)
			own.push(a);
	}
	out.boards(
		"posts",
		stuff,
		own.map((a) => [
			[a - half, 0, 0],
			[a + half, Math.min(roof(a - half), roof(a + half)) - 0.002, 0.03],
		]),
		frame,
	);
	const over = Math.max(
		1.78,
		...openings.filter(({ is }) => is !== "window").map((o) => o.high),
	);
	const rails: (readonly [V, V])[] = [
		[
			[0, high - 0.09, 0],
			[long, high - 0.002, 0.034],
		],
	];
	const cut = openings.some(
		(o) => o.low < over + 0.1 && o.low + o.high > over + 0.01,
	);
	if (!cut && over + 0.14 < high)
		rails.push([
			[0, over, 0],
			[long, over + 0.1, 0.034],
		]);
	out.boards("rails", stuff, rails, frame);
}
