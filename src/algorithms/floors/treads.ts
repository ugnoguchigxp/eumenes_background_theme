/**
 * What feet do to soft ground, after Sumner, O'Brien and Hodgins (1999): they press it down, give some of it to the sides, and
 * what is too steep slides. It is worked out once for one foot, as a stamp; each step is that stamp again. Where two
 * lie one over the other the deeper counts, so they come out the same in whatever order they are put.
 */
import { mix, clamp } from "../vector";
import { noise2 } from "../value-noise";
import type { Grid } from "./water";

type Yields = {
	/** How much of what is pressed out goes to the sides, and is not pressed together. */
	aside: number;
	/** How steep it stays within the print, and round it, in radians. */
	inside: number;
	outside: number;
	/** How much of its depth a foot goes in. */
	sinks: number;
};
export const yields = {
	snow: { aside: 0.06, inside: 1.12, outside: 0.7, sinks: 0.62 },
	sand: { aside: 0.3, inside: 0.8, outside: 0.436, sinks: 0.9 },
	mud: { aside: 0.41, inside: 1.2, outside: 0.9, sinks: 0.9 },
} as const satisfies Record<string, Yields>;
export type Soft = keyof typeof yields;

/** Less than 0 within a shoe's sole, about metres: `aside` to its outer side, `along` to its toes. */
export function soleAt(aside: number, along: number) {
	const ball = Math.hypot((aside - 0.008) / 0.05, (along - 0.055) / 0.092) - 1;
	const heel = Math.hypot(aside / 0.036, (along + 0.092) / 0.045) - 1;
	const waist = Math.max(
		Math.abs(aside) / 0.03 - 1,
		Math.abs(along + 0.04) / 0.06 - 1,
	);
	return Math.min(ball, heel, waist) * 0.045;
}

/** Metres from the middle of a stamp to its edges. */
export const REACH = 0.26;
/** One print: how high the ground is there afterwards, over where it was, at so many cells a side. */
export type Stamp = { cells: number; height: Float32Array<ArrayBuffer> };
const known = new Map<string, Stamp>();

/** The print of a right foot that goes `deep` metres in. */
export function printOf(soft: Soft, deep: number, cells = 64): Stamp {
	const key = `${soft} ${deep.toFixed(3)} ${cells}`;
	const old = known.get(key);
	if (old) return old;
	const { aside, inside, outside } = yields[soft];
	const cell = (2 * REACH) / cells;
	const height = new Float32Array(cells * cells);
	const pressed = new Uint8Array(cells * cells);
	const at = (i: number) => (i + 0.5) * cell - REACH;
	const near: number[] = [];
	let gone = 0;
	for (let j = 0; j < cells; j++)
		for (let i = 0; i < cells; i++) {
			const far = soleAt(at(i), at(j));
			const k = j * cells + i;
			if (far < 0) {
				height[k] = -deep + 0.03 * deep * noise2(i * 0.6, j * 0.6, 5);
				pressed[k] = 1;
				gone -= height[k]!;
			} else if (far < 0.014) near.push(k);
		}
	for (const k of near) height[k]! += (aside * gone) / near.length;
	slide(height, cells, (k) => Math.tan(pressed[k] ? inside : outside) * cell);
	smooth(height, cells);
	// (What little has slid as far as the edge must not end there as a step.)
	for (let j = 0; j < cells; j++)
		for (let i = 0; i < cells; i++) {
			const off = Math.max(Math.abs(at(i)), Math.abs(at(j))) / REACH;
			height[j * cells + i]! *= clamp((1 - off) / 0.15);
		}
	const own = { cells, height };
	if (known.size > 40) known.delete(known.keys().next().value!);
	known.set(key, own);
	return own;
}

/** Lets whatever is steeper than it stays give way, until nothing is: `stays` is how much higher the next cell may be than one. */
function slide(
	height: Float32Array<ArrayBuffer>,
	cells: number,
	stays: (k: number) => number,
) {
	const most = Float32Array.from(height, (_, k) => stays(k));
	// (All eight round it: with four alone a print comes out with corners.)
	const round = [
		1,
		-1,
		cells,
		-cells,
		cells + 1,
		cells - 1,
		1 - cells,
		-1 - cells,
	];
	const [over, enough] = [new Float32Array(8), most[0]! * 0.02];
	for (let turn = 0; turn < 120; turn++) {
		let steep = false;
		for (let j = 1; j < cells - 1; j++)
			for (let k = j * cells + 1; k < (j + 1) * cells - 1; k++) {
				const own = height[k]!;
				let [worst, sum] = [0, 0];
				for (let n = 0; n < 8; n++) {
					const next = k + round[n]!;
					const more =
						own - height[next]! - most[next]! * (n < 4 ? 1 : Math.SQRT2);
					over[n] = more > 0 ? more : 0;
					if (more <= 0) continue;
					sum += more;
					if (more > worst) worst = more;
				}
				if (worst < enough) continue;
				steep = true;
				const give = 0.35 * worst;
				height[k] = own - give;
				for (let n = 0; n < 8; n++)
					if (over[n]!) height[k + round[n]!]! += (give * over[n]!) / sum;
			}
		if (!steep) break;
	}
}

/** Takes off what is finer than a cell or two, so that no edge shows how fine it was worked out. */
function smooth(height: Float32Array<ArrayBuffer>, cells: number) {
	for (const by of [1, cells]) {
		const was = height.slice();
		for (let k = by; k < was.length - by; k++)
			height[k] = was[k]! / 2 + (was[k - by]! + was[k + by]!) / 4;
	}
}

/** Where a foot comes down: its middle, the way that its toes point (0: to +z, and on to +x), and whether it is the left one. */
export type Step = { x: number; z: number; turn: number; left: boolean };
/**
 * What steps leave on a field of so many cells, one step after the other: the deeper print stays where two meet, so it is the
 * same whichever came first. `soft` ground gives way by `deep` metres.
 */
export function treading(
	{ nx, nz, cell }: Pick<Grid, "nx" | "nz" | "cell">,
	soft: Soft,
	deep: number,
) {
	const { cells, height: print } = printOf(soft, deep * yields[soft].sinks);
	const down = new Float32Array(nx * nz);
	const up = new Float32Array(nx * nz);
	const reach = Math.ceil((REACH * Math.SQRT2) / cell);
	const read = (a: number, b: number) => {
		const [p, q] = [
			(a / REACH + 1) * 0.5 * cells - 0.5,
			(b / REACH + 1) * 0.5 * cells - 0.5,
		];
		const [i, j] = [Math.floor(p), Math.floor(q)];
		if (i < 0 || j < 0 || i > cells - 2 || j > cells - 2) return 0;
		const k = j * cells + i;
		return mix(
			mix(print[k]!, print[k + 1]!, p - i),
			mix(print[k + cells]!, print[k + cells + 1]!, p - i),
			q - j,
		);
	};
	return {
		/** `changed` is told of each cell round there. */
		step({ x, z, turn, left }: Step, changed?: (cell: number) => void) {
			const [c, s] = [Math.cos(turn), Math.sin(turn)];
			const [ci, cj] = [x / cell + nx / 2, z / cell + nz / 2].map(
				Math.floor,
			) as [number, number];
			for (let j = Math.max(0, cj - reach); j < Math.min(nz, cj + reach); j++)
				for (
					let i = Math.max(0, ci - reach);
					i < Math.min(nx, ci + reach);
					i++
				) {
					const [dx, dz] = [
						(i + 0.5 - nx / 2) * cell - x,
						(j + 0.5 - nz / 2) * cell - z,
					];
					const own = read(
						(c * dx - s * dz) * (left ? 1 : -1),
						s * dx + c * dz,
					);
					const k = j * nx + i;
					if (own < 0) down[k] = Math.min(down[k]!, own);
					else up[k] = Math.max(up[k]!, own);
					changed?.(k);
				}
		},
		/** Metres that a cell lies higher than before anybody came, or less than 0: what one foot heaped up another has pressed down. */
		at: (k: number) =>
			down[k]! + up[k]! * clamp(1 + down[k]! / (0.2 * deep + 1e-4)),
	};
}
/** Treads all these steps into a ground. */
export function trodden(
	ground: Grid,
	steps: readonly Step[],
	soft: Soft,
	deep: number,
): Grid {
	const { step, at } = treading(ground, soft, deep);
	for (const one of steps) step(one);
	return { ...ground, height: ground.height.map((h, k) => h + at(k)) };
}
/** Somebody has gone from one place to another. */
export function walked(
	[ax, az]: readonly [number, number],
	[bx, bz]: readonly [number, number],
	chance: () => number,
): Step[] {
	const far = Math.hypot(bx - ax, bz - az);
	const turn = Math.atan2(bx - ax, bz - az);
	const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
	return Array.from({ length: Math.floor(far / 0.34) }, (_, i) => {
		const left = i % 2 === 0;
		// (Their left is on the side of +x for whoever looks to +z.)
		const aside = (left ? 0.075 : -0.075) + (chance() - 0.5) * 0.02;
		const on = (i + 0.5) * 0.34 + (chance() - 0.5) * 0.04;
		return {
			x: ax + sin * on + cos * aside,
			z: az + cos * on - sin * aside,
			turn: turn + (left ? 0.1 : -0.1) + (chance() - 0.5) * 0.08,
			left,
		};
	});
}
