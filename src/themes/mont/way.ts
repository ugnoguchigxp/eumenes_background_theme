import { noise2 } from "../../parts/value-noise";
import type { V } from "../../parts/vector";
import type { Way } from "../../parts/walking/way";
import type { Along } from "./load";

/** What one looks at from everywhere: the church's tower, where its spire begins. */
export const SPIRE: V = [-39.4, 116, -10.2];
/** Metres to it within which one would have to look up too steeply: one looks where one goes. */
const UNDER = 95;
/** Where the way bends, the eyes rest no further on than it stays within so many metres of a straight line to there; and this near at least. */
const [ASIDE, NEAREST] = [0.55, 1.7] as const;
/** So steep, there are stairs: one goes up and down them at half the pace. */
const STAIRS = 0.2;
/** Parts of the way from which one looks out over the bay. */
const open: ReadonlySet<string> = new Set(["bridge", "terrace", "ramparts"]);

/** Of each place how far on one can look along the way. */
function reaches(places: readonly V[], far: readonly number[]) {
	return places.map(([x, , z], k) => {
		let best: number = NEAREST;
		for (let j = k + 2; j < places.length && far[j]! - far[k]! < 26; j++) {
			const [dx, dz] = [places[j]![0] - x, places[j]![2] - z];
			const long = Math.hypot(dx, dz) || 1;
			for (let i = k + 1; i < j; i++) {
				const [ex, ez] = [places[i]![0] - x, places[i]![2] - z];
				if (Math.abs(ex * dz - ez * dx) / long > ASIDE) return best;
			}
			best = Math.max(best, far[j]! - far[k]!);
		}
		return best;
	});
}
/** Each number evened with those beside it, up to `wide` places away. */
const evened = (list: readonly number[], wide: number) =>
	list.map((_, k) => {
		const near = list.slice(Math.max(0, k - wide), k + wide + 1);
		return near.reduce((a, b) => a + b) / near.length;
	});

/** What there is to be known at `t` (0 to 1) between the second and the third of four numbers: itself, how it changes, and how that does. */
function curved(a: number, b: number, c: number, d: number, t: number) {
	const [p, q, r] = [
		(c - a) / 2,
		a - 2.5 * b + 2 * c - d / 2,
		(d - a) / 2 + 1.5 * (b - c),
	];
	return [
		b + t * (p + t * (q + t * r)),
		p + t * (2 * q + t * 3 * r),
		2 * q + 6 * r * t,
	] as const;
}

/**
 * The visitor's way through the island, from the places on it that the island's file lists (x, y, z in metres, about a
 * metre apart). Unlike a walk's it has an end, `long` metres on.
 */
export function visitorsWay(
	places: readonly V[],
	seed: number,
	{ parts, sights }: Pick<Along, "parts" | "sights">,
): Way & {
	readonly long: number;
	/** Metres on it where a part of it begins. */
	begins(part: string): number;
} {
	const far = [0];
	for (let k = 1; k < places.length; k++) {
		const [a, b] = [places[k - 1]!, places[k]!];
		far.push(far[k - 1]! + Math.hypot(b[0] - a[0], b[2] - a[2]));
	}
	const long = far.at(-1)!;
	/** One of them; before the first and after the last it goes on straight. */
	const place = (i: number): V => {
		const end = i < 0 ? 0 : places.length - 1;
		if (i >= 0 && i <= end) return places[i]!;
		const [a, b] = [places[end]!, places[2 * end - i]!];
		return [2 * a[0] - b[0], 2 * a[1] - b[1], 2 * a[2] - b[2]];
	};
	/** The last place before `s`. */
	const before = (s: number) => {
		let [low, high] = [0, places.length - 2];
		while (low < high) {
			const middle = (low + high + 1) >> 1;
			if (far[middle]! <= s) low = middle;
			else high = middle - 1;
		}
		return low;
	};
	const at: Way["at"] = (s) => {
		if (s < 0 || s > long) {
			const on = s < 0 ? 0 : long;
			// Before it and after it, it goes straight on: one who comes to its end still looks ahead.
			const end = at(on);
			const [dx, dz] = [Math.cos(end.heading), Math.sin(end.heading)];
			return {
				...end,
				x: end.x + (s - on) * dx,
				z: end.z + (s - on) * dz,
				curve: 0,
				grade: 0,
			};
		}
		const k = before(s);
		const step = far[k + 1]! - far[k]!;
		const four = [place(k - 1), place(k), place(k + 1), place(k + 2)] as const;
		const [x, y, z] = [0, 1, 2].map((c) =>
			curved(
				four[0][c]!,
				four[1][c]!,
				four[2][c]!,
				four[3][c]!,
				(s - far[k]!) / step,
			),
		) as [
			readonly [number, number, number],
			readonly [number, number, number],
			readonly [number, number, number],
		];
		const fast = Math.hypot(x[1], z[1]);
		return {
			x: x[0],
			y: y[0],
			z: z[0],
			heading: Math.atan2(z[1], x[1]),
			curve: (x[1] * z[2] - z[1] * x[2]) / fast ** 3,
			grade: y[1] / fast,
		};
	};
	const moodAt = (s: number) => noise2(s / 45, 7.5, seed);
	const reach = evened(reaches(places, far), 2);
	const slow = evened(
		places.map((_, k) => {
			const [a, b] = [Math.max(0, k - 1), Math.min(places.length - 1, k + 1)];
			const run = Math.max(far[b]! - far[a]!, 1e-6);
			return Math.abs(places[b]![1] - places[a]![1]) / run > STAIRS ? 0.5 : 1;
		}),
		2,
	);
	const partAt = (s: number) => {
		const k = before(s);
		return parts.findLast(([, first]) => first <= k)?.[0] ?? "";
	};
	return {
		long,
		begins(part) {
			const own = parts.find(([name]) => name === part);
			if (!own) throw new Error(`No part of the way is called ${part}`);
			return far[own[1]]!;
		},
		// (All of it is there.)
		extend: () => {},
		at,
		keepAt: () => 0,
		aheadAt: (s, usual) => Math.min(usual, reach[before(s)]!),
		slowAt: (s) => slow[before(s)]!,
		aimAt: () => 0,
		liftAt: () => 0.05,
		turn: 0.5,
		/** Out over the sands to either side. */
		opennessAt(s, _, angle) {
			if (!open.has(partAt(s))) return 0;
			return Math.abs(Math.sin(angle - at(s).heading)) > 0.3 ? 0.7 : 0.4;
		},
		moodAt,
		/** Now and then the eyes leave it, for the bay. */
		sightAt(s) {
			const part = partAt(s);
			if (part !== "bridge") return sights[part];
			const here = at(s);
			if (Math.hypot(here.x - SPIRE[0], here.z - SPIRE[2]) < UNDER) return;
			return moodAt(s) > 0.66 ? undefined : SPIRE;
		},
	};
}
