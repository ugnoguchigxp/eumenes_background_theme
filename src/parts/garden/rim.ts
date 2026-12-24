import { noise2 } from "../value-noise";
import { cross, mix, smooth, sub, type V } from "../vector";
import type { Ground } from "./banks";
import { court } from "./kinds";

/** Water that lies behind a court or runs by it: metres to its edge, less than 0 on it, by the court's own axes. */
export type Water = {
	off: (right: number, away: number) => number;
	/** Metres a second that it runs along the veranda; 0: it lies still. */
	runs: number;
	/** Over the sand it lies so high: the land round the halls is as low. */
	up: number;
	/** Where it comes out of the shrubs and goes in under them again. */
	mouths: readonly (readonly [right: number, away: number])[];
	/** An island in it. */
	island?: readonly [right: number, away: number];
};
/** The land round the halls lies so much lower than a court's sand (./grounds.ts). */
export const LOWER = 0.06;
const WATER = -0.042;

/** A brook that comes from the wood behind a court, runs along its back and turns into the wood again. */
export function brook(random: () => number): Water {
	const [middle, half] = [mix(13, 13.7, random()), mix(1.9, 2.5, random())];
	const [turn, long] = [random() * 6.3, mix(0.16, 0.24, random())];
	const seed = Math.floor(random() * 997);
	const at = (x: number) =>
		middle +
		0.8 * Math.sin(x * long + turn) +
		0.12 * Math.max(0, Math.abs(x) - 12) ** 1.7;
	/** Where it leaves the ground that one sees of it. */
	const leaves = (way: 1 | -1) => {
		let x = 12 * way;
		while (at(x) < 17.4) x += 0.1 * way;
		return [x, at(x)] as const;
	};
	return {
		runs: random() < 0.5 ? -0.55 : 0.55,
		up: WATER,
		mouths: [leaves(-1), leaves(1)],
		off(x, y) {
			const lean = (at(x + 0.05) - at(x - 0.05)) / 0.1;
			return (
				Math.abs(y - at(x)) / Math.hypot(1, lean) -
				half -
				0.9 * (noise2(x * 0.42, y * 0.42, seed) - 0.5)
			);
		},
	};
}
/** A pond behind a court, of rounds that run into one another, with an island in it. */
export function pool(random: () => number): Water {
	const side = random() < 0.5 ? -1 : 1;
	const middle = side * mix(1, 6, random());
	const rounds = [
		[middle, 13.6, 4],
		[middle + side * 5.2, 14.2, mix(2.8, 3.6, random())],
		[middle - side * 5.6, 14, mix(3, 3.8, random())],
		[middle - side * 10.5, 13.4, mix(1.9, 2.6, random())],
	] as const;
	const island = [
		middle - side * mix(0.4, 2.2, random()),
		mix(13.9, 14.4, random()),
	] as const;
	const seed = Math.floor(random() * 997);
	return {
		runs: 0,
		up: WATER,
		mouths: [],
		island,
		off(x, y) {
			let near = Infinity;
			for (const [a, b, r] of rounds) {
				const own = Math.hypot(x - a, (y - b) * 1.15) - r;
				const h = Math.max(0, 2.4 - Math.abs(near - own)) / 2.4;
				near = near === Infinity ? own : Math.min(near, own) - h * h * 0.6;
			}
			const isle =
				1.75 - Math.hypot((x - island[0]) / 1.4, (y - island[1]) * 1.15);
			return (
				Math.max(near, isle) + 0.8 * (noise2(x * 0.5, y * 0.5, seed) - 0.5)
			);
		},
	};
}

/** How far the ground of an open court goes on past its sand at the sides, and at the back without water and with it. */
const ASIDE = 4.2;
const reach = (water: unknown) => (water ? 9.5 : 4.4);
/** How far out a place lies from a court's kerbs. */
export const outside = (x: number, y: number) =>
	Math.hypot(
		Math.max(0, Math.abs(x) - court.side - court.kerb),
		Math.max(0, y - court.sand[1] - court.kerb),
	);

/**
 * How high the ground lies outside of a court's sand. `inner`: how high it would be if the court went on; it goes over
 * from that to its own rise and fall, sinks to the water, and at last under the land that is all round.
 */
export function rimHigh(
	inner: (right: number, away: number) => number,
	water?: Water,
) {
	const [wide, back] = [court.side + ASIDE, court.sand[1] + reach(water)];
	return (x: number, y: number) => {
		const off = outside(x, y);
		const rolls =
			0.05 + 0.5 * Math.max(0, noise2(x * 0.24 + 7, y * 0.24, 23) - 0.4);
		let high = mix(inner(x, y), rolls, smooth(0, 2.6, off));
		// (Beside the hall it begins level.)
		high = mix(-0.02, high, smooth(0.2, 1.6, y));
		if (water)
			high = mix(-LOWER - 0.05, high, smooth(0.05, 1.5, water.off(x, y)));
		const ends = Math.min(wide - Math.abs(x), back - y);
		const ragged = 0.2 + 1.3 * noise2(x * 0.5, y * 0.5, 29);
		return mix(-LOWER - 0.08, high, smooth(ragged - 0.2, ragged + 1.4, ends));
	};
}

/** Corners from `a` to `b`, about `step` metres from one to the next. */
const steps = (a: number, b: number, step: number) => {
	const many = Math.ceil((b - a) / step);
	return Array.from({ length: many + 1 }, (_, k) => a + ((b - a) * k) / many);
};
/** The ground round an open court as a mesh, by the court's own axes. One may do something else each time it yields. */
export function* rimOf(
	high: (right: number, away: number) => number,
	water?: Water,
): Generator<void, Ground> {
	const [side, far] = [court.side + court.kerb, court.sand[1] + court.kerb];
	const grid = 0.34;
	const xs = [
		...steps(-side - ASIDE, -side, grid).slice(0, -1),
		...steps(-side, side, grid),
		...steps(side, side + ASIDE, grid).slice(1),
	];
	const ys = [
		...steps(0.15, far, grid),
		...steps(far, far + reach(water), grid).slice(1),
	];
	const places: V[] = [];
	const index: number[] = [];
	const number = new Map<number, number>();
	const corner = (i: number, j: number) => {
		const key = j * xs.length + i;
		let own = number.get(key);
		if (own === undefined) {
			number.set(key, (own = places.length));
			places.push([xs[i]!, high(xs[i]!, ys[j]!), ys[j]!]);
		}
		return own;
	};
	for (let j = 0; j < ys.length - 1; j++) {
		yield;
		for (let i = 0; i < xs.length - 1; i++) {
			const [x, y] = [(xs[i]! + xs[i + 1]!) / 2, (ys[j]! + ys[j + 1]!) / 2];
			if (Math.abs(x) < side && y < far) continue;
			if (water && water.off(x, y) < -0.6) continue;
			const [a, b, c, d] = [
				corner(i, j),
				corner(i + 1, j),
				corner(i, j + 1),
				corner(i + 1, j + 1),
			];
			index.push(a, b, c, b, d, c);
		}
	}
	return { places, index };
}
/** The same face with its triangles turned so that one sees it from above, whichever side of the way it was laid out for. */
export function fromAbove(face: WaterFace): WaterFace {
	const [a, b, c] = face.index.slice(0, 3).map((k) => face.places[k]!) as [
		V,
		V,
		V,
	];
	return cross(sub(b, a), sub(c, a))[1] > 0
		? face
		: { ...face, index: face.index.toReversed() };
}
/** Water's face as a mesh, and the pebbles at its edge; at each corner how deep it is there, or, less than 0, how far off it. */
export type WaterFace = Ground & {
	deep: number[];
	/** Where each corner is by the way that the water runs, if that is not by its place. */
	on?: V[];
};
export function waterFace(water: Water): WaterFace {
	const far = court.sand[1];
	const xs = steps(-court.side - ASIDE, court.side + ASIDE, 0.42);
	const ys = steps(far - 0.5, far + reach(water) - 0.4, 0.42);
	const places: V[] = [];
	const deep: number[] = [];
	for (const y of ys)
		for (const x of xs) {
			const off = water.off(x, y);
			places.push([x, water.up, y]);
			deep.push(off > 0 ? -off : 0.85 * smooth(0, 1.9, -off) - off * 0.05);
		}
	const index: number[] = [];
	const wide = xs.length;
	for (let j = 0; j < ys.length - 1; j++)
		for (let i = 0; i < wide - 1; i++) {
			const a = j * wide + i;
			const four = [a, a + 1, a + wide, a + wide + 1] as const;
			if (four.every((k) => deep[k]! < -1)) continue;
			index.push(four[0], four[1], four[2], four[1], four[3], four[2]);
		}
	return { places, index, deep };
}
