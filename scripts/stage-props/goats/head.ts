/** What a goat has on its head: horns that go back, a beard, a lock on its brow, nostrils and a mouth. */
import { BONE_INDEX } from "../../animals/rig";
import type { Body } from "./body";
import {
	add,
	type Held,
	onSkin,
	type P3,
	Shape,
	type Skin,
	sub,
	unit,
} from "./shape";

const HORN: readonly [P3, P3] = [
	[0.33, 0.28, 0.23],
	[0.63, 0.55, 0.44],
];
const INK: P3 = [0.2, 0.16, 0.15];
/** Hair is of the colour of its coat, and so much of that. */
const grey = (it: number): P3 => [it, it, it];
const mixed = (a: P3, b: P3, t: number) =>
	a.map((it, i) => it + (b[i]! - it) * t) as unknown as P3;
const head = BONE_INDEX.head;
const only = (bone: number) => (): Held => [[bone, 1]];

export function horned(shape: Shape, { placed }: Body) {
	for (const side of [1, -1]) {
		const line = Array.from({ length: 27 }, (_, i): P3 => {
			const t = i / 26;
			const a = 0.12 + 2.05 * t;
			const round = 0.2 + 0.035 * t;
			return placed([
				side * (0.035 + 0.02 * t + 0.115 * t ** 1.7),
				1.045 + round * (Math.sin(a) - Math.sin(0.12)),
				1.105 - round * (Math.cos(0.12) - Math.cos(a)),
			]);
		});
		const ridge = (t: number) =>
			Math.max(0, Math.cos(2 * Math.PI * 9 * t)) ** 2;
		shape.rod(line, {
			sides: 7,
			flat: 0.74,
			side: [0, 0, 1],
			thick: (t) => 0.039 * (1 - t) ** 0.62 * (1 + 0.13 * ridge(t)) + 0.0025,
			rgb: (t) => mixed(mixed(...HORN, t ** 0.8), HORN[1], 0.45 * ridge(t)),
			held: only(head),
		});
	}
}

/** Its beard. The last two: the bones that it hangs on, one below the other. */
export function bearded(
	shape: Shape,
	{ placed }: Body,
	[upper, lower]: readonly [number, number],
) {
	const chin = placed([0, 0.9, 1.255], BONE_INDEX.jaw);
	const long = 0.27;
	// (How far aside and on each lock begins, how long and how broad it is, and to which side it waves.)
	for (const [x, z, much, broad, waves] of [
		[0, 0, 1, 1, 0.012],
		[0.019, 0.004, 0.82, 0.86, 0.016],
		[-0.019, 0.004, 0.88, 0.9, -0.013],
		[0.024, -0.034, 0.64, 0.8, -0.012],
		[-0.024, -0.034, 0.58, 0.84, 0.012],
		[0.008, 0.017, 0.6, 0.6, 0.014],
		[-0.007, -0.02, 0.92, 0.8, -0.016],
	] as const) {
		const from = add(chin, [x, 0.03, z]);
		const line = Array.from({ length: 7 }, (_, i): P3 => {
			const t = i / 6;
			return add(from, [
				x * 0.35 * t + waves * Math.sin(4.4 * t),
				-long * much * t,
				0.03 * Math.sin(Math.PI * t) - 0.03 * t * t + z * 0.4 * t,
			]);
		});
		shape.rod(line, {
			sides: 5,
			flat: 0.7,
			thick: (t) =>
				0.03 * broad * (1 - t ** 2.6) * (0.62 + 1.5 * t * (1 - t)) + 0.001,
			rgb: (t) => grey(0.56 + 0.4 * t),
			held: (t) => {
				const down = Math.min(1, Math.max(0, (t * much - 0.2) / 0.5));
				return [
					[upper, 1 - down],
					[lower, down],
				];
			},
		});
	}
	return {
		upper: chin,
		lower: add(chin, [0, -long * 0.45, -0.012]),
	};
}

/** Locks that hang from between its horns over its brow. */
export function browed(shape: Shape, { placed }: Body) {
	for (const [x, long, aside] of [
		[0, 0.105, 0],
		[0.017, 0.085, 0.022],
		[-0.017, 0.09, -0.026],
		[0.006, 0.07, 0.012],
	] as const) {
		const line = Array.from({ length: 6 }, (_, i): P3 => {
			const t = i / 5;
			return placed([
				x + aside * t,
				1.086 + 0.03 * Math.sin(Math.PI * Math.min(1, t * 1.25)) - 0.022 * t,
				1.092 + long * t,
			]);
		});
		shape.rod(line, {
			sides: 5,
			flat: 0.6,
			thick: (t) => 0.019 * (1 - t ** 1.6) + 0.001,
			rgb: (t) => grey(0.7 + 0.25 * t),
			held: only(head),
		});
	}
}

/** `skin`: the head as it is held. */
export function faced(shape: Shape, { placed, middleAt }: Body, skin: Skin) {
	const on = (from: P3, to: P3, off: number) => {
		const [a, b] = [placed(from), placed(to)];
		const way = unit(sub(b, a));
		const found = onSkin(skin, a, way);
		if (!found) throw new Error("the muzzle ends before that");
		return add(found.at, way, off);
	};
	for (const side of [1, -1]) {
		// A nostril: a slit that is broad within and goes up and out.
		const places = [
			[0.17, 0.3, 0.01],
			[0.34, 0.42, 0.016],
			[0.56, 0.5, 0.013],
			[0.76, 0.46, 0.006],
		] as const;
		const middle: P3 = [0, middleAt(1.3), 1.27];
		const rim = [
			...places.map(([x, y, wide]) => [x, y + wide * 9] as const),
			...places.map(([x, y, wide]) => [x, y - wide * 9] as const).toReversed(),
		].map(([x, y]) =>
			shape.corner(
				on(middle, add(middle, [side * x, y, 1]), 0.0035),
				INK,
				only(head)(),
			),
		);
		const n = rim.length;
		for (let i = 0; i < n / 2 - 1; i++) {
			const quad = [rim[i]!, rim[n - 1 - i]!, rim[n - 2 - i]!, rim[i + 1]!];
			shape.face(...(side > 0 ? quad : quad.toReversed()));
		}
	}
	// Its mouth, from the one side round to the other, that goes up a little at its ends.
	const line = Array.from({ length: 23 }, (_, i): P3 => {
		const s = i / 11 - 1;
		const back = Math.abs(s);
		const z = 1.3 - 0.075 * back ** 1.7;
		const middle: P3 = [0, middleAt(z), z];
		const turn = Math.min(1, back * 2.4) * (Math.PI / 2);
		const down = -0.52 - 0.06 * back;
		return on(
			middle,
			add(middle, [Math.sign(s) * Math.sin(turn), down, Math.cos(turn)]),
			0.0006,
		);
	});
	shape.rod(line, {
		sides: 4,
		thick: (t) => 0.0019 * Math.sin(Math.PI * (0.08 + 0.84 * t)) ** 0.5,
		rgb: () => INK,
		held: only(head),
	});
}
