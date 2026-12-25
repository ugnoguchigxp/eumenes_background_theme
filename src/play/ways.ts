/** Which way one goes, and when one is where on it. */
import { mix } from "../algorithms/vector";
import type { Body, Spot, StagePlan } from "./registered";

/** A moment on a way: between two of them one quickens, slows down or turns evenly. */
export type Step = {
	/** Seconds from the scene's beginning. */
	when: number;
	at: Spot;
	yaw: number;
	/** Metres gone since the way began, and metres a second. */
	gone: number;
	pace: number;
};

export const gap = (a: Spot, b: Spot) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** Metres from a place to the nearest of a straight way. */
export function off(it: Spot, from: Spot, to: Spot) {
	const [x, z] = [to[0] - from[0], to[1] - from[1]];
	const along = (it[0] - from[0]) * x + (it[1] - from[1]) * z;
	const part = Math.min(1, Math.max(0, along / (x * x + z * z || 1)));
	return gap(it, [from[0] + part * x, from[1] + part * z]);
}
type Straight = readonly [Spot, Spot];
/** Metres between two straight ways where they are nearest: none, if they cross. */
export function apart(one: Straight, other: Straight): number {
	const side = ([a, b]: Straight, it: Spot) =>
		Math.sign((b[0] - a[0]) * (it[1] - a[1]) - (b[1] - a[1]) * (it[0] - a[0]));
	const parts = (a: Straight, b: Straight) => side(a, b[0]) * side(a, b[1]) < 0;
	if (parts(one, other) && parts(other, one)) return 0;
	return Math.min(
		...one.map((it) => off(it, ...other)),
		...other.map((it) => off(it, ...one)),
	);
}
export const between = (a: Spot, b: Spot, t: number): Spot => [
	mix(a[0], b[0], t),
	mix(a[1], b[1], t),
];
/** The way one looks from `a` to `b`; `other` where they are one place. */
export const facing = (a: Spot, b: Spot, other: number) =>
	gap(a, b) < 1e-9 ? other : Math.atan2(b[0] - a[0], b[1] - a[1]);
/** The same yaw as `yaw`, counted so that it is no more than half a turn from `from`. */
export const nearest = (yaw: number, from: number) =>
	yaw - 2 * Math.PI * Math.round((yaw - from) / (2 * Math.PI));

/** How somebody goes who does not walk upright. */
export type Goes = "run" | "crouch";
/** How many times as fast as usual one goes; and whoever runs is quick to be so fast, and to stand and turn again. */
const walking = { slow: 0.7, usual: 1, fast: 1.25, run: 2.4, crouch: 0.6 };
const [DASHES, WHEELS] = [4, 1.5];
export function paced(body: Body, pace: keyof typeof walking = "usual"): Body {
	const { speed, quickening, turning } = body;
	const goes = { ...body, speed: speed * walking[pace] };
	return pace === "run"
		? { ...goes, quickening: DASHES * quickening, turning: WHEELS * turning }
		: goes;
}

/** The shortest way over the stage from mark to mark: the marks and all else that it passes; undefined if there is none. */
export function routeOf(
	{ marks, ways }: StagePlan,
	from: string,
	to: string,
): { line: Spot[]; marks: string[] } | undefined {
	const legs = ways.flatMap(({ between: [a, b], by = [] }) => {
		const [start, end] = [marks[a], marks[b]];
		if (!start || !end) throw new RangeError(`no such marks: ${a}, ${b}`);
		const line = [start.at, ...by, end.at];
		const far = lengthOf(line);
		return [
			{ a, b, line, far },
			{ a: b, b: a, line: line.toReversed(), far },
		];
	});
	// (Where a way is drawn between the two it goes past all others, even if past them one would be there sooner.)
	const own = legs.find(({ a, b }) => a === from && b === to);
	if (own) return { line: own.line, marks: [from, to] };
	const best = new Map([
		[from, { far: 0, line: [marks[from]!.at], marks: [from] }],
	]);
	const open = new Set([from]);
	while (open.size) {
		const here = [...open].reduce((p, q) =>
			best.get(q)!.far < best.get(p)!.far ? q : p,
		);
		const { far, ...way } = best.get(here)!;
		if (here === to) return way;
		open.delete(here);
		for (const leg of legs) {
			if (leg.a !== here) continue;
			const old = best.get(leg.b);
			if (old && old.far <= far + leg.far) continue;
			best.set(leg.b, {
				far: far + leg.far,
				line: [...way.line, ...leg.line.slice(1)],
				marks: [...way.marks, leg.b],
			});
			open.add(leg.b);
		}
	}
	return undefined;
}
const lengthOf = (line: readonly Spot[]) =>
	line.slice(1).reduce((sum, at, i) => sum + gap(line[i]!, at), 0);

/** Corners are cut this many metres before and after, where the way is long enough. */
const ROUND = 0.6;
/** Metres from one step to the next. */
const APART = 0.1;

type Place = { at: Spot; yaw: number };
/** Places along a line, close to one another, its corners rounded. Yaws go on from `yaw`. */
function placed(line: readonly Spot[], yaw: number): Place[] {
	const own = line.filter((at, i) => !i || gap(line[i - 1]!, at) > 1e-6);
	const out: Place[] = [];
	let last = yaw;
	const put = (at: Spot, towards: number) => {
		last = nearest(towards, last);
		out.push({ at, yaw: last });
	};
	const straight = (a: Spot, b: Spot) => {
		const way = facing(a, b, last);
		// (With a place between: from standstill to standstill nobody would ever get anywhere.)
		const many = Math.max(2, Math.ceil(gap(a, b) / APART));
		for (let i = 0; i <= many; i++) put(between(a, b, i / many), way);
	};
	let from = own[0]!;
	for (let i = 1; i < own.length - 1; i++) {
		const [before, corner, after] = [own[i - 1]!, own[i]!, own[i + 1]!];
		const [into, off] = [gap(before, corner), gap(corner, after)];
		const cut = Math.min(ROUND, into / 2, off / 2);
		const [a, b] = [
			between(corner, before, cut / into),
			between(corner, after, cut / off),
		];
		straight(from, a);
		const many = Math.max(2, Math.ceil((2 * cut) / APART));
		for (let k = 1; k < many; k++) {
			const [p, q] = [
				between(a, corner, k / many),
				between(corner, b, k / many),
			];
			put(between(p, q, k / many), facing(p, q, last));
		}
		from = b;
	}
	if (own.length > 1) straight(from, own.at(-1)!);
	return out;
}

/**
 * Somebody walks along `line` from `when` on: turns to it from `yaw`, quickens, slows down before the end, and turns
 * to `towards`. Nowhere is it faster than their body lets them go or turn. `looks`: they are turned so all the way,
 * wherever they go.
 */
export function walked(
	line: readonly Spot[],
	when: number,
	yaw: number,
	towards: number,
	{
		speed,
		quickening,
		turning,
	}: Pick<Body, "speed" | "quickening" | "turning">,
	looks?: number,
): Step[] {
	const places = placed(line, yaw).map((it) =>
		looks === undefined ? it : { ...it, yaw: looks },
	);
	const paces = pacesOf(places, speed, quickening, turning);
	const steps: Step[] = [{ when, at: line[0]!, yaw, gone: 0, pace: 0 }];
	const put = (at: Spot, yaw: number, pace: number) => {
		const last = steps.at(-1)!;
		const on = gap(last.at, at);
		// Over a way from pace to pace it takes as long as at the pace between them; else one only turns.
		const long =
			on < 1e-9
				? Math.abs(yaw - last.yaw) / turning
				: (2 * on) / (last.pace + pace);
		if (long > 0)
			steps.push({
				when: last.when + long,
				at,
				yaw,
				gone: last.gone + on,
				pace,
			});
	};
	for (const [i, { at, yaw }] of places.entries()) put(at, yaw, paces[i]!);
	put(line.at(-1)!, nearest(towards, steps.at(-1)!.yaw), 0);
	return steps;
}

/** How fast one goes at each place: from a standstill to a standstill, and slower where the way bends. */
function pacesOf(
	places: readonly Place[],
	speed: number,
	quickening: number,
	turning: number,
) {
	const on = places.slice(1).map(({ at, yaw }, i) => ({
		far: gap(places[i]!.at, at),
		bend: Math.abs(yaw - places[i]!.yaw),
	}));
	const paces = places.map((_, i) =>
		i && i < places.length - 1
			? Math.min(
					speed,
					...[on[i - 1]!, on[i]!].map(({ far, bend }) =>
						bend < 1e-9 ? speed : (turning * far) / bend,
					),
				)
			: 0,
	);
	/** The pace after `far` metres of quickening. */
	const quickened = (pace: number, far: number) =>
		Math.sqrt(pace ** 2 + 2 * quickening * far);
	for (let i = 1; i < paces.length; i++)
		paces[i] = Math.min(paces[i]!, quickened(paces[i - 1]!, on[i - 1]!.far));
	for (let i = paces.length - 2; i >= 0; i--)
		paces[i] = Math.min(paces[i]!, quickened(paces[i + 1]!, on[i]!.far));
	return paces;
}

/** A thing is carried along `line` from `when` on, always as fast, and turns slowly from one yaw to the other. */
export function carried(
	line: readonly Spot[],
	when: number,
	speed: number,
	[from, to]: readonly [number, number],
): Step[] {
	const far = lengthOf(line);
	const end = nearest(to, from);
	let gone = 0;
	return line.map((at, i) => {
		if (i) gone += gap(line[i - 1]!, at);
		const yaw = far ? mix(from, end, gone / far) : end;
		return { when: when + gone / speed, at, yaw, gone, pace: speed };
	});
}

/** Where on the way one is at a time; before it at its beginning, and after it at its end. */
export function stepAt(steps: readonly Step[], when: number): Step {
	const next = steps.findIndex((step) => step.when > when);
	if (next === 0) return steps[0]!;
	if (next < 0) return steps.at(-1)!;
	const [a, b] = [steps[next - 1]!, steps[next]!];
	const [since, long] = [when - a.when, b.when - a.when];
	const [pace, far] = [mix(a.pace, b.pace, since / long), b.gone - a.gone];
	const on = far < 1e-9 ? 0 : (since * (a.pace + pace)) / 2;
	const t = far < 1e-9 ? since / long : on / far;
	return {
		when,
		at: between(a.at, b.at, t),
		yaw: mix(a.yaw, b.yaw, t),
		gone: a.gone + on,
		pace,
	};
}
