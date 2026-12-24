/** The rare sight of a canal: a great wheel behind the houses over the water. Its two sides turn on an axle that a frame carries before and behind, and its cabins hang between them. */
import { across, sectionOf, type Side, type Tint } from "../town/kinds";
import { scale, type Look } from "../town/writer";
import {
	Kind,
	WHEEL,
	inks,
	type District,
	type Town,
	type TownRoad,
	type TownStretch,
} from "./kinds";
import { placeOf } from "./vista";

/** Metres across it with the cabins, and to its axle from the ground. */
const WIDE = 58;
const HIGH = 33;
/** Metres between its two sides, and how thick each of them is. */
const APART = 3.6;
const THICK = 0.36;
/** A cabin, along the axle, up, and the way it goes round; the roof over it; and how far that hangs under its bar. */
const CABIN = [2.5, 2.2, 2.6] as const;
const ROOF = 0.16;
const HUNG = 0.55;
/** Metres along the axle from its middle to the frames' heads, clear of the wheel, and to their feet; and to these on either side. */
const HEAD = 3.1;
const FEET = 7.2;
const ASTRIDE = 10.5;
/** Metres that the feet go into the ground; how thick a leg is; and where the two of a frame are tied. */
const SUNK = 3;
const LEG = 1.1;
const TIED = 16;
/** Metres from the road's middle to its own, and how far it is turned towards those who come. */
const AWAY = 63;
const TURN = 0.62;
/** The houses' depth and a little; and what it keeps from a street where it hangs over the roofs. */
const HOUSES = 9.5;
const OVER = 3;
/** Higher than this there are no roofs; and none over its own canal (`LOW`, ./house.ts). */
const ROOFS = 27;
const LOW_ROOFS = 19;
/** Metres of the way before it, from where one is to see it. */
const BEFORE = 40;
/** Metres of the road before and after it that are looked over, and to each point of them. */
const LOOKED = 150;
const STEP = 3;
/** Metres beyond an open district that the row which closes it reaches (./ends.ts). */
const ROW = 11;
/** Metres that its middle keeps from a tower's, as far as they lie one behind the other. */
const TOWER = 12;

/** Where it is, all round: metres along the axle and to the side from its middle, and how low it comes there. */
const outline = [-1, 1].flatMap((side) => [
	...Array.from({ length: 30 }, (_, i) => {
		const off = (WIDE / 29) * i - WIDE / 2;
		const low = HIGH - Math.sqrt(Math.max(0, (WIDE / 2) ** 2 - off * off));
		return { on: (side * (APART + THICK)) / 2, off, low };
	}),
	...[-1, 1].flatMap((way) =>
		[0.25, 0.5, 0.75, 1].map((down) => ({
			on: side * (HEAD + down * (FEET - HEAD) + LEG / 2),
			off: way * down * ASTRIDE,
			low: HIGH * (1 - down),
		})),
	),
]);

/** Metres along the road and out from its middle, for what is `on` metres along the axle and `off` to the side of it. */
const besideRoad = (open: number, on: number, off: number) =>
	[
		Math.cos(TURN) * on - open * Math.sin(TURN) * off,
		open * (AWAY + Math.sin(TURN) * on) + Math.cos(TURN) * off,
	] as const;
/** The same in the world, where it stands beside the point `p` of the road. */
function pointOf(
	{ x, z, heading }: ReturnType<TownRoad["at"]>,
	open: number,
	{ on, off } = { on: 0, off: 0 },
) {
	const [along, u] = besideRoad(open, on, off);
	const [c, t] = [Math.cos(heading), Math.sin(heading)];
	return [x + c * along - t * u, z + t * along + c * u] as const;
}
/** What lies across the road at one of its points: metres to the houses on either side, and how high they are. */
type Lying = {
	p: ReturnType<TownRoad["at"]>;
	left: number;
	right: number;
	roofs: number;
};
function lyingAt(road: TownRoad, s: number, own: District): Lying {
	const near = [s, s - ROW, s + ROW].map((at) => road.at(Math.max(0, at)));
	const to = (side: Side) =>
		Math.max(...near.map((q) => across(sectionOf(road, q), q.open, side)));
	return {
		p: near[0]!,
		left: to(-1),
		right: to(1),
		roofs: near[0]!.district === own ? LOW_ROOFS : ROOFS,
	};
}
const known = new WeakMap<TownStretch, { s: number | undefined }>();
/** Where on the straight `seg` it can stand without touching a street, its houses or a tower: as far on as may be. */
function roomOn(road: TownRoad, seg: TownStretch) {
	let room = known.get(seg);
	if (!room) known.set(seg, (room = { s: lookOn(road, seg) }));
	return room.s;
}
function lookOn(road: TownRoad, seg: TownStretch) {
	const { from, to, open } = seg;
	const lying: Lying[] = [];
	for (let s = Math.max(0, from - LOOKED); s < to + LOOKED; s += STEP)
		lying.push(lyingAt(road, s, seg.district));
	const towers = road
		.stretches(Math.max(0, from - LOOKED), to + LOOKED)
		.flatMap((other) => placeOf(road, other) ?? []);
	const clear = (s: number) => {
		const here = road.at(s);
		return outline.every((point) => {
			const [x, z] = pointOf(here, open, point);
			if (towers.some((tower) => Math.hypot(tower.x - x, tower.z - z) < TOWER))
				return false;
			return lying.every(({ p, left, right, roofs }) => {
				const [c, t] = [Math.cos(p.heading), Math.sin(p.heading)];
				const [dx, dz] = [x - p.x, z - p.z];
				const u = dz * c - dx * t;
				// (Farther out the lines across a bend lie farther apart.)
				const apart = (STEP / 2 + 0.5) * (1 + Math.abs(p.bend * u));
				if (Math.abs(dx * c + dz * t) > apart) return true;
				const keeps = point.low > roofs ? OVER : HOUSES;
				return Math.abs(u) >= (u < 0 ? left : right) + keeps;
			});
		});
	};
	for (let s = to - 4; s >= from + BEFORE; s -= 4) if (clear(s)) return s;
}
/** Where it stands beside `seg`, if it does: on the first straight of a run with a rare sight that has room for it. */
export function wheelOf(road: TownRoad, seg: TownStretch): number | undefined {
	if (!seg.rare || seg.bend) return;
	let first = seg;
	// (The run's earlier straights, back to where it begins.)
	while (!first.begins && first.from > 0) {
		const [before] = road.stretches(first.from - 1, first.from);
		if (!before?.rare) break;
		first = before;
		if (!first.bend && roomOn(road, first) !== undefined) return;
	}
	return roomOn(road, seg);
}
/** Those between `from` and `to`, in the world, with half their width. */
export function wheelsWithin(road: TownRoad, from: number, to: number) {
	return road.stretches(Math.max(0, from), to).flatMap((seg) => {
		const s = wheelOf(road, seg);
		if (s === undefined) return [];
		const [x, z] = pointOf(road.at(s), seg.open);
		return [{ x, z, half: WIDE / 2 }];
	});
}

export function wheel(draft: Town, seg: TownStretch, from: number, to: number) {
	const s = wheelOf(draft.road, seg);
	if (s === undefined || s < from || s >= to) return;
	const yaw = seg.open * TURN;
	/** Something `on` metres along the axle and `off` to the side, turned by `turn` from the axle. */
	const put = (
		[on, off, h]: readonly [number, number, number],
		size: readonly [number, number, number],
		kind: number,
		tint: Tint,
		turn = 0,
		look: Look = {},
	) => {
		const [along, u] = besideRoad(seg.open, on, off);
		// (Straight out from where it stands, though the road should bend there.)
		const set = { ...look, yaw: yaw + turn, from: s };
		draft.box(s + along, u, h, size, kind, tint, set);
	};
	const iron = scale(inks.verdigris, 0.62);
	const wide = 2 * WHEEL.rim + 1;
	for (const side of [-1, 1]) {
		put(
			[(side * APART) / 2, 0, HIGH - wide / 2],
			[THICK, wide, wide],
			Kind.wheel,
			iron,
		);
		// A frame: two legs from the axle's bearing down, apart to all sides, and what ties them.
		put([side * HEAD, 0, HIGH - 1.5], [1.4, 2.8, 1.9], Kind.iron, inks.cast);
		const [low, high] = [-SUNK, HIGH - 0.8];
		const run = Math.hypot(FEET - HEAD, ASTRIDE);
		const shear = (high - low) / run;
		const thick = LEG * Math.hypot(1, shear);
		for (const way of [-1, 1])
			put(
				[
					(side * (HEAD + FEET)) / 2,
					(way * ASTRIDE) / 2,
					(low + high - thick) / 2,
				],
				[run, thick, LEG],
				Kind.pylon,
				inks.cast,
				Math.atan2(-way * ASTRIDE, side * (HEAD - FEET)),
				{ shear },
			);
		const down = (high - TIED) / (high - low);
		put(
			[side * (HEAD + down * (FEET - HEAD)), 0, TIED - LEG / 2],
			[2 * down * ASTRIDE, LEG, LEG * 0.7],
			Kind.pylon,
			inks.cast,
			Math.PI / 2,
		);
	}
	const [, across_] = besideRoad(seg.open, 0, 0);
	draft.round(
		s,
		across_,
		HIGH - 0.55,
		[2 * HEAD + 2, 1.1, 1.1],
		Kind.rod,
		scale(inks.brass, 0.8),
		{ yaw },
	);
	// The cabins, all of them written at the axle: they are carried out from there (./shape-glsl.ts).
	const paints = [inks.copper, inks.verdigris, scale(inks.brass, 0.75)];
	for (let i = 0; i < WHEEL.cabins; i++) {
		const paint = paints[i % paints.length]!;
		const look = { flag: (i * 2 * Math.PI) / WHEEL.cabins, seed: i };
		const part = (
			h: number,
			size: readonly [number, number, number],
			tint: Tint,
		) => put([0, 0, HIGH + h], size, Kind.cabin, tint, 0, look);
		const [deep, high, long] = CABIN;
		part(-0.1, [APART, 0.2, 0.2], inks.cast);
		part(-HUNG, [deep * 0.7, HUNG, 0.14], inks.cast);
		part(-HUNG - ROOF, [deep + 0.2, ROOF, long + 0.2], scale(paint, 0.6));
		part(-HUNG - ROOF - high, CABIN, scale(paint, 0.85));
	}
}
