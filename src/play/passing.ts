/** Walks of one beat that would bring two too near to each other: they go round each other, or whoever is asked later waits. */
import { lastYaw } from "./beginning";
import type { Body, Spot, StagePlan } from "./registered";
import type { Event } from "./script";
import { goalOf, type Standing } from "./standing";
import type { Span, Timetable } from "./timetable";
import {
	between,
	facing,
	gap,
	nearest as nearestYaw,
	paced,
	routeOf,
	stepAt,
	type Step,
	walked,
} from "./ways";

type Way = { marks: readonly string[] };
const legsOf = ({ marks }: Way) =>
	marks.slice(1).map((mark, i) => [marks[i]!, mark] as const);
/** Whether two go towards each other on one way. */
export const meets = (one: Way, other: Way) =>
	legsOf(one).some(([a, b]) =>
		legsOf(other).some(([c, d]) => a === d && b === c),
	);

/** All who change places in a round with somebody, each going to where the next one leaves: nobody, if it is none. The last written is first. */
export function roundOf<T extends Way>(first: T, walks: readonly T[]): T[] {
	const round: T[] = [];
	for (let it: T | undefined = first; it && !round.includes(it);) {
		round.push(it);
		const to = it.marks.at(-1);
		it = walks.find(({ marks }) => marks.length > 1 && marks[0] === to);
		if (it === first)
			return round.toSorted((a, b) => walks.indexOf(b) - walks.indexOf(a));
	}
	return [];
}

/** Metres that are to be between two who walk, from the middle of the one to that of the other; and else, if there is no way to it. */
const NEAR = [0.55, 0.5, 0.35];
/** Metres that both keep to their left of the middle of the way as they go by, and in which they get there. */
const ASIDE = 0.29;
const GETS = 0.8;
/** On a way so short they go further to the side, for its corners are cut. */
const SHORT = { long: 2.6, aside: 0.35 };
/** Metres from one place of such a way to the next, and before and behind each by which it is known which way it leads there. */
const APART = 0.3;
/** Places all along a way, each with the way that it leads there. */
function along(line: readonly Spot[]) {
	const far = line.slice(1).map((at, i) => gap(line[i]!, at));
	const long = far.reduce((sum, it) => sum + it, 0);
	const place = (gone: number): Spot => {
		let i = 0;
		let left = Math.min(long, Math.max(0, gone));
		while (i < far.length - 1 && left > far[i]!) left -= far[i++]!;
		return between(line[i]!, line[i + 1]!, far[i] ? left / far[i]! : 0);
	};
	const many = Math.max(4, Math.round(long / APART));
	const places = Array.from({ length: many + 1 }, (_, i) => {
		const gone = (i / many) * long;
		const yaw = facing(place(gone - APART), place(gone + APART), 0);
		return { at: place(gone), yaw, gone };
	});
	return { long, places };
}
/** Whether two would walk into each other, face to face. */
function against(one: readonly Spot[], other: readonly Spot[]) {
	const theirs = along(other).places;
	return along(one).places.some(({ at, yaw }) =>
		theirs.some(
			(it) => gap(at, it.at) < NEAR[1]! && Math.cos(yaw - it.yaw) < -0.7,
		),
	);
}
/** A way with all of it further to the left, but for its ends. */
function kept(line: readonly Spot[]): Spot[] {
	const { long, places } = along(line);
	const gets = Math.min(GETS, long / 3);
	const aside = long < SHORT.long ? SHORT.aside : ASIDE;
	return places.map(({ at: [x, z], yaw, gone }) => {
		const much = aside * Math.min(1, gone / gets, (long - gone) / gets);
		return [x + much * Math.cos(yaw), z - much * Math.sin(yaw)];
	});
}

/** Metres that each of two who walk side by side is from the middle between them. */
const ABREAST = 0.31;
/** Of a way from its end so many are gone, at the least, in which they come together; and so many for each metre that their mark is off: so nobody goes back for it. */
const JOINS = 1.2;
const EVENS = 3;
/** The way of one of them: along that of both, so far to its left, from where they stand to where they go. It has a place for each of the way of the other, where they are at once. */
function abreast(
	line: readonly Spot[],
	left: number,
	[from, to]: readonly [Spot, Spot],
): Spot[] {
	const { long, places } = along(line);
	const own = places.map(({ at: [x, z], yaw }): Spot => [
		x + left * Math.cos(yaw),
		z - left * Math.sin(yaw),
	]);
	/** How far their mark is off that way, less and less from there on. */
	const ends = [
		[from, own[0]!],
		[to, own.at(-1)!],
	].map(([mark, at]) => {
		const [x, z] = [mark![0] - at![0], mark![1] - at![1]];
		const joins = Math.max(JOINS, EVENS * Math.hypot(x, z));
		return { x, z, joins: Math.min(long / 2, joins) };
	});
	return own.map((at, i) => {
		const { gone } = places[i]!;
		const much = ends.map(({ joins }, k) =>
			Math.max(0, 1 - (k ? long - gone : gone) / joins),
		);
		return [0, 1].map((axis) =>
			ends.reduce(
				(sum, { x, z }, k) => sum + much[k]! * [x, z][axis]!,
				at[axis]!,
			),
		) as unknown as Spot;
	});
}
/** Seconds over which it is evened out how fast somebody goes who keeps to another's side, and from one moment of that to the next. */
const EVEN = 0.5;
const MOMENT = 0.1;
/** Metres before the end from which on they turn to where they look there. */
const STOPS = 0.15;
/**
 * How somebody goes beside another, who goes so: at each moment they are on their `own` line where the other is on theirs,
 * and there at the same time. `lead`: the line of the other, with as many places.
 */
function accompanied(
	{ steps, from, to }: Span & { steps: readonly Step[] },
	lead: readonly Spot[],
	own: readonly Spot[],
	begins: number,
	yaw: number,
	towards: number,
	turning: number,
): Step[] {
	const lengths = (line: readonly Spot[]) => {
		let sum = 0;
		return line.map((at, i) => (sum += i ? gap(line[i - 1]!, at) : 0));
	};
	const [theirs, its] = [lengths(lead), lengths(own)];
	const [far, long] = [steps.at(-1)!.gone, its.at(-1)!];
	/** What one list says where the other one says so much. */
	const read = (
		much: number,
		of: readonly number[],
		says: readonly number[],
	) => {
		const after = of.findIndex((it) => it >= much);
		const next = after < 0 ? of.length - 1 : Math.max(1, after);
		const [a, b] = [of[next - 1]!, of[next]!];
		const t = b > a ? Math.min(1, Math.max(0, (much - a) / (b - a))) : 1;
		return says[next - 1]! + t * (says[next]! - says[next - 1]!);
	};
	/** Metres that they have gone, some part of the time, 0 to 1. */
	const at = (part: number) => {
		const { gone } = stepAt(steps, from + part * (to - from));
		return read((gone / far) * theirs.at(-1)!, theirs, its);
	};
	const many = Math.max(4, Math.ceil((to - begins) / MOMENT));
	const wide = Math.round(EVEN / MOMENT);
	const all = Array.from({ length: many + 1 }, (_, i) => at(i / many));
	const gone = all.map((_, i) => {
		const reach = Math.min(wide, i, many - i);
		const near = all.slice(i - reach, i + reach + 1);
		return near.reduce((sum, it) => sum + it, 0) / near.length;
	});
	gone[many] = long;
	// (The mean of what is the same is a little less now and then: but nobody goes back.)
	for (let i = 1; i <= many; i++) gone[i] = Math.max(gone[i - 1]!, gone[i]!);
	const each = (to - begins) / many;
	const paces = gone.map((_, i) =>
		i && i < many ? (gone[i + 1]! - gone[i - 1]!) / (2 * each) : 0,
	);
	const out: Step[] = [{ when: begins, at: own[0]!, yaw, gone: 0, pace: 0 }];
	const put = (it: Omit<Step, "when">, least: number) => {
		const last = out.at(-1)!;
		const on = it.gone - last.gone;
		const pace = last.pace + it.pace;
		const time = on > 1e-9 && pace > 1e-9 ? (2 * on) / pace : least;
		if (time > 0) out.push({ ...it, when: last.when + time });
	};
	for (let i = 1; i <= many; i++) {
		const [last, now] = [out.at(-1)!, gone[i]!];
		const [x, z] = [0, 1].map((axis) =>
			read(
				now,
				its,
				own.map((it) => it[axis]!),
			),
		) as [number, number];
		// (They turn to where they go no faster than they can, and as they stop to where they look there.)
		const stops = long - now < STOPS;
		const goes = stops ? towards : facing(last.at, [x, z], last.yaw);
		const way = nearestYaw(goes, last.yaw);
		const most = turning * each;
		const turn = Math.min(most, Math.max(-most, way - last.yaw));
		put({ at: [x, z], yaw: last.yaw + turn, gone: now, pace: paces[i]! }, each);
	}
	const last = out.at(-1)!;
	const end = nearestYaw(towards, last.yaw);
	put({ ...last, yaw: end, pace: 0 }, Math.abs(end - last.yaw) / turning);
	const late = (out.at(-1)!.when - begins) / (to - begins);
	return out.map((it) => ({
		...it,
		when: begins + (it.when - begins) / late,
		pace: it.pace * late,
	}));
}

type Lines = {
	line: readonly Spot[];
	/** The same kept to the left where another would come towards them. */
	aside?: readonly Spot[];
	/** Who walks at their side; and the way of that one, if it is they who lead. */
	mate?: Extract<Event, { do: "walk" }>;
	lead?: readonly Spot[];
};
/** Which way each of those goes who are to walk in a beat, by the event. */
export function linesOf(
	events: readonly Event[],
	stage: StagePlan,
	before: Standing,
): Map<Event, Lines> {
	const walks = events.flatMap((event) => {
		if (event.do !== "walk") return [];
		const from = before.at.get(event.who)!;
		return [{ event, ...routeOf(stage, from, goalOf(event, stage, before))! }];
	});
	/** Of two who walk side by side, the way of each. */
	const pairs = new Map<Event, Lines>();
	for (const { event, line } of walks) {
		const first =
			event.beside !== undefined &&
			walks.find((it) => it.event.who === event.beside);
		if (!first || line.length < 2 || first.line.length < 2) continue;
		if (pairs.has(first.event)) continue;
		const { places } = along(first.line);
		const [{ at, yaw }] = places as [(typeof places)[number]];
		const [x, z] = [line[0]![0] - at[0], line[0]![1] - at[1]];
		const g = x * Math.cos(yaw) - z * Math.sin(yaw) < 0 ? -1 : 1;
		const [own, leads] = (
			[
				[line, g],
				[first.line, -g],
			] as const
		).map(([its, left]) =>
			abreast(first.line, left * ABREAST, [its[0]!, its.at(-1)!]),
		) as [Spot[], Spot[]];
		pairs.set(first.event, { line: leads, mate: event });
		pairs.set(event, { line: own, mate: first.event, lead: leads });
	}
	return new Map(
		walks.map((walk) => {
			const { event, line } = walk;
			const own = pairs.get(event);
			if (own) return [event, own] as const;
			// (Whoever is where they are to go to walks no way at all.)
			const others = walks.filter(
				(it) => !stage.narrow && it !== walk && it.line.length > 1,
			);
			const legs = legsOf(walk).map((leg) => {
				const { line } = routeOf(stage, ...leg)!;
				const met = others.some((it) => against(line, it.line));
				return { met, line: met ? kept(line) : line };
			});
			const aside = legs.flatMap(({ line }, i) => line.slice(i ? 1 : 0));
			return [
				event,
				{ line, ...(legs.some(({ met }) => met) && { aside }) },
			] as const;
		}),
	);
}

/** Has those walk who are to, and says when they are there. `asides`: how those go who may have to go by somebody. */
export function walking(
	table: Timetable,
	stage: StagePlan,
	{
		bodyOf,
		slowed,
		rises,
		asides,
		arrives,
	}: {
		bodyOf(who: string): Body;
		/** How much slower one walks with a thing. */
		slowed(what?: string): number;
		/** Has whoever sits get up, and says when they have. */
		rises(who: string, from: number): number;
		asides: Map<Event, Step[]>;
		/** How somebody is turned as they get there, if not as all are who stand there. */
		arrives?:
			| ((
					event: Extract<Event, { do: "walk" }>,
					line: readonly Spot[],
					now: Standing,
					yaw: number,
			  ) => number)
			| undefined;
	},
) {
	/** When those set out who are kept company, by the event: nobody does before the other has got up. */
	const sets = new Map<Event, number>();
	return (
		event: Extract<Event, { do: "walk" }>,
		from: number,
		before: Standing,
		{ line, aside, mate, lead }: Lines,
	): number => {
		const { who, pace } = event;
		const how = pace === "run" || pace === "crouch" ? pace : undefined;
		const track = table.people.get(who)!;
		const { at, spot } = stage.marks[goalOf(event, stage, before)]!;
		const yaw = lastYaw(track);
		const body = paced(bodyOf(who), pace);
		const begins =
			(lead && sets.get(mate!)) ??
			Math.max(rises(who, from), mate ? rises(mate.who, from) : from);
		sets.set(event, begins);
		const speedOf = ({ who, pace }: typeof event) =>
			paced(bodyOf(who), pace).speed * slowed(before.holds.get(who));
		const towards = arrives
			? arrives(event, line, before, yaw)
			: facing(at, spot, yaw);
		// (Two side by side go as fast as the slower of them.)
		const speed = Math.min(...[event, mate ?? event].map(speedOf));
		const goes = (line: readonly Spot[]) =>
			walked(line, begins, yaw, towards, { ...body, speed });
		const first = lead && table.people.get(mate!.who)!.moves.at(-1);
		const steps =
			first?.act === "walk" && first.to > begins
				? accompanied(first, lead!, line, begins, yaw, towards, body.turning)
				: goes(line);
		if (aside) asides.set(event, goes(aside));
		const to = steps.at(-1)!.when;
		const move = { from: begins, to, act: "walk", steps } as const;
		track.moves.push({ ...move, ...(how && { how }) });
		return to;
	};
}

/** Seconds by which somebody waits longer, and in how many moments of these it is looked at; so many times longer they wait at the most. */
const WAITS = 0.25;
const TICKS = 4;
const MOST = 48;
/** In so many orders it is tried to have them wait. */
const TRIES = 24;
type Trail = readonly Spot[];
/** The least that is ever between two, the one of whom goes so many moments later. */
function nearest(one: Trail, other: Trail, later: number) {
	let least = Infinity;
	const to = Math.max(one.length + later, other.length);
	for (let t = Math.min(0, later); t < to; t++) {
		const at = one[Math.min(one.length - 1, Math.max(0, t - later))]!;
		const there = other[Math.min(other.length - 1, Math.max(0, t))]!;
		least = Math.min(least, gap(at, there));
	}
	return least;
}
/**
 * How many seconds each waits before they go, in the order in which they are asked to, for all to be as far from each other
 * as they can: as few as can be, and rather whoever is asked later. Nobody does, if it is of no use. `together`: those
 * two walk side by side, and wait as long as each other.
 */
export function waits(
	walks: readonly (readonly Step[])[],
	together: (i: number, k: number) => boolean = () => false,
) {
	const none = walks.map(() => 0);
	const from = Math.min(...walks.map(([first]) => first!.when));
	const tick = WAITS / TICKS;
	const trails = walks.map((steps): Trail => {
		const many = Math.ceil((steps.at(-1)!.when - from) / tick) + 1;
		return Array.from(
			{ length: many },
			(_, i) => stepAt(steps, from + i * tick).at,
		);
	});
	const known = new Map<string, number>();
	const apart = (i: number, k: number, later: number): number => {
		if (i > k) return apart(k, i, -later);
		if (together(i, k)) return later ? -Infinity : Infinity;
		const key = `${i} ${k} ${later}`;
		const least =
			known.get(key) ?? nearest(trails[i]!, trails[k]!, later * TICKS);
		known.set(key, least);
		return least;
	};
	for (const near of NEAR) {
		const order = [...walks.keys()];
		const orders = [order, order.toReversed()];
		for (const those of orders) {
			const by = [...none];
			const stuck = those.find((i, n) => {
				for (let wait = 0; wait <= MOST; wait++) {
					by[i] = wait;
					if (
						those.slice(0, n).every((k) => apart(i, k, wait - by[k]!) >= near)
					)
						return false;
				}
				return true;
			});
			if (stuck === undefined)
				return { near, by: by.map((wait) => wait * WAITS) };
			// Whoever finds no moment for it is asked first another time.
			const next = [stuck, ...those.filter((it) => it !== stuck)];
			if (orders.length < TRIES && !orders.some((it) => `${it}` === `${next}`))
				orders.push(next);
		}
	}
	return { near: 0, by: none };
}
/**
 * Has those of a beat wait who have to, or go by each other, whichever is the sooner over. `asides`: how those walk who can
 * keep to the left; `spans` says of each event when it is over.
 */
export function passed(
	events: readonly Event[],
	asides: ReadonlyMap<Event, Step[]>,
	spans: Span[],
	people: Timetable["people"],
) {
	const walks = events.flatMap((event, i) => {
		if (event.do !== "walk") return [];
		const { moves } = people.get(event.who)!;
		const k = moves.findLastIndex(({ act }) => act === "walk");
		const move = moves[k];
		// (Whoever goes along in something neither waits nor gives way.)
		return move?.act === "walk" && move.rides === undefined
			? [
					{
						i,
						k,
						moves,
						move,
						steps: move.steps,
						aside: asides.get(event),
						event,
					},
				]
			: [];
	});
	if (walks.length < 2) return;
	/** Who walks at the side of whom: of several beside one, the first. */
	const mateOf = walks.map(({ event: { beside } }, i) => {
		const mine = walks.findIndex(({ event }) => event.beside === beside) === i;
		return mine ? walks.findIndex(({ event: { who } }) => who === beside) : -1;
	});
	const together = (i: number, k: number) => mateOf[i] === k || mateOf[k] === i;
	const ways = [
		walks.map(({ steps }) => steps),
		walks.map(({ steps, aside }) => aside ?? steps),
	];
	const [straight, aside] = ways.map((it) => waits(it, together)) as [
		ReturnType<typeof waits>,
		ReturnType<typeof waits>,
	];
	const goes =
		aside.near > straight.near ||
		(aside.near === straight.near &&
			Math.max(...aside.by) < Math.max(...straight.by));
	const { by } = goes ? aside : straight;
	for (const [n, { i, k, moves, move }] of walks.entries()) {
		const steps = ways[goes ? 1 : 0]![n]!.map((it) => ({
			...it,
			when: it.when + by[n]!,
		}));
		const [from, to] = [steps[0]!.when, steps.at(-1)!.when];
		moves[k] = { ...move, steps, from, to };
		spans[i]!.to = to;
		// (What they do on the way waits with them.)
		const next = moves[k + 1];
		if (!next || !by[n]) continue;
		moves[k + 1] = { ...next, from: next.from + by[n]!, to: next.to + by[n]! };
		const { who } = events[i] as Extract<Event, { do: "walk" }>;
		const own = events.findIndex((it) => it.do === "gesture" && it.who === who);
		if (own >= 0) spans[own]!.to += by[n]!;
	}
}
