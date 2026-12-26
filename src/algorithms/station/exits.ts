/** How one gets away from the platforms and over the rails: where flights of stairs, escalators and lifts stand, and what they lead to. Numbers alone. */
import {
	escalatorValues,
	lift,
	PLATE,
	stairsValues,
	treadsOf,
	type StairsAsked,
} from "../climbs";
import { profileOf } from "../climbs/escalator";
import type { P } from "../house/pieces";
import { understood } from "../values";
import { GROUND, type Platform, type Rect } from "./deck";
import type { StationAsked, Tell } from "./styles";
import type { Era, Land } from "./values";

/** One way up, with the values that it is asked for with (../climbs). Its foot is at `x`, `y`, `z`; `turn`: 0 goes up away from who watches. */
export type Flight = {
	/** The platform that it goes from; -1: from the ground beyond the rails. */
	on: number;
	kind: "stairs" | "escalator" | "lift" | "ramp";
	asked: Readonly<Record<string, number | string>>;
	x: number;
	y: number;
	z: number;
	turn: number;
	seed: number;
};
/** What goes side by side from a platform to a crossing: stairs, and escalators beside them. */
export type Lane = {
	on: number;
	/** Which of the crossings it leads to. */
	of: number;
	/** Its lower end, and which way it goes up. */
	x: number;
	y: number;
	z: number;
	turn: number;
	down: boolean;
	wide: number;
	/** Metres along to where one steps off, and up. */
	long: number;
	rise: number;
	/** What a wall or a roof goes along beside it, all of its steps below that; and so far below it they lie at the most. */
	line: readonly P[];
	skirt: number;
	/** Between two that are side by side stands a low wall there, across from its middle. */
	parts: readonly number[];
	/** Above there is a level floor from here on. */
	level: number;
};
export type Crossing = {
	kind: "bridge" | "over" | "passage";
	/** Its middle along the platform, half its width, how far it goes across, and how high its floor is over the rails. */
	x: number;
	half: number;
	z: P;
	level: number;
	/** Where it is borne, and how high the ground is there: on each platform, and beyond the last rails. */
	piers: readonly (readonly [z: number, y: number])[];
	/** Where lanes and lifts open into its sides, the left one and the right one. */
	left: readonly P[];
	right: readonly P[];
};

/** Nobody goes by a flight on less than this, from the edge by the rails. */
export const WAY = 1.72;
/** And from the fence behind. */
const ASIDE = 0.5;
/** How high a bridge's floor is over the rails: later there are wires under it. And a passage's under them. */
const LEVELS: Record<Era, number> = {
	"1900": 5.35,
	"1950": 6,
	"1980": 6.1,
	now: 6.1,
};
export const DEEP = -3.75;
/** The steps of each time, and how wide a flight then was as a rule. */
export const stepsOf = (
	land: Land,
	era: Era,
): Partial<StairsAsked> & { wide: number } =>
	era === "1900"
		? {
				of: land === "japan" ? "wood" : "stone",
				riser: 0.18,
				tread: 0.27,
				flight: 24,
				nosing: 0,
				hands: 1,
				wide: 1.83,
			}
		: era === "1950"
			? {
					of: "concrete",
					riser: 0.17,
					tread: 0.29,
					flight: 20,
					nosing: 0,
					hands: 1,
					wide: 2.1,
				}
			: land === "west"
				? {
						of: "concrete",
						riser: 0.16,
						tread: 0.3,
						flight: 12,
						landing: 1.5,
						nosing: 1,
						hands: era === "now" ? 2 : 1,
						wide: 2,
					}
				: {
						of: "concrete",
						riser: 0.16,
						tread: 0.3,
						flight: 18,
						landing: 1.3,
						nosing: 1,
						hands: era === "now" ? 2 : 1,
						wide: 2.4,
					};

/** So much wider than its steps an escalator is. */
const MORE = 0.56;
const GAP = 0.16;
/** So far out from half its width a crossing's walls go. */
export const RIM = 0.1;

/** What goes side by side on so much room: stairs always, and escalators as far as there is room for them. */
function abreast(
	asked: StationAsked,
	room: number,
	narrow: number,
	tell: Tell,
) {
	const wanted = { none: 0, up: 1, down: 1, both: 2 }[asked.escalators];
	const usual =
		stepsOf(asked.land, asked.built).wide *
		(asked.size === "great" ? 1.5 : asked.size === "halt" ? 0.75 : 1);
	const least = Math.min(1.2, room - narrow);
	for (let many = wanted; many >= 0; many--)
		for (const one of [1, 0.6]) {
			const all = many * (one + MORE + GAP);
			const left = room - narrow - all;
			if (left < 1.2 - 1e-9 && many) continue;
			if (many && one === 1 && left < Math.min(usual, 1.8)) continue;
			if (many < wanted)
				tell(
					"escalators",
					"there is no room for as many beside the stairs and a way past them",
				);
			const wide = Math.max(least, Math.min(usual, left));
			if (wide < usual - 0.3)
				tell(
					"wide",
					"the stairs are narrower than usual: there has to be a way past them",
				);
			return { stairs: Math.max(0.9, wide), many, one };
		}
	return { stairs: Math.max(0.9, least), many: 0, one: 1 };
}

export type Exits = {
	flights: Flight[];
	lanes: Lane[];
	crossings: Crossing[];
	holes: (Rect & { on: number })[];
	/** What of each platform its roof leaves out; `by`: or where alone its columns may stand there, across. */
	cleared: { on: number; x: P; by?: P; always?: boolean }[];
};
/** Where one goes up under a roof of its own, the platform's ends so far behind the first step. */
const COVERED = 1.9;
/** Before them so much is kept free of columns. */
const FREE = 2.6;
/** Footbridges of these kinds have no roof. */
export const open: ReadonlySet<string> = new Set(["west 1900", "west 1950"]);

type Ground = {
	on: number;
	front: number;
	back: number;
	rails: Platform["rails"];
	high: number;
	x: P;
};
/** A crossing while it is worked out who gets to it, and from where. */
type Laying = {
	k: number;
	x: number;
	half: number;
	level: number;
	down: boolean;
	/** 1: one goes up or down to the right to it. */
	s: 1 | -1;
	roofed: boolean;
	left: P[];
	right: P[];
	spans: P[];
	piers: [number, number][];
};

/** Which ways one leaves by and where the crossings are, once what does not go together is put right. */
function placesOf(
	asked: StationAsked,
	tell: Tell,
): {
	ways: readonly ("up" | "down")[];
	crossing: StationAsked["crossing"];
	places: readonly number[];
} {
	const { long, stairs: some } = asked;
	let { exit, crossing } = asked;
	if (asked.laid === "terminus" && exit !== "level") {
		tell("exit", "where the rails end one leaves on the level", "level");
		exit = "level";
	}
	if (exit === "level") {
		if (
			crossing === "bridge" ||
			crossing === "over" ||
			crossing === "passage"
		) {
			tell("crossing", "one leaves this station on the level", "none");
			crossing = "none";
		}
		return { ways: [], crossing, places: [] };
	}
	if (exit === "down" && crossing !== "passage") {
		tell("crossing", "what one goes down to is a passage", "passage");
		crossing = "passage";
	}
	if (exit === "up" && crossing !== "bridge" && crossing !== "over") {
		tell("crossing", "what one goes up to is a bridge", "bridge");
		crossing = "bridge";
	}
	const ways: ("up" | "down")[] = exit === "both" ? ["up", "down"] : [exit];
	/** Where the crossings are: off the middle, where people wait. */
	const count = Math.max(ways.length, long < 60 ? 1 : some);
	if (count < some)
		tell("stairs", "the platform is too short for as many", count);
	const places = Array.from({ length: count }, (_, k) => {
		if (count === 1) return 0.25 * long;
		return -0.27 * long + (0.54 * long * k) / (count - 1);
	});
	return { ways, crossing, places };
}
/** All that a crossing leads to: the platforms, and the ground beyond the rails where there is no other way there. */
function groundsOf(
	asked: StationAsked,
	platforms: readonly Platform[],
	zs: readonly number[],
	over: boolean,
): Ground[] {
	const { long } = asked;
	const grounds: Ground[] = platforms.map((it, on) => ({ ...it, on }));
	// (Of a single platform one gets to the other side of the rails.)
	if (asked.laid === "side") {
		const far = Math.max(...zs) + 2.4;
		grounds.push({
			on: -1,
			front: far + 4,
			back: far,
			rails: { front: false, back: false },
			high: GROUND,
			x: [-long / 2, long / 2],
		});
	}
	// To the street behind the last platform one gets over whatever rails lie behind that, or down from the hall.
	const last = platforms.at(-1)!;
	if (last.rails.back || over) {
		const near = last.rails.back ? Math.min(...zs) - 2.4 : last.back - 1.9;
		grounds.push({
			on: -1,
			front: near,
			back: near - 4,
			rails: { front: false, back: false },
			high: GROUND,
			x: [-long / 2, long / 2],
		});
	}
	return grounds;
}
/** The lifts between one of those and a crossing. */
function lifted(
	out: Exits,
	{ on, front, back, rails, high, x: ends }: Ground,
	{ x, half, level, down, s, left, right, spans }: Laying,
	asked: StationAsked,
	{ room, both }: { room: number; both: boolean },
	seed: number,
	tell: Tell,
) {
	const { land, lifts } = asked;
	const rise = Math.abs(level - high);
	// The lifts stand on the crossing's other side, their upper or lower door to it.
	for (let n = 0; n < Math.min(lifts, 1 + +(room > 5.2)); n++) {
		const values = {
			rise,
			wide: 1.4,
			deep: 1.4,
			through: 1,
			glazed: +(asked.seen === "now" || land === "japan"),
		};
		const made = lift(values, 0);
		if (room < made.wide - 0.1) {
			tell("lifts", "there is no room for one and a way past it");
			break;
		}
		const at = both
			? (front + back) / 2 +
				(lifts > 1 && room > 5.2 ? (n ? -1 : 1) * (made.wide / 2 + 0.1) : 0)
			: rails.front || on < 0
				? back + 0.2 + made.wide / 2 + n * (made.wide + 0.2)
				: front - 0.2 - made.wide / 2 - n * (made.wide + 0.2);
		// (Its lower door is the one before its foot: of a lift that goes down that is the passage's.)
		const near = x + s * (half + RIM + 0.03);
		// (One steps out of it on its far side.)
		const beyond = near + s * (made.long + 1.2);
		if (on >= 0 && (beyond < ends[0] || beyond > ends[1])) {
			tell("lifts", "the platform is too short for one", 0);
			break;
		}
		out.flights.push({
			on,
			kind: "lift",
			asked: values,
			x: down ? near : near + s * made.long,
			y: down ? level : high,
			z: at,
			turn: (down ? -s : s) * (Math.PI / 2),
			seed: (seed + out.flights.length * 13) % 1000,
		});
		(s > 0 ? right : left).push([at - 0.6, at + 0.6]);
		spans.push([at - 0.8, at + 0.8]);
		const [a, b] = [near - s * 0.2, near + s * (made.long + 0.3)];
		if (on >= 0) out.cleared.push({ on, x: [Math.min(a, b), Math.max(a, b)] });
		if (down)
			out.holes.push({
				on,
				x: [
					Math.min(near, near + s * made.long),
					Math.max(near, near + s * made.long),
				],
				z: [at - made.wide / 2, at + made.wide / 2],
			});
	}
	if (lifts > 1 && !(room > 5.2))
		tell("lifts", "there is room for one alone", 1);
}
/** What goes from one of those to a crossing: stairs, escalators beside them, and lifts. */
function joined(
	out: Exits,
	it: Ground,
	laying: Laying,
	asked: StationAsked,
	seed: number,
	tell: Tell,
) {
	const { k, x, half, level, down, s, roofed, left, right, spans, piers } =
		laying;
	const { land, built, lifts } = asked;
	const steps = stepsOf(land, built);
	const { on, front, back, rails, high } = it;
	const wideAll = front - back;
	const both = rails.front && rails.back;
	const past = both ? 2 * WAY : on < 0 ? 0.6 : WAY + ASIDE;
	const margin = 0.16;
	if (wideAll - past - margin < 0.9) {
		tell("exit", "a platform is too narrow for stairs and a way past them");
		if (on >= 0) return;
	}
	const { stairs, many, one } = abreast(asked, wideAll - past, margin, tell);
	const all = stairs + margin + many * (one + MORE + GAP);
	const middle = both
		? (front + back) / 2
		: rails.front || on < 0
			? back + ASIDE + all / 2
			: front - ASIDE - all / 2;
	const rise = Math.abs(level - high);
	const own = understood(stairsValues, {
		...steps,
		wide: stairs,
		rise,
		guard:
			roofed || down
				? "wall"
				: land === "west" && built === "1900"
					? "iron"
					: "panel",
	});
	const treads = treadsOf(own);
	const run = treads.at(-1)!.far;
	const goes = profileOf(Math.max(rise, escalatorValues.rise.least));
	const all_ = many ? Math.max(run + PLATE, goes.long + 2 * PLATE) : run;
	// Where one steps into the crossing, and the other end of it.
	const end = x - s * (half + RIM);
	const foot = end - s * all_;
	if (
		Math.min(end, foot) < it.x[0] + 1.5 ||
		Math.max(end, foot) > it.x[1] - 1.5
	) {
		tell("long", "the platform is too short for a flight that goes there");
		if (on >= 0) return;
	}
	const reach = [foot - s * FREE, x + s * (half + 0.6 + (lifts ? 2.6 : 0))];
	if (
		out.cleared.some(
			(it) =>
				it.on === on &&
				it.x[0] < Math.max(...reach) &&
				it.x[1] > Math.min(...reach),
		)
	) {
		tell("stairs", "the platform is too short for as many");
		return;
	}
	/** Its lower end, and which way along the platform it goes up from there. */
	const [low, up] = down ? [end, -s] : [foot, s];
	const turn = -up * (Math.PI / 2);
	// (Up there all of them end before the floor that leads to the crossing.)
	const flat = many && !down ? all_ - PLATE : all_;
	const begins = {
		stairs: flat - run,
		escalator: all_ - PLATE - goes.long,
	};
	let z = middle - all / 2;
	const parts: number[] = [];
	const put = (
		kind: "stairs" | "escalator",
		values: Flight["asked"],
		wide: number,
	) => {
		const at = z + wide / 2;
		z += wide + GAP;
		parts.push(up * (z - GAP / 2 - middle));
		out.flights.push({
			on,
			kind,
			asked: values,
			x: low + up * begins[kind],
			y: down ? level : high,
			z: at,
			turn,
			seed: (seed + out.flights.length * 13) % 1000,
		});
	};
	put("stairs", { ...own }, stairs + margin);
	for (let e = 0; e < many; e++) {
		const wanted =
			asked.escalators === "both" ? (e ? "down" : "up") : asked.escalators;
		put("escalator", { rise, wide: one, runs: wanted }, one + MORE);
	}
	const heights = Array.from({ length: 41 }, (_, k): P => {
		const far = (flat * k) / 40;
		const step =
			treads.findLast((it) => it.far + begins.stairs <= far + 1e-6)?.high ?? 0;
		return [far, Math.max(step, many ? goes.at(far - begins.escalator) : 0)];
	});
	const slope = Math.min(
		...heights.flatMap(([far, y]) =>
			far < flat - 0.6 ? [(rise - y) / (flat - far)] : [],
		),
	);
	const first = Math.max(0, flat - rise / slope);
	const line: P[] = [
		...(first > 0.05 ? [[0, 0] as const] : []),
		[first, 0],
		[flat, rise],
		...(flat < all_ ? [[all_, rise] as const] : []),
	];
	const drop = Math.max(
		...heights.map(([far, y]) => Math.max(0, (far - first) * slope) - y),
	);
	out.lanes.push({
		on,
		of: k,
		x: low,
		y: down ? level : high,
		z: middle,
		turn,
		down,
		wide: all,
		long: all_,
		rise,
		line,
		skirt: drop + 0.25,
		parts: parts.slice(0, -1),
		level: flat,
	});
	const lane: P = [middle - all / 2, middle + all / 2];
	(s > 0 ? left : right).push([lane[0] + 0.08, lane[1] - 0.08]);
	spans.push(lane);
	piers.push([on < 0 ? back + 0.47 : middle, high]);
	if (on < 0 && down)
		out.holes.push({
			on,
			x: [Math.min(end, foot), Math.max(end, foot)],
			z: lane,
		});
	if (on >= 0) {
		const by = (a: number, b: number): P => [Math.min(a, b), Math.max(a, b)];
		if (down) {
			out.cleared.push({
				on,
				x: by(end + s * 0.4, foot - s * FREE),
				by: [lane[0] - 0.2, lane[1] + 0.2],
				always: true,
			});
			out.holes.push({ on, x: by(end, foot), z: lane });
		} else
			out.cleared.push(
				// (Before the first steps no column stands in the way.)
				{
					on,
					x: by(foot - s * FREE, foot + s * COVERED),
					by: [lane[0] - 0.2, lane[1] + 0.2],
				},
				{ on, x: by(foot + s * COVERED, x + s * (half + 0.45)) },
			);
	}
	lifted(out, it, laying, asked, { room: wideAll - past, both }, seed, tell);
}

export function exitsOf(
	asked: StationAsked,
	platforms: readonly Platform[],
	tracks: readonly { z: number }[],
	seed: number,
	tell: Tell,
): Exits {
	const out: Exits = {
		flights: [],
		lanes: [],
		crossings: [],
		holes: [],
		cleared: [],
	};
	const { land, built } = asked;
	const { ways, crossing, places } = placesOf(asked, tell);
	const roofed = !open.has(`${land} ${built}`);
	const zs = tracks.map(({ z }) => z);
	for (const [k, x] of places.entries()) {
		const down = ways[k % ways.length] === "down";
		const over = !down && crossing === "over";
		const half = over
			? asked.size === "great"
				? 7
				: 5
			: down
				? 1.8
				: land === "west" || built !== "1900"
					? 1.35
					: 1.05;
		const level = down ? DEEP : LEVELS[built];
		const [left, right]: [P[], P[]] = [[], []];
		const spans: P[] = [];
		const before = [out.flights, out.holes, out.cleared].map(
			({ length }) => length,
		) as [number, number, number];
		const piers: [number, number][] = [];
		// (Seen from the front, they go up or down to the right, to the left, or both to where they meet.)
		const toRight =
			asked.stairWay === "right" ||
			(asked.stairWay === "back-to-back" && k % 2 === 0);
		const s = toRight ? 1 : -1;
		const laying: Laying = {
			k,
			x,
			half,
			level,
			down,
			s,
			roofed,
			left,
			right,
			spans,
			piers,
		};
		const grounds = groundsOf(asked, platforms, zs, over);
		for (const it of grounds) joined(out, it, laying, asked, seed, tell);
		// (Nobody needs a bridge that no platform has a way up to.)
		if (!out.lanes.some((it) => it.on >= 0 && it.of === k)) {
			out.lanes = out.lanes.filter((it) => it.of !== k);
			out.flights = out.flights.slice(0, before[0]);
			out.holes = out.holes.slice(0, before[1]);
			out.cleared = out.cleared.slice(0, before[2]);
			continue;
		}
		const more = over ? 1.2 : 0.35;
		out.crossings.push({
			kind: down ? "passage" : over ? "over" : "bridge",
			x,
			half,
			z: [
				Math.min(...spans.map(([a]) => a)) - more,
				Math.max(...spans.map(([, b]) => b)) + more,
			],
			level,
			piers,
			left,
			right,
		});
	}
	return out;
}
