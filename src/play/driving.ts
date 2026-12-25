/** Driving: how far a wheel is turned, and what a road does to whoever sits at it. By the seconds since they drove off alone. */
import { randomOf } from "../algorithms/random";
import { gently, mix } from "../algorithms/vector";

/** Seconds in which they get going, and in which they come to stand. */
const STARTS = 1.6;
/** Seconds from one bend to the next, before the first, into one or out of it, and in it. */
const EVERY = 7.4;
const FIRST = 2.6;
const INTO = 1.1;
const IN = 1.3;
/** Radians that a wheel is turned in the slightest bend and in the sharpest. */
const BENDS = [0.32, 0.78] as const;
/** So many bends are looked up; then they come round again. */
const ROAD = 32;
const bends = (() => {
	const random = randomOf(20261226);
	let side = 1;
	return Array.from({ length: ROAD }, () => {
		if (random() < 0.7) side = -side;
		return side * mix(...BENDS, random());
	});
})();
const part = (t: number, from: number, to: number) =>
	gently(Math.max(0, Math.min(1, (t - from) / (to - from))));

/** A road as whoever drives has it. */
export type Road = {
	/** Radians that the wheel is turned to the left. */
	wheel: number;
	/** How far the bend has them lean to their left, -1 to 1: away from where it goes, and a little after the wheel. */
	leans: number;
	/** Metres that they go up and down. */
	bumps: number;
	/** How far they are under way, 0 to 1. */
	goes: number;
};
const bendAt = (t: number) => {
	const own = t - FIRST;
	if (own < 0) return 0;
	const k = Math.floor(own / EVERY);
	const since = own - k * EVERY;
	const much =
		part(since, 0, INTO) * (1 - part(since, INTO + IN, 2 * INTO + IN));
	return bends[k % ROAD]! * much;
};
/** How near a wheel has been drawn: a hand gets hold of it first, and lets go of it last. */
export const drawnNear = (how: number) => part(how, 0.24, 0.92);
/** `left`: seconds until they stop, if they do. */
export function roadAt(since: number, left = Infinity): Road {
	const goes = part(since, 0, STARTS) * part(left, 0, STARTS);
	const small =
		0.05 * Math.sin((2 * Math.PI * since) / 2.7) +
		0.03 * Math.sin((2 * Math.PI * since) / 1.37 + 1);
	return {
		wheel: goes * (small + bendAt(since)),
		leans: (-goes * bendAt(since - 0.3)) / BENDS[1],
		bumps:
			goes *
			(0.0022 * Math.sin(2 * Math.PI * 1.9 * since) +
				0.0016 * Math.sin(2 * Math.PI * 3.1 * since + 2)),
		goes,
	};
}
