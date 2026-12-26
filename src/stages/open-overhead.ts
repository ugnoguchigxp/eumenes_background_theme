/** A square seen from straight above, once for all: how high whatever lies open to the sky stands, what has a roof over it, and where people go. */
import type { BufferGeometry } from "three";
import type { Land } from "../algorithms/grounds";
import type { StagePlan } from "../play";

/** So many metres out to either side of the middle it goes, in so many cells. */
export const HALF = 28;
const CELLS = 320;
const CELL = (2 * HALF) / CELLS;
/** What stands so much higher than a place is a roof over it, in metres. */
const OVER = 0.3;
/** Where many go the snow is trodden: all of it so near to their way, and none of it so far off. */
const [TRODDEN, UNTOUCHED] = [0.3, 0.85] as const;

export type Overhead = {
	/** For each cell: how high the highest thing there is, how much it is trodden, how much of the ground there has a roof over it, and how much a roof that keeps the light off. */
	data: Float32Array;
	cells: number;
	/** From 0, open to the sky, to 1, under something, for a place so high. */
	roofed(x: number, y: number, z: number): number;
	/** How much people go there, from 0 to 1: on the ground and on what lies on it, a step or a bridge. */
	trodden(x: number, y: number, z: number): number;
};

/** Where people go and sit. */
export type Walks = Pick<StagePlan, "marks" | "ways" | "seats">;

const cellOf = (at: number) => Math.floor((at + HALF) / CELL);
const middleOf = (k: number) => (k + 0.5) * CELL - HALF;

export function overheadOf(
	walks: Walks,
	land: Pick<Land, "stands">,
	town: BufferGeometry,
	/** What of it is clear: the rain does not fall through it, and the light does. */
	clear?: BufferGeometry,
): Overhead {
	const data = new Float32Array(CELLS * CELLS * 4);
	const [high, gone] = [
		new Float32Array(CELLS * CELLS),
		new Float32Array(CELLS * CELLS),
	];
	const ground = Float32Array.from({ length: CELLS * CELLS }, (_, i) =>
		land.stands(middleOf(i % CELLS), middleOf(Math.floor(i / CELLS))),
	);
	high.set(ground);
	raise(high, town);
	walked(gone, walks);
	const roofs = () =>
		blurred(
			blurred(Float32Array.from(high, (y, i) => +(y > ground[i]! + OVER))),
		);
	const dark = roofs();
	if (clear) raise(high, clear);
	const soft = clear ? roofs() : dark;
	for (let i = 0; i < CELLS * CELLS; i++) {
		const [k, r] = [i % CELLS, Math.floor(i / CELLS)];
		// (Beyond its edge it is as at that: open, and nobody goes there.)
		const edge = !k || !r || k === CELLS - 1 || r === CELLS - 1;
		data.set(
			edge ? [ground[i]!, 0, 0, 0] : [high[i]!, gone[i]!, soft[i]!, dark[i]!],
			i * 4,
		);
	}
	/** The mean of the cells round a place. */
	const about = (x: number, z: number, own: (i: number) => number) => {
		const [k, r] = [cellOf(x), cellOf(z)];
		if (k < 1 || r < 1 || k > CELLS - 2 || r > CELLS - 2) return 0;
		let sum = 0;
		for (let dr = -1; dr <= 1; dr++)
			for (let dk = -1; dk <= 1; dk++) sum += own((r + dr) * CELLS + k + dk);
		return sum / 9;
	};
	const seated = Object.values(walks.seats ?? {});
	return {
		data,
		cells: CELLS,
		roofed: (x, y, z) => about(x, z, (i) => +(high[i]! > y + OVER)),
		trodden(x, y, z) {
			// (Whoever sits down has wiped the seat.)
			if (
				seated.some(
					({ at, high }) =>
						Math.abs(at[0] - x) < 0.36 &&
						Math.abs(at[1] - z) < 0.4 &&
						Math.abs(land.stands(...at) + (high ?? 0) - y) < 0.12,
				)
			)
				return 1;
			return Math.abs(y - land.stands(x, z)) < 0.2
				? about(x, z, (i) => gone[i]!)
				: 0;
		},
	};
}

/** Raises each cell to the highest face over its middle. */
function raise(high: Float32Array, { index, attributes }: BufferGeometry) {
	const p = attributes.position!.array;
	const all = index!.array;
	for (let i = 0; i < all.length; i += 3) {
		const [a, b, c] = [all[i]! * 3, all[i + 1]! * 3, all[i + 2]! * 3];
		const [ax, az, bx, bz, cx, cz] = [
			p[a]!,
			p[a + 2]!,
			p[b]!,
			p[b + 2]!,
			p[c]!,
			p[c + 2]!,
		];
		const area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
		if (Math.abs(area) < 1e-5) continue;
		const from = (u: number, v: number, w: number) =>
			Math.max(0, Math.ceil((Math.min(u, v, w) + HALF) / CELL - 0.5));
		const to = (u: number, v: number, w: number) =>
			Math.min(CELLS - 1, Math.floor((Math.max(u, v, w) + HALF) / CELL - 0.5));
		const [k0, k1, r0, r1] = [
			from(ax, bx, cx),
			to(ax, bx, cx),
			from(az, bz, cz),
			to(az, bz, cz),
		];
		for (let r = r0; r <= r1; r++)
			for (let k = k0; k <= k1; k++) {
				const [x, z] = [middleOf(k), middleOf(r)];
				const s = ((bx - x) * (cz - z) - (bz - z) * (cx - x)) / area;
				const t = ((cx - x) * (az - z) - (cz - z) * (ax - x)) / area;
				if (s < 0 || t < 0 || s + t > 1) continue;
				const y = s * p[a + 1]! + t * p[b + 1]! + (1 - s - t) * p[c + 1]!;
				const cell = r * CELLS + k;
				if (y > high[cell]!) high[cell] = y;
			}
	}
}
/** All ways from mark to mark, and where one stands. */
function walked(gone: Float32Array, { ways, marks }: Walks) {
	const lines = ways.map(({ between: [a, b], by = [] }) => [
		marks[a]!.at,
		...by,
		marks[b]!.at,
	]);
	for (const line of [
		...lines,
		...Object.values(marks).map(({ at }) => [at, at]),
	])
		for (let i = 1; i < line.length; i++) {
			const [[ax, az], [bx, bz]] = [line[i - 1]!, line[i]!];
			const [dx, dz] = [bx - ax, bz - az];
			const long = dx * dx + dz * dz || 1;
			const range = (u: number, v: number) => [
				Math.max(0, cellOf(Math.min(u, v) - UNTOUCHED)),
				Math.min(CELLS - 1, cellOf(Math.max(u, v) + UNTOUCHED)),
			];
			const [[k0, k1], [r0, r1]] = [range(ax, bx), range(az, bz)] as [
				number[],
				number[],
			];
			for (let r = r0!; r <= r1!; r++)
				for (let k = k0!; k <= k1!; k++) {
					const [x, z] = [middleOf(k), middleOf(r)];
					const t = Math.min(
						1,
						Math.max(0, ((x - ax) * dx + (z - az) * dz) / long),
					);
					const off = Math.hypot(x - ax - t * dx, z - az - t * dz);
					const much = Math.min(1, (UNTOUCHED - off) / (UNTOUCHED - TRODDEN));
					const cell = r * CELLS + k;
					if (much > gone[cell]!) gone[cell] = much;
				}
		}
}
/** Each cell as the mean of those round it. */
function blurred(from: Float32Array) {
	const out = new Float32Array(from.length);
	for (let r = 1; r < CELLS - 1; r++)
		for (let k = 1; k < CELLS - 1; k++) {
			let sum = 0;
			for (let dr = -1; dr <= 1; dr++)
				for (let dk = -1; dk <= 1; dk++)
					sum += from[(r + dr) * CELLS + k + dk]!;
			out[r * CELLS + k] = sum / 9;
		}
	return out;
}
