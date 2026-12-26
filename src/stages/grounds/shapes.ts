/** The shapes of a square for the graphics card: what is built, the ground near by and far off, and the water. */
import { BufferAttribute, BufferGeometry } from "three";
import {
	type GroundPlan,
	type Land,
	type Layout,
	layouts,
} from "../../algorithms/grounds";
import type { Placed } from "./town";

/** All that is built, in one. */
export function builtGeometry(all: readonly Placed[]) {
	const sum = (own: (it: Placed) => number) =>
		all.reduce((n, it) => n + own(it), 0);
	const many = sum(({ shape }) => shape.position.length / 3);
	const position = new Float32Array(many * 3);
	const normal = new Int8Array(many * 4);
	const grain = new Float32Array(many * 2);
	const tint = new Uint8Array(many * 4);
	const look = new Uint8Array(many * 4);
	const index = new Uint32Array(sum(({ shape }) => shape.index.length));
	let [k, n] = [0, 0];
	for (const { shape, x, y, z, turn } of all) {
		const [c, s] = [Math.cos(turn), Math.sin(turn)];
		const first = k;
		for (let i = 0; i < shape.position.length; i += 3, k++) {
			const [px, py, pz] = [
				shape.position[i]!,
				shape.position[i + 1]!,
				shape.position[i + 2]!,
			];
			const [nx, ny, nz] = [
				shape.normal[i]!,
				shape.normal[i + 1]!,
				shape.normal[i + 2]!,
			];
			position[k * 3] = x + c * px + s * pz;
			position[k * 3 + 1] = y + py;
			position[k * 3 + 2] = z - s * px + c * pz;
			normal[k * 4] = 127 * (c * nx + s * nz);
			normal[k * 4 + 1] = 127 * ny;
			normal[k * 4 + 2] = 127 * (c * nz - s * nx);
			for (let j = 0; j < 3; j++) {
				tint[k * 4 + j] = 255 * shape.tint[i + j]!;
				look[k * 4 + j] = shape.look[i + j]!;
			}
			grain[k * 2] = shape.grain[(i / 3) * 2]!;
			grain[k * 2 + 1] = shape.grain[(i / 3) * 2 + 1]!;
		}
		for (const i of shape.index) index[n++] = first + i;
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new BufferAttribute(position, 3));
	geometry.setAttribute("normal", new BufferAttribute(normal, 4, true));
	geometry.setAttribute("aGrain", new BufferAttribute(grain, 2));
	geometry.setAttribute("aTint", new BufferAttribute(tint, 4, true));
	geometry.setAttribute("aLook", new BufferAttribute(look, 4, true));
	geometry.setIndex(new BufferAttribute(index, 1));
	return geometry;
}

/** The ground near by goes so far out to either side; the far one begins a little inside of that. */
const [NEAR, INNER, OUT] = [60, 54, 1.043] as const;

/**
 * A sheet over places in rows, each as many: how high it lies there, which way it looks, and what the ground is told
 * (`aInfo`: see ../open-hills.ts).
 */
function sheet(
	rows: number,
	wide: number,
	placeOf: (row: number, k: number) => readonly [x: number, z: number],
	land: Land,
	{
		low = () => 0,
		flat = false,
	}: { low?(x: number, z: number): number; flat?: boolean },
) {
	const many = rows * wide;
	const [position, normal, info] = [0, 0, 0].map(
		() => new Float32Array(many * 3),
	) as [Float32Array, Float32Array, Float32Array];
	const high = new Float32Array(many);
	for (let r = 0; r < rows; r++)
		for (let k = 0; k < wide; k++) {
			const i = r * wide + k;
			const [x, z] = placeOf(r, k);
			high[i] = land.at(x, z);
			position.set([x, high[i]! - low(x, z), z], i * 3);
			info.set([land.paved(x, z), land.dry(x, z), land.woods(x, z)], i * 3);
		}
	// Which way it looks, by its neighbours.
	for (let r = 0; r < rows; r++)
		for (let k = 0; k < wide; k++) {
			const i = r * wide + k;
			const [a, b] = [r ? i - wide : i, r < rows - 1 ? i + wide : i];
			const [c, d] = [k ? i - 1 : i, k < wide - 1 ? i + 1 : i];
			const at = (j: number, axis: 0 | 2) => position[j * 3 + axis]!;
			const [ux, uy, uz] = [
				at(b, 0) - at(a, 0),
				high[b]! - high[a]!,
				at(b, 2) - at(a, 2),
			];
			const [vx, vy, vz] = [
				at(d, 0) - at(c, 0),
				high[d]! - high[c]!,
				at(d, 2) - at(c, 2),
			];
			const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
			const long = Math.hypot(...n) * (n[1]! < 0 ? -1 : 1);
			const level = flat && Math.abs(at(i, 0)) < 26 && Math.abs(at(i, 2)) < 34;
			normal.set(level || !long ? [0, 1, 0] : n.map((v) => v / long), i * 3);
		}
	const index: number[] = [];
	for (let r = 1; r < rows; r++)
		for (let k = 1; k < wide; k++) {
			const i = r * wide + k;
			index.push(i - wide - 1, i - 1, i - wide, i - wide, i - 1, i);
		}
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new BufferAttribute(position, 3));
	geometry.setAttribute("normal", new BufferAttribute(normal, 3));
	geometry.setAttribute("aInfo", new BufferAttribute(info, 3));
	geometry.setIndex(index);
	return geometry;
}

/** Lines across the ground near by, closer together in the middle, and two at each place where it falls off sharply. */
function linesOf(sharp: readonly number[], many = 200) {
	const lines = Array.from({ length: many + 1 }, (_, i) => {
		const t = (i / many) * 2 - 1;
		return NEAR * (0.4 * t + 0.6 * t ** 3);
	}).filter((v) => sharp.every((edge) => Math.abs(edge - v) > 0.03));
	return [...lines, ...sharp.flatMap((v) => [v - 0.004, v + 0.004])].toSorted(
		(a, b) => a - b,
	);
}

export function groundGeometries(plan: GroundPlan, land: Land) {
	const { stairs, quay }: Layout = layouts[plan.layout];
	const { steps } = plan;
	// The steps are built of blocks: under those the ground lies lower, and comes up behind them.
	const flights = steps.flatMap(({ z }, k) => {
		const begins = !k || steps[k - 1]!.z - z > stairs!.tread * 1.5;
		const ends = !steps[k + 1] || z - steps[k + 1]!.z > stairs!.tread * 1.5;
		return [
			...(begins ? [{ z, end: false }] : []),
			...(ends ? [{ z: z - stairs!.tread + 0.02, end: true }] : []),
		];
	});
	const under = (x: number, z: number) =>
		stairs && steps.length && Math.abs(x) < stairs.half
			? flights.some(
					({ z: from, end }, i) => !end && z < from && z > flights[i + 1]!.z,
				)
				? 0.45
				: 0
			: 0;
	const xs = linesOf([
		...(stairs && steps.length ? [-stairs.half, stairs.half] : []),
		...(quay ? [quay.from - 0.2] : []),
	]);
	const zs = linesOf([
		...flights.map(({ z }) => z),
		...(quay ? [quay.z + 0.2] : []),
	]);
	// (Where a bank goes straight down the ground ends at its edge, and whoever draws it leaves out what is beyond.)
	const sheer = land.by?.sheer;
	const near = sheet(
		zs.length,
		xs.length,
		(r, k) => [xs[k]!, zs[r]!],
		sheer ? { ...land, at: land.over } : land,
		{ low: under, flat: !land.by || sheer },
	);
	const far = around(land, plan.scenery.beyond === "mountains", [], (x, z) =>
		Math.max(Math.abs(x), Math.abs(z)) < NEAR ? 0.7 : 0,
	);
	return { near, far };
}
/** The ground far off, in rings about the middle. `inner`: rings within those, for a stage that has no other ground. */
export function around(
	land: Land,
	mountains: boolean,
	inner: readonly number[] = [],
	low?: (x: number, z: number) => number,
) {
	const spokes = 640;
	const rings = [
		...inner,
		...Array.from(
			{ length: mountains ? 132 : 100 },
			(_, r) => INNER * OUT ** r,
		),
	];
	return sheet(
		rings.length,
		spokes + 1,
		(r, k) => {
			const turn = (-k / spokes) * 2 * Math.PI;
			return [Math.cos(turn) * rings[r]!, Math.sin(turn) * rings[r]!];
		},
		land,
		{ low },
	);
}

/** The ground near by for a stage that digs into it: level, and without those places. `around` goes on from it, and lies lower within. */
export function dug(
	land: Land,
	holes: readonly {
		x: readonly [number, number];
		z: readonly [number, number];
	}[],
) {
	const lines = (at: readonly number[]) =>
		[
			...Array.from({ length: 41 }, (_, i) => ((i - 20) / 20) * NEAR),
			...at.filter((v) => Math.abs(v) < NEAR),
		].toSorted((a, b) => a - b);
	const xs = lines(holes.flatMap(({ x }) => x));
	const zs = lines(holes.flatMap(({ z }) => z));
	const geometry = sheet(
		zs.length,
		xs.length,
		(r, k) => [xs[k]!, zs[r]!],
		land,
		{},
	);
	const own = geometry.getIndex()!.array;
	const left: number[] = [];
	for (let i = 0; i < own.length; i += 6) {
		// (Two triangles for each cell, one after the other.)
		const cell = own[i]!;
		const [r, k] = [Math.floor(cell / xs.length), cell % xs.length];
		const x = (xs[k]! + xs[k + 1]!) / 2;
		const z = (zs[r]! + zs[r + 1]!) / 2;
		if (
			!holes.some(
				(it) => x > it.x[0] && x < it.x[1] && z > it.z[0] && z < it.z[1],
			)
		)
			left.push(...own.slice(i, i + 6));
	}
	geometry.setIndex(left);
	return geometry;
}
/** So far below that lies what goes on around it, where both are. */
export const sunk = (x: number, z: number) =>
	Math.max(Math.abs(x), Math.abs(z)) < NEAR ? 0.7 : 0;

/** The face of the water, out to the horizon: only where there is water under it. `sea`: whether it is that, or a lake (../../parts/waters/open.ts). */
export function waterGeometry(land: Land, high: number, sea: boolean) {
	const [around, rings] = [240, 110];
	const wide = around + 1;
	const position = new Float32Array(wide * rings * 3);
	const depth = new Float32Array(wide * rings);
	const index: number[] = [];
	for (let r = 0; r < rings; r++)
		for (let k = 0; k <= around; k++) {
			const i = r * wide + k;
			const off = 4 * 1.075 ** r;
			const turn = (k / around) * 2 * Math.PI;
			const [x, z] = [Math.cos(turn) * off, Math.sin(turn) * off];
			position.set([x, high, z], i * 3);
			depth[i] = high - land.at(x, z);
			if (!r || !k) continue;
			const [a, b, c] = [i - wide - 1, i - wide, i - 1];
			if (Math.max(depth[a]!, depth[b]!, depth[c]!, depth[i]!) > -0.5)
				index.push(a, b, c, b, i, c);
		}
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new BufferAttribute(position, 3));
	geometry.setAttribute("aDepth", new BufferAttribute(depth, 1));
	geometry.setAttribute(
		"aSea",
		new BufferAttribute(new Float32Array(depth.length).fill(sea ? 1 : 0), 1),
	);
	geometry.setIndex(index);
	return geometry;
}
