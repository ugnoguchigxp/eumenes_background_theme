/**
 * What colour a floor is at a place, as ../../parts/floors/glsl.ts draws it, but for its grain, its pile and its water: for
 * whoever has nothing but a picture to put on it.
 */
import { hash2 } from "../value-noise";
import { layings, tableOf } from "./laying";
import { colourIn } from "./plans";
import { type Laid, type Surface, tones } from "./surface";

/** Which of the eight colours it is of, and how much lighter than that. */
export type Seen = readonly [tone: number, light: number];
type Piece = {
	id: readonly [number, number];
	wide: number;
	high: number;
	/** Metres to its edge, and to the nearer of its long sides. */
	edge: number;
	side: number;
};

/** What a floor laid as that is made of there. */
function piecesOf(laid: Laid): (x: number, z: number) => Piece {
	const [u, v] = laid.unit;
	const [c, s] = [Math.cos(laid.turned ?? 0), Math.sin(laid.turned ?? 0)];
	const [fromX, fromZ] = laid.from ?? [0, 0];
	const bow = laid.bows ?? 0;
	const turned = (x: number, z: number) => {
		const [a, b] = [x - fromX, z - fromZ];
		const [p, q] = [c * a + s * b, c * b - s * a];
		if (!bow) return [p, q, Infinity] as const;
		const [round, column] = [bow * 0.78, Math.floor(p / bow)];
		const off = p - (column + 0.5) * bow;
		const up = Math.sqrt(round * round - off * off);
		return [
			Math.atan2(off, up) * round + column * 41 * u,
			q + up,
			bow / 2 - Math.abs(off),
		] as const;
	};
	if (laid.by !== "points") {
		const { across, rows, shear } = layings[laid.by];
		const table = tableOf(layings[laid.by]);
		return (x, z) => {
			const [p, q, end] = turned(x, z);
			const b = q / v;
			const row = Math.floor(b);
			const a = p / u + (laid.slides ? hash2(row, 3, 9) * laid.slides : 0);
			const turn = Math.floor(row / rows);
			const i = Math.floor(a) - turn * shear;
			const k =
				((row - turn * rows) * across + i - Math.floor(i / across) * across) *
				4;
			const id = [Math.floor(a) - table[k]!, row - table[k + 1]!] as const;
			const [wide, high] = [table[k + 2]! * u, table[k + 3]! * v];
			const [offA, offB] = [
				wide / 2 - Math.abs((a - id[0]) * u - wide / 2),
				high / 2 - Math.abs((b - id[1]) * v - high / 2),
			];
			return {
				id,
				wide,
				high,
				edge: Math.min(offA, offB, end),
				side: high > wide ? offA : offB,
			};
		};
	}
	const loose = laid.loose ?? 0;
	const odd = (r: number) => 0.5 * (((r % 2) + 2) % 2);
	const point = (i: number, r: number) => [
		i + odd(r) + 0.5 + loose * (hash2(i, r, 1) - 0.5),
		r + 0.5 + loose * (hash2(i, r, 2) - 0.5),
	];
	return (x, z) => {
		const [p, q, end] = turned(x, z);
		const [a, b] = [p / u, q / v];
		const row = Math.floor(b);
		const near = [];
		for (let r = row - 2; r <= row + 2; r++)
			for (let i = -2; i <= 2; i++) {
				const id = [Math.floor(a - odd(r)) + i, r] as const;
				const [px, pz] = point(...id) as [number, number];
				near.push({ id, x: (px - a) * u, z: (pz - b) * v });
			}
		const its = near.reduce((best, one) =>
			Math.hypot(one.x, one.z) < Math.hypot(best.x, best.z) ? one : best,
		);
		let edge = Infinity;
		for (const one of near) {
			if (one === its) continue;
			const [dx, dz] = [one.x - its.x, one.z - its.z];
			edge = Math.min(
				edge,
				((one.x + its.x) * dx + (one.z + its.z) * dz) / 2 / Math.hypot(dx, dz),
			);
		}
		const rounded = Math.min(
			edge,
			0.49 * Math.min(u, v) - Math.hypot(its.x, its.z),
		);
		edge += (rounded - edge) * (laid.rounded ?? 0);
		return {
			id: its.id,
			wide: u,
			high: v,
			edge: Math.min(edge, end),
			side: Infinity,
		};
	};
}

export function seenAt({
	size,
	laid,
	plan,
	line,
}: Surface): (x: number, z: number) => Seen {
	const piece = laid && piecesOf(laid);
	return (x, z) => {
		const own = piece?.(x, z);
		if (laid && own && own.edge < laid.joint / 2) return [tones.joint, 0.97];
		const varies = laid?.varies ?? 0;
		const light = own ? 1 + varies * (2 * hash2(...own.id, 22) - 1) : 1;
		if (laid?.hem && own && own.wide !== own.high && own.side < laid.hem)
			return [tones.hem, light];
		if (plan) return [colourIn(plan, x, z), light];
		if (line) {
			const far = size[0] / 2 - Math.abs(x);
			if (far >= line[0] && far <= line[1]) return [tones.line, light];
		}
		if (!own || !laid?.colours) return [tones.own, light];
		return [
			laid.colours === "turns"
				? (((own.id[0] + own.id[1]) % 2) + 2) % 2
				: Math.floor(hash2(...own.id, 21) * 6.999),
			light,
		];
	};
}
