/** The skin of a horse: its net, and which bones have each corner of it. */
import type { Mesh } from "../mesh";
import type { Measures } from "./build";
import { type Form, formOf } from "./form";
import { fieldOf, heldAt, netted, places } from "./nets";
import { bones, type Skeleton } from "./skeleton";

/** A mesh that bones move: of each corner the four that have the most of it, and how much. */
export type Skinned = Mesh & {
	joints: Uint16Array<ArrayBuffer>;
	weights: Float32Array<ArrayBuffer>;
};
const numbers = new Map<string, number>(bones.map(({ name }, i) => [name, i]));
export const numberOf = (bone: string) => {
	const own = numbers.get(bone);
	if (own === undefined) throw new Error(`no such bone: ${bone}`);
	return own;
};
export const named = (bone: string, side: "L" | "R") =>
	numbers.has(bone) ? bone : `${bone}${side}`;

/** How often what a corner has of its bones is evened out with those next to it. */
const EVENED = 7;

/** The body of a horse as what lies on it goes by it: how far off a place is, and whose bones have it. */
export type Flesh = {
	far(x: number, y: number, z: number): number;
	held(x: number, y: number, z: number): Map<string, number>;
	form: Form;
};
export function fleshOf(m: Measures, skeleton: Skeleton): Flesh {
	const form = formOf(m, skeleton);
	return {
		form,
		far: fieldOf(form),
		held: (x, y, z) =>
			new Map(
				[...heldAt(form, x, y, z)].map(([bone, much]) => [
					named(bone, x >= 0 ? "L" : "R"),
					much,
				]),
			),
	};
}
/** The four bones that have the most of a corner, and how much. */
export function fourOf(held: ReadonlyMap<string, number>) {
	const own = [...held].toSorted((p, q) => q[1] - p[1]).slice(0, 4);
	const sum = own.reduce((s, [, w]) => s + w, 0) || 1;
	return {
		joints: Array.from({ length: 4 }, (_, k) =>
			own[k] ? numberOf(own[k][0]) : 0,
		),
		weights: Array.from({ length: 4 }, (_, k) => (own[k]?.[1] ?? 0) / sum),
	};
}

/** `fine`: how close its corners lie, 1 being usual; more is finer. */
export function skinOf(
	m: Measures,
	skeleton: Skeleton,
	{ far, form }: Flesh,
	fine = 1,
): Skinned {
	const H = m.high;
	const { head } = skeleton;
	const chin = head.at[1] - 0.98 * head.long;
	const [close, usual] = [0.0088 * H, 0.0155 * H].map((it) => it / fine) as [
		number,
		number,
	];
	const near = (y: number, z: number) => y > chin && z > head.at[2] - 0.14 * H;
	const net = netted(far, [
		places(0, 0.27 * H, (x) => (x < 0.075 * H ? close : usual)),
		places(-0.02 * H, head.at[1] + 0.12 * H, (y) =>
			y < 0.075 * H ? close : near(y, Infinity) ? close : usual,
		),
		places(-0.72 * H, head.at[2] + head.long, (z) =>
			near(Infinity, z) ? close : usual,
		),
	]);
	const { position, normal, index, half, other } = net;
	const all: Map<string, number>[] = [];
	for (let i = 0; i < half; i++) {
		const held = heldAt(
			form,
			position[i * 3]!,
			position[i * 3 + 1]!,
			position[i * 3 + 2]!,
		);
		const on = (side: "L" | "R") =>
			new Map([...held].map(([bone, much]) => [named(bone, side), much]));
		const left = on("L");
		if (other[i] !== i) {
			all[i] = left;
			all[other[i]!] = on("R");
			continue;
		}
		// (In the middle both sides have as much of it.)
		const both = new Map<string, number>();
		for (const side of [left, on("R")])
			for (const [bone, much] of side)
				both.set(bone, (both.get(bone) ?? 0) + much / 2);
		all[i] = both;
	}
	const next = nextTo(position.length / 3, index);
	return {
		position,
		normal: calmed(normal, next),
		index,
		extra: {},
		...evened(all, next),
	};
}

/** Which corners are next to each. */
function nextTo(many: number, index: Uint32Array) {
	const next: Set<number>[] = Array.from({ length: many }, () => new Set());
	for (let i = 0; i < index.length; i += 3)
		for (let k = 0; k < 3; k++) {
			const [a, b] = [index[i + k]!, index[i + ((k + 1) % 3)]!];
			next[a]!.add(b);
			next[b]!.add(a);
		}
	return next;
}
/** Which way it looks, evened out: light in two steps shows each unevenness of that. */
function calmed(
	normal: Float32Array<ArrayBuffer>,
	next: readonly Set<number>[],
) {
	let now = normal;
	for (let round = 0; round < 4; round++) {
		const then = new Float32Array(now.length);
		next.forEach((own, i) => {
			let [x, y, z] = [0, 0, 0];
			for (const j of own) {
				x += now[j * 3]!;
				y += now[j * 3 + 1]!;
				z += now[j * 3 + 2]!;
			}
			const much = 1 / (own.size || 1);
			x = now[i * 3]! + x * much;
			y = now[i * 3 + 1]! + y * much;
			z = now[i * 3 + 2]! + z * much;
			const long = Math.hypot(x, y, z) || 1;
			then.set([x / long, y / long, z / long], i * 3);
		});
		now = then;
	}
	return now;
}

function evened(all: Map<string, number>[], next: readonly Set<number>[]) {
	const many = all.length;
	const wide = bones.length;
	let now = new Float32Array(many * wide);
	all.forEach((held, i) => {
		for (const [bone, much] of held) now[i * wide + numberOf(bone)] = much;
	});
	for (let round = 0; round < EVENED; round++) {
		const then = new Float32Array(now.length);
		for (let i = 0; i < many; i++) {
			const own = next[i]!;
			for (let b = 0; b < wide; b++) {
				let sum = 0;
				for (const j of own) sum += now[j * wide + b]!;
				then[i * wide + b] =
					0.5 * now[i * wide + b]! + (0.5 * sum) / (own.size || 1);
			}
		}
		now = then;
	}
	const joints = new Uint16Array(many * 4);
	const weights = new Float32Array(many * 4);
	for (let i = 0; i < many; i++) {
		const own = Array.from(now.subarray(i * wide, (i + 1) * wide), (w, b) => ({
			w,
			b,
		}))
			.filter(({ w }) => w > 0.002)
			.toSorted((p, q) => q.w - p.w)
			.slice(0, 4);
		const sum = own.reduce((s, { w }) => s + w, 0) || 1;
		own.forEach(({ w, b }, k) => {
			joints[i * 4 + k] = b;
			weights[i * 4 + k] = w / sum;
		});
	}
	return { joints, weights };
}
