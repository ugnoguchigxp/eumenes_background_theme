/**
 * Puts shapes into piles (../parts/household/pile.ts) in the stage's own metres: boards, sheets cut fine enough
 * to carry their shade, and what the works of builders (../algorithms/works) turn and bend.
 */
import { works, meshOf, type Works } from "../algorithms/works";
import { boardOf, createPile, type Part } from "../parts/household/pile";

export type V = readonly [x: number, y: number, z: number];
export type Box = { low: V; high: V };

const SAME = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
/** Which axis the grain of a board runs along. */
export type Along = 0 | 1 | 2;

/** A pile of these stuffs, by the numbers that they go by; `chance` tells one piece of wood from another. */
export function createHeap<Stuff extends string>(
	stuffNumber: Readonly<Record<Stuff, number>>,
	chance: () => number,
) {
	const pile = createPile();
	const add = (part: Omit<Part, "names">) =>
		pile.add(part, { to: SAME, own: Math.floor(chance() * 128) });
	/** A board between two corners, in metres, its edges broken by `edge`; its grain along the longest side. */
	function board(
		stuff: Stuff,
		low: V,
		high: V,
		{ edge = 0.008, along }: { edge?: number; along?: Along } = {},
	) {
		const sides = [0, 1, 2].map((k) => high[k]! - low[k]!);
		const mm = (v: V) => v.map((c) => c * 1000) as unknown as V;
		add(
			boardOf(
				stuffNumber[stuff],
				mm(low),
				mm(high),
				edge * 1000,
				along ?? (sides.indexOf(Math.max(...sides)) as Along),
			),
		);
	}
	/** A flat sheet from `at`, `u` along and `v` up its face, in cells no larger than `cell`; it faces `u` × `v`. */
	function sheet(stuff: Stuff, at: V, u: V, v: V, cell = 0.2) {
		const [wide, high] = [Math.hypot(...u), Math.hypot(...v)];
		const [m, n] = [wide, high].map((s) =>
			Math.max(1, Math.ceil(s / cell)),
		) as [number, number];
		const out = [
			u[1] * v[2] - u[2] * v[1],
			u[2] * v[0] - u[0] * v[2],
			u[0] * v[1] - u[1] * v[0],
		];
		const long = Math.hypot(...out);
		const position: number[] = [];
		const normal: number[] = [];
		const on: number[] = [];
		const index: number[] = [];
		for (let j = 0; j <= n; j++)
			for (let i = 0; i <= m; i++) {
				const [s, t] = [i / m, j / n];
				position.push(...[0, 1, 2].map((k) => at[k]! + u[k]! * s + v[k]! * t));
				normal.push(out[0]! / long, out[1]! / long, out[2]! / long);
				on.push(s * wide * 1000, t * high * 1000, 0);
				if (i === m || j === n) continue;
				const a = j * (m + 1) + i;
				const b = a + m + 1;
				index.push(a, a + 1, b + 1, a, b + 1, b);
			}
		add({
			stuff: stuffNumber[stuff],
			position: Float32Array.from(position),
			normal: Float32Array.from(normal),
			on: Float32Array.from(on),
			index: Uint32Array.from(index),
		});
	}
	/** What `make` puts into the box of the works, all of one stuff. */
	function work(stuff: Stuff, make: (out: Works) => void) {
		const out = works();
		make(out);
		const { position, normal, index, extra } = meshOf(out);
		const grain = extra.grain!.data;
		const on = new Float32Array(position.length);
		for (let i = 0; i < position.length / 3; i++) {
			on[i * 3] = grain[i * 2]! * 1000;
			on[i * 3 + 1] = grain[i * 2 + 1]! * 1000;
		}
		add({ stuff: stuffNumber[stuff], position, normal, on, index });
	}
	return { board, sheet, work, add: pile.add, heap: pile.heap };
}
export type Heaped<Stuff extends string> = ReturnType<typeof createHeap<Stuff>>;

/** Where a ray from `o` along `d` first enters a box, if it does before `reach`. */
function enters(o: V, d: V, { low, high }: Box, reach: number) {
	let [near, far] = [0, reach];
	for (let k = 0; k < 3; k++) {
		if (Math.abs(d[k]!) < 1e-9) {
			if (o[k]! < low[k]! || o[k]! > high[k]!) return false;
			continue;
		}
		const [a, b] = [(low[k]! - o[k]!) / d[k]!, (high[k]! - o[k]!) / d[k]!];
		near = Math.max(near, Math.min(a, b));
		far = Math.min(far, Math.max(a, b));
		if (near > far) return false;
	}
	return true;
}

/** So far a thing takes light away from a face, and so many ways are looked. */
const REACH = 0.7;
const WAYS = Array.from({ length: 40 }, (_, i) => {
	const up = Math.sqrt((i + 0.5) / 40);
	const round = i * Math.PI * (3 - Math.sqrt(5));
	const out = Math.sqrt(1 - up * up);
	return [out * Math.cos(round), out * Math.sin(round), up] as const;
});

/**
 * Puts into the corners of a heap how much of the light from all round comes to them past the `solids`: where the
 * pile keeps how much a corner moves in the wind, which nothing in a house does.
 */
export function shaded(
	{ position, normal }: { position: Float32Array; normal: Int8Array },
	solids: readonly Box[],
) {
	for (let i = 0; i < position.length / 3; i++) {
		const n = [0, 1, 2].map((k) => normal[i * 4 + k]! / 127) as unknown as V;
		const at = [0, 1, 2].map(
			(k) => position[i * 3 + k]! + n[k]! * 0.015,
		) as unknown as V;
		const near = solids.filter(({ low, high }) =>
			[0, 1, 2].every(
				(k) => at[k]! > low[k]! - REACH && at[k]! < high[k]! + REACH,
			),
		);
		let open = 1;
		if (near.length) {
			const a =
				Math.abs(n[1]) < 0.9 ? ([0, 1, 0] as const) : ([1, 0, 0] as const);
			const u = [
				a[1] * n[2] - a[2] * n[1],
				a[2] * n[0] - a[0] * n[2],
				a[0] * n[1] - a[1] * n[0],
			];
			const long = Math.hypot(...u);
			const [ux, uy, uz] = u.map((c) => c / long) as [number, number, number];
			const w = [
				n[1] * uz - n[2] * uy,
				n[2] * ux - n[0] * uz,
				n[0] * uy - n[1] * ux,
			] as const;
			let hit = 0;
			for (const [x, y, z] of WAYS) {
				const d: V = [
					ux * x + w[0] * y + n[0] * z,
					uy * x + w[1] * y + n[1] * z,
					uz * x + w[2] * y + n[2] * z,
				];
				if (near.some((box) => enters(at, d, box, REACH))) hit++;
			}
			open = 1 - hit / WAYS.length;
		}
		normal[i * 4 + 3] = Math.round(127 * open);
	}
}
