/**
 * How something flat lies: a carpet up some steps, a mat that is rolled up from one end, a cloth in folds. All of it follows one
 * line from its near end to its far one, and that line is nothing but how much it bends at each place.
 */
import type { Mesh } from "../mesh";
import { clamp } from "../vector";

/** Where the sheet's underside is after so many metres: how far on, how high, and how steep, in radians. */
type At = { y: number; z: number; turn: number };
export type Line = {
	long: number;
	at(far: number): At;
	/** Places between which it hardly bends. */
	stops: readonly number[];
};
/** So far it may turn from one row of corners to the next, in radians. */
const TURN = 0.2;
/** So much of it bends evenly: by so many radians a metre, up if it is more than 0. */
type Bend = { long: number; bend: number };

/** All these one after the other. */
export function lineOf(bends: readonly Bend[]): Line {
	const ends: At[] = [{ y: 0, z: 0, turn: 0 }];
	const from = [0];
	/** Where it is after so much of a piece that begins there. */
	const along = ({ y, z, turn }: At, bend: number, far: number): At => {
		const by = bend * far;
		// (What a piece spans is shorter than it is, by how much it bends.)
		const span = Math.abs(by) < 1e-6 ? far : (2 * Math.sin(by / 2)) / bend;
		return {
			y: y + Math.sin(turn + by / 2) * span,
			z: z + Math.cos(turn + by / 2) * span,
			turn: turn + by,
		};
	};
	const stops = [0];
	let [bent, was] = [0, 0];
	for (const { long, bend } of bends) {
		const at = from.at(-1)!;
		const turned = Math.abs(bend) * long;
		// (One where it begins to bend otherwise, and others as it goes round.)
		if (Math.sign(bend) !== Math.sign(was) || bent + turned > TURN) {
			if (at) stops.push(at);
			bent = 0;
		}
		const many = Math.ceil(turned / TURN);
		for (let i = 1; i < many; i++) stops.push(at + (long * i) / many);
		bent += turned;
		was = bend;
		ends.push(along(ends.at(-1)!, bend, long));
		from.push(at + long);
	}
	const long = from.at(-1)!;
	stops.push(long);
	return {
		long,
		stops,
		at(far) {
			let [low, high] = [0, bends.length - 1];
			while (low < high) {
				const mid = (low + high + 1) >> 1;
				if (from[mid]! <= far) low = mid;
				else high = mid - 1;
			}
			return along(
				ends[low]!,
				bends[low]!.bend,
				clamp(far - from[low]!, 0, bends[low]!.long),
			);
		},
	};
}
/** So long, and bent at each place as that says. */
const bentBy = (long: number, bend: (far: number) => number, many = 600) =>
	lineOf(
		Array.from({ length: many }, (_, i) => ({
			long: long / many,
			bend: bend(((i + 0.5) * long) / many),
		})),
	);
export const flat = (long: number) => lineOf([{ long, bend: 0 }]);
/** How far out a roll goes about something so wide: what is rolled up takes up as much room as it is long and thick. */
export const rollOf = (long: number, thick: number, core: number) =>
	Math.sqrt(core ** 2 + (long * thick) / Math.PI);
/** Flat, and from there on rolled up, so that its turns lie one on the other. */
export function rolled(
	long: number,
	from: number,
	thick: number,
	core: number,
) {
	const outer = rollOf(long - from, thick, core);
	const many = 900;
	const each = (long - from) / many;
	return lineOf([
		...(from > 0 ? [{ long: from, bend: 0 }] : []),
		...Array.from({ length: many }, (_, i) => ({
			long: each,
			bend: 1 / Math.sqrt(outer ** 2 - ((i + 0.5) * each * thick) / Math.PI),
		})),
	]);
}
type Stairs = {
	many: number;
	high: number;
	deep: number;
	/** Metres that lie flat before the first step and after the last. */
	before: number;
	after: number;
	/** How round it goes over an edge, and in the corner behind that. */
	over: number;
	under: number;
};
/** Flat, up so many steps, and flat again. */
export function upStairs({
	many,
	high,
	deep,
	before,
	after,
	over,
	under,
}: Stairs) {
	const quarter = Math.PI / 2;
	return lineOf([
		{ long: before - under, bend: 0 },
		...Array.from({ length: many }, (_, i): Bend[] => [
			{ long: quarter * under, bend: 1 / under },
			{ long: high - over - under, bend: 0 },
			{ long: quarter * over, bend: -1 / over },
			{ long: i < many - 1 ? deep - over - under : after - over, bend: 0 },
		]).flat(),
	]);
}
/** Flat but for some folds that stand up from the floor, each so high, `wide` metres of the cloth across. */
export function folded(
	long: number,
	folds: readonly { at: number; wide: number; high: number }[],
) {
	/** A fold goes up, over and down again: its slope is a sine that is there once. */
	const slope = (far: number) =>
		folds.reduce((sum, { at, wide, high }) => {
			const t = (far - at) / wide;
			return Math.abs(t) < 0.5
				? sum -
						((Math.PI * high) / wide) *
							Math.sin(2 * Math.PI * t) *
							(1 + Math.cos(2 * Math.PI * t)) *
							0.75
				: sum;
		}, 0);
	const tiny = 1e-4;
	return bentBy(
		long,
		(far) =>
			(Math.atan(slope(far + tiny)) - Math.atan(slope(far - tiny))) /
			(2 * tiny),
	);
}

/** So far down is what has nothing on it: a side, or an underside. */
export const PLAIN = -1;
export type Sheet = {
	line: Line;
	/** How far it goes out from its middle line at a place, and where that changes otherwise than evenly. */
	half(far: number): number;
	stops?: readonly number[];
	thick: number;
	/** Metres of that which are pile: its sides are part of that. */
	pile?: number;
	/** Metres by which all of it lies off its line. */
	off?: number;
};
/**
 * Something flat from its underside to its top. `on` of each corner: how far across and along it is, how high over the foot of
 * its pile, and how steep it lies there, in radians. Where nothing of its face is seen it is `PLAIN` metres up.
 */
export function sheetOf({
	line,
	half,
	stops = [],
	thick,
	pile = 0,
	off = 0,
}: Sheet): Mesh {
	const { long } = line;
	const rows = [...new Set([...line.stops, ...stops])]
		.toSorted((a, b) => a - b)
		.filter((far, i, all) => !i || far - all[i - 1]! > 1e-4);
	rows[rows.length - 1] = long;
	const own = { position: [], normal: [], on: [], index: [] } as Record<
		"position" | "normal" | "on" | "index",
		number[]
	>;
	const [first, last] = [
		line.at(0).z,
		Math.max(...rows.map((far) => line.at(far).z)),
	];
	const middle =
		(Math.min(...rows.map((far) => line.at(far).z), first) + last) / 2;
	type Way = readonly [x: number, y: number, z: number];
	const put = (
		x: number,
		far: number,
		up: number,
		way: (at: At) => Way,
		on: number,
	) => {
		const at = line.at(far);
		const [c, s] = [Math.cos(at.turn), Math.sin(at.turn)];
		own.position.push(x, at.y + c * (up + off), at.z - middle - s * (up + off));
		own.normal.push(...way(at));
		own.on.push(x, far - long / 2, on, at.turn);
		return own.position.length / 3 - 1;
	};
	const up = ({ turn }: At): Way => [0, Math.cos(turn), -Math.sin(turn)];
	const down = ({ turn }: At): Way => [0, -Math.cos(turn), Math.sin(turn)];
	/** Pairs of corners one after the other, joined; `over`: the first of each pair is on the right of whoever goes along them from outside. */
	const strip = (pairs: readonly (readonly [number, number])[]) => {
		for (let i = 1; i < pairs.length; i++) {
			const [[a, b], [c, d]] = [pairs[i - 1]!, pairs[i]!];
			own.index.push(a, c, b, b, c, d);
		}
	};
	strip(
		rows.map((far) => {
			const h = half(far);
			return [
				put(-h, far, thick, up, pile),
				put(h, far, thick, up, pile),
			] as const;
		}),
	);
	strip(
		rows.map((far) => {
			const h = half(far);
			return [
				put(h, far, 0, down, PLAIN),
				put(-h, far, 0, down, PLAIN),
			] as const;
		}),
	);
	/** What a side has on it at its top and at its foot: of a pile one sees into that. */
	const sides =
		pile > 0 ? ([pile, pile - thick] as const) : ([PLAIN, PLAIN] as const);
	for (const side of [1, -1])
		strip(
			rows.map((far) => {
				// (Outwards, as its outline goes there.)
				const tiny = Math.min(0.002, long / 50);
				const [p, q] = [Math.max(0, far - tiny), Math.min(long, far + tiny)];
				const goes = (half(q) - half(p)) / (q - p);
				const across = 1 / Math.hypot(1, goes);
				const way = ({ turn }: At): Way => [
					side * across,
					-goes * across * Math.sin(turn),
					-goes * across * Math.cos(turn),
				];
				const x = side * half(far);
				const pair = [
					put(x, far, thick, way, sides[0]),
					put(x, far, 0, way, sides[1]),
				] as const;
				return side > 0 ? pair : ([pair[1], pair[0]] as const);
			}),
		);
	for (const end of [0, 1]) {
		const far = end * long;
		const h = half(far);
		if (h < 1e-3) continue;
		const s = end ? 1 : -1;
		const way = ({ turn }: At): Way => [
			0,
			s * Math.sin(turn),
			s * Math.cos(turn),
		];
		// (The way round is another at the other end.)
		strip(
			[-h, h].map((x) => {
				const [top, foot] = [
					put(x, far, thick, way, sides[0]),
					put(x, far, 0, way, sides[1]),
				];
				return end ? [foot, top] : [top, foot];
			}) as [number, number][],
		);
	}
	return {
		position: new Float32Array(own.position),
		normal: new Float32Array(own.normal),
		index: new Uint32Array(own.index),
		extra: { on: { size: 4, data: new Float32Array(own.on) } },
	};
}
/** Half the width of an outline at each place along it, and where that bends: with round corners, or an oval. */
export function outlineOf(
	wide: number,
	long: number,
	corner: number,
	oval = false,
) {
	const radius = oval ? long / 2 : Math.min(corner, wide / 2, long / 2);
	const many = oval ? 24 : 6;
	const arc = Array.from(
		{ length: many + 1 },
		(_, i) => radius * (1 - Math.cos(((i / many) * Math.PI) / 2)),
	);
	const half = (far: number) => {
		const near = Math.min(far, long - far);
		if (radius <= 0 || near >= radius) return wide / 2;
		const t = Math.sqrt(Math.max(0, 1 - (1 - near / radius) ** 2));
		return oval ? (wide / 2) * t : wide / 2 - radius * (1 - t);
	};
	return {
		half,
		stops: radius > 0 ? arc.flatMap((far) => [far, long - far]) : [],
	};
}
