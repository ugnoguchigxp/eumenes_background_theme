/** Walks of one beat that would bring two too near to each other: they go round each other, or whoever is asked later waits. */
import type { Spot, StagePlan } from "./registered";
import type { Event } from "./script";
import { goalOf, type Standing } from "./standing";
import type { Span, Timetable } from "./timetable";
import { between, facing, gap, routeOf, stepAt, type Step } from "./ways";

type Way = { marks: readonly string[] };
const legsOf = ({ marks }: Way) =>
	marks.slice(1).map((mark, i) => [marks[i]!, mark] as const);
/** Whether two go towards each other on one way. */
export const meets = (one: Way, other: Way) =>
	legsOf(one).some(([a, b]) =>
		legsOf(other).some(([c, d]) => a === d && b === c),
	);

/** Metres that are to be between two who walk, from the middle of the one to that of the other; and else, if there is no way to it. */
const NEAR = [0.55, 0.5, 0.35];
/** Metres that both keep to their left of the middle of the way as they go by, and in which they get there. */
const ASIDE = 0.29;
const GETS = 0.8;
/** On a way so short they go further to the side, for its corners are cut. */
const SHORT = { long: 2.6, aside: 0.34 };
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

type Lines = {
	line: readonly Spot[];
	/** The same kept to the left where another would come towards them. */
	aside?: readonly Spot[];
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
	return new Map(
		walks.map((walk) => {
			const { event, line } = walk;
			const others = stage.narrow ? [] : walks.filter((it) => it !== walk);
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

/** Seconds between two moments at which it is looked at, by which somebody waits longer, and that they wait at the most. */
const TICK = 0.1;
const WAITS = 0.25;
const MOST = 12;
/** The least that is ever between two, each of whom waits so long. */
function nearest(
	[one, a]: readonly [readonly Step[], number],
	[other, b]: readonly [readonly Step[], number],
) {
	const from = Math.min(one[0]!.when + a, other[0]!.when + b);
	const to = Math.max(one.at(-1)!.when + a, other.at(-1)!.when + b);
	let least = Infinity;
	for (let t = from; t <= to; t += TICK)
		least = Math.min(
			least,
			gap(stepAt(one, t - a).at, stepAt(other, t - b).at),
		);
	return least;
}
/**
 * How many seconds each waits before they go, in the order in which they are asked to, for all to be as far from each other
 * as they can: as few as can be, and rather whoever is asked later. Nobody does, if it is of no use.
 */
export function waits(walks: readonly (readonly Step[])[]) {
	const none = walks.map(() => 0);
	const order = [...walks.keys()];
	for (const near of NEAR)
		for (const those of [order, order.toReversed()]) {
			const by = [...none];
			const free = those.every((i, n) => {
				for (let wait = 0; wait <= MOST; wait += WAITS) {
					by[i] = wait;
					const past = (k: number) =>
						nearest([walks[i]!, wait], [walks[k]!, by[k]!]) >= near;
					if (those.slice(0, n).every(past)) return true;
				}
				return false;
			});
			if (free) return { near, by };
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
		return move?.act === "walk"
			? [{ i, k, moves, steps: move.steps, aside: asides.get(event) }]
			: [];
	});
	if (walks.length < 2) return;
	const ways = [
		walks.map(({ steps }) => steps),
		walks.map(({ steps, aside }) => aside ?? steps),
	];
	const [straight, aside] = ways.map((it) => waits(it)) as [
		ReturnType<typeof waits>,
		ReturnType<typeof waits>,
	];
	const goes =
		aside.near > straight.near ||
		(aside.near === straight.near &&
			Math.max(...aside.by) < Math.max(...straight.by));
	const { by } = goes ? aside : straight;
	for (const [n, { i, k, moves }] of walks.entries()) {
		const steps = ways[goes ? 1 : 0]![n]!.map((it) => ({
			...it,
			when: it.when + by[n]!,
		}));
		const [from, to] = [steps[0]!.when, steps.at(-1)!.when];
		moves[k] = { act: "walk", steps, from, to };
		spans[i]!.to = to;
	}
}
