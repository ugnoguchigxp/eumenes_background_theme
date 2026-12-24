import { noise2 } from "../value-noise";
import { mix, smooth, type V } from "../vector";

/** Shrubs kept in shape with shears: their faces, by the court's own axes. */
export type Clipped = { places: V[]; index: number[] };
/** One clipped round: its middle, how broad it is along the veranda and away from it, how high, and what it stands on. */
export type Bush = {
	right: number;
	away: number;
	wide: number;
	deep: number;
	high: number;
	ground: number;
};
export const nothing = (): Clipped => ({ places: [], index: [] });

/** Rows of so many corners each, one after the other: `round`, the last of each is its first again. */
function woven(out: Clipped, rows: readonly V[][], round = false) {
	const from = out.places.length;
	const wide = rows[0]!.length;
	for (const row of rows) for (const place of row) out.places.push(place);
	for (let j = 0; j < rows.length - 1; j++)
		for (let i = 0; i < (round ? wide : wide - 1); i++) {
			const next = (i + 1) % wide;
			const [a, b, c, d] = [
				from + j * wide + i,
				from + j * wide + next,
				from + (j + 1) * wide + i,
				from + (j + 1) * wide + next,
			];
			out.index.push(a, c, b, b, c, d);
		}
}
/** No two years' growth is cut quite even. */
const uneven = (u: number, v: number, seed: number) =>
	0.09 * (noise2(u * 0.7, v * 0.7, seed) - 0.5) +
	0.05 * (noise2(u * 2.6, v * 2.6, seed + 5) - 0.5);

/** Metres from one row of corners to the next. */
const STEP = 0.24;
/** A hedge from `a` to `b`, `high` and `thick`, its shoulders and its ends rounded. */
export function hedge(
	out: Clipped,
	a: readonly [number, number],
	b: readonly [number, number],
	{ high, thick }: { high: number; thick: number },
	seed: number,
) {
	const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
	const [dx, dy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
	const many = Math.ceil(long / STEP);
	const half = thick / 2;
	const up = Math.ceil(high / 0.3);
	/** Its outline across: out to the side, and up. */
	const outline: (readonly [number, number])[] = [
		...Array.from(
			{ length: up },
			(_, k) => [-half, (k / up) * (high - 0.2) - 0.1] as const,
		),
		[-half, high - 0.2],
		[-half * 0.86, high - 0.05],
		[-half * 0.5, high],
		[0, high + 0.01],
		[half * 0.5, high],
		[half * 0.86, high - 0.05],
		[half, high - 0.2],
		[half, high * 0.5],
		[half, -0.1],
	];
	const rows: V[][] = [];
	for (let k = 0; k <= many; k++) {
		const l = (long * k) / many;
		const end = Math.min(l, long - l);
		// (It draws in to a point there: closed, and round.)
		const draws = Math.sqrt(1 - (1 - smooth(-0.001, 0.45, end)) ** 2);
		rows.push(
			outline.map(([w, h]) => {
				const off = uneven(l + w, h + w * 0.7, seed);
				const [out_, tall] = [
					(w + Math.sign(w) * off) * mix(0.02, 1, draws),
					(h + (h > high * 0.6 ? off : 0)) * mix(0.93, 1, draws),
				];
				return [a[0] + dx * l - dy * out_, tall, a[1] + dy * l + dx * out_];
			}),
		);
	}
	woven(out, rows);
}

/** A round one, flatter at its top than a ball. */
export function rounded(out: Clipped, bush: Bush, seed: number) {
	const { right, away, wide, deep, high, ground } = bush;
	const around = 22;
	const rows: V[][] = [];
	for (let j = 0; j <= 9; j++) {
		const lift = (j / 9) * (Math.PI / 2);
		const [w, h] = [Math.cos(lift) ** 0.72, Math.sin(lift) ** 0.9];
		rows.push(
			Array.from({ length: around }, (_, i) => {
				const turn = (-i / around) * Math.PI * 2;
				const [c, s] = [Math.cos(turn), Math.sin(turn)];
				const off = 1 + uneven(c * 2 + right, s * 2 + j * 0.4, seed);
				return [
					right + (c * w * wide * off) / 2,
					ground - 0.12 + (high + 0.12) * h * off,
					away + (s * w * deep * off) / 2,
				];
			}),
		);
	}
	woven(out, rows, true);
}
