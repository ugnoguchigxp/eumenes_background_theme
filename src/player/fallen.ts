/** Where whoever falls, staggers, lies there or gets up has their head, and how a thing goes over with them. */
import { MathUtils, Matrix4 } from "three";
import { headOf, type PersonNow, type Spot } from "../play";
import { ahead, FLAT, LAYS } from "../play/falling";
import type { PropDrawn } from "./drawn";

/** Seconds after which whoever falls flat begins to tip over, and lies there. */
const TIPS = 0.22;
export const LANDS = 1.15;

/** How far somebody has fallen over, or what they sit on with them, so many seconds after they began to: ever faster, as a tree does. */
export const overAt = (since: number) =>
	MathUtils.clamp((since - TIPS) / (LANDS - TIPS), 0, 1) ** 2.4;
/** Radians by which somebody has fallen over backwards. */
export const tipped = ({ startle }: Pick<PersonNow, "startle">): number =>
	startle?.how === "flat" ? (Math.PI / 2) * overAt(startle.since) : 0;
/** What takes a thing that goes over about its hind feet from how it stood to how it is then. */
export function toppledBy(
	{ topples, lies: middle }: Pick<PropDrawn, "topples" | "lies">,
	over: number,
) {
	if (!topples) throw new RangeError("it does not go over");
	const { feet, lies } = topples;
	return new Matrix4()
		.makeTranslation(0, -middle, feet)
		.multiply(new Matrix4().makeRotationX(lies * overAt(over * FLAT)))
		.multiply(new Matrix4().makeTranslation(0, middle, -feet));
}

/** By when the head is how far before where they are, and how high: both of the height of their eyes as they stand. */
type Trail = readonly (readonly [when: number, far: number, high: number])[];
/** How much lower the head is of whoever is down on one knee, and how far behind where they stood: of the height of their eyes. */
const KNEELS = { down: 0.31, back: 0.05 };
/** As the head goes with the bones: ../../scripts/play/acting/tumbling.ts. In seconds, but for the ways up, which take 1. */
const SLIPS: Trail = [
	[0, 0, 1],
	[0.2, -0.04, 0.87],
	[0.4, -0.13, 0.71],
	[0.7, -0.29, 0.48],
];
/** How much lower the head is of whoever totters, of the height of their eyes: how far it goes from side to side is theirs alone. */
const LOWER = 0.07;
/** Two steps back, and as they hold out there; and from there to where they stood, in all of that. */
const STAGGERS: Trail = [
	[0, 0, 1],
	[0.1, -0.03, 1],
	[0.2, -0.17, 0.95],
	[0.3, -0.25, 0.93],
	[0.5, -0.35, 0.93],
	[0.6, -0.36, 0.97],
	[0.7, -0.29, 0.97],
	[0.8, -0.24, 0.92],
	[1, -0.23, 0.85],
	[1.2, -0.22, 0.88],
];
const GATHERS: Trail = [
	[0, -0.22, 0.88],
	[0.3, -0.16, 0.91],
	[0.5, -0.1, 0.94],
	[0.7, -0.04, 0.97],
	[0.85, 0, 1],
	[1, 0, 1],
];
const PITCHES: Trail = [
	[0, 0, 1],
	[0.2, 0.14, 0.83],
	[0.4, 0.33, 0.67],
	[0.6, 0.57, 0.5],
	[0.8, 0.73, 0.3],
	[1, 0.83, 0.11],
	[1.1, 0.84, 0.08],
];
const SITS_UP: Trail = [
	[0, -0.57, 0.08],
	[0.08, -0.54, 0.26],
	[0.17, -0.44, 0.44],
	[0.25, -0.34, 0.5],
	[0.42, -0.3, 0.47],
];
/** From sitting on the ground, in the rest of that. */
const GETS_UP: Trail = [
	[0, -0.29, 0.48],
	[0.14, -0.12, 0.47],
	[0.28, 0.04, 0.41],
	[0.43, 0.08, 0.49],
	[0.57, 0.09, 0.68],
	[0.71, 0.06, 0.87],
	[0.86, 0.03, 0.95],
	[1, 0, 1],
];
const PRONE_UP: Trail = [
	[0, 0.22, 0.08],
	[0.17, 0.22, 0.3],
	[0.42, 0.23, 0.34],
	[0.67, 0.23, 0.46],
	[0.83, 0.21, 0.64],
	[0.92, 0.13, 0.84],
	[1, 0, 1],
];
/** Off a chair that lies there: from where they lay on it until they are on their knees behind it, and from there. */
const [ROLLS, OVER_UP]: [number, Trail] = [
	0.17,
	[
		[0, 0.31, 0.17],
		[0.33, 0.3, 0.32],
		[0.67, 0.24, 0.4],
		[0.83, 0.23, 0.54],
		[0.92, 0.17, 0.76],
		[1, 0, 1],
	],
];
function along(trail: Trail, when: number): [far: number, high: number] {
	const next = trail.findIndex(([it]) => it > when);
	if (next < 1) {
		const [, far, high] = trail.at(next)!;
		return [far, high];
	}
	const [a, b] = [trail[next - 1]!, trail[next]!];
	const part = (when - a[0]) / (b[0] - a[0]);
	return [MathUtils.lerp(a[1], b[1], part), MathUtils.lerp(a[2], b[2], part)];
}

type Head = { at: Spot; eyes: number };
const between = (a: Head, b: Head, part: number): Head => ({
	at: [
		MathUtils.lerp(a.at[0], b.at[0], part),
		MathUtils.lerp(a.at[1], b.at[1], part),
	],
	eyes: MathUtils.lerp(a.eyes, b.eyes, part),
});
/** Over a chair that they go over with, so far. */
function over(
	{ at, yaw, sits }: Pick<PersonNow, "at" | "yaw" | "sits">,
	eyes: number,
	part: number,
): Head {
	const angle = (part * Math.PI) / 2;
	const up = sits!.high + 0.49 * eyes;
	const far = -sits!.back - 0.2 + 0.2 * Math.cos(angle) - up * Math.sin(angle);
	return {
		at: ahead(at, yaw, far),
		eyes: Math.max(0.18 * eyes, up * Math.cos(angle)),
	};
}

/**
 * Over which place of the stage the head is of somebody who falls, lies there or gets up, and how high their eyes are
 * over the ground there: `eyes` as they stand. The same of whoever totters or staggers back. Undefined if nothing of that
 * is so, or as they fall flat from where they stood, or their legs give way there.
 */
export function headDown(who: PersonNow, eyes: number): Head | undefined {
	const { startle, rises, sits, gesture } = who;
	const by = (trail: Trail, when: number): Head => {
		const [far, high] = along(trail, when);
		return { at: ahead(who.at, who.yaw, far * eyes), eyes: high * eyes };
	};
	if (rises) {
		const { how, since, long, was } = rises;
		const part = since / long;
		if (was.sits)
			return part < ROLLS
				? between(over(was, eyes, 1), by(OVER_UP, 0), part / ROLLS)
				: by(OVER_UP, part);
		if (how === "prone") return by(PRONE_UP, part);
		const sat = SITS_UP.at(-1)![0];
		return part < sat
			? by(SITS_UP, part)
			: by(GETS_UP, (part - sat) / (1 - sat));
	}
	if (gesture?.how === "kneel") {
		const { smoothstep } = MathUtils;
		const { since, long } = gesture;
		const much =
			smoothstep(since, 0.3, 1.2) - smoothstep(since, long - 1.25, long - 0.3);
		return {
			at: ahead(who.at, who.yaw, -KNEELS.back * much * eyes),
			eyes: (1 - KNEELS.down * much) * eyes,
		};
	}
	if (!startle) return undefined;
	const { how, since, long, was } = startle;
	if (how === "asleep") {
		// (The way that they will get up, backwards.)
		const left = long - since;
		const lies = SITS_UP.at(-1)![0];
		if (left > LAYS) return by(GETS_UP, (left - LAYS) / (long - LAYS));
		return by(SITS_UP, (Math.max(0, left) / LAYS) * lies);
	}
	if (how === "prone") return by(PITCHES, since);
	if (how === "flat") return sits && over(who, eyes, overAt(since));
	if (how === "totter") {
		const { smoothstep } = MathUtils;
		const much =
			smoothstep(since, 0, 0.3) - smoothstep(since, long - 0.9, long);
		return { at: who.at, eyes: (1 - LOWER * much) * eyes };
	}
	if (how === "stagger") {
		const back = since - startle.rises;
		return back > 0
			? by(GATHERS, back / (long - startle.rises))
			: by(STAGGERS, since);
	}
	if (!("rises" in startle) || (how === "down" && !was)) return undefined;
	const up = since - startle.rises;
	if (up > 0) return by(GETS_UP, up / (long - startle.rises));
	const down = SLIPS.at(-1)![0];
	return was
		? between(
				headOf(was, eyes),
				by(SLIPS, down),
				MathUtils.smoothstep(since, 0, down),
			)
		: by(SLIPS, since);
}
