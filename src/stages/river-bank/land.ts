/**
 * The lie of the land in numbers alone: where the river runs, how high the ground is, and what lies on it where.
 * Metres; the water's face is at 0. The river comes out of the hills behind on the left, bends, and goes off along
 * +x: this bank is the inner one of the bend, where the water is slow and lays down its shingle.
 */
import { clamp, mix, smooth } from "../../parts/vector";
import { fbm2, noise2 } from "../../parts/value-noise";
import { riverBank } from "./plan";

export const WATER = 0;
/** From one shore to the other. */
const WIDE = 15;
/** The bend: how sharp this shore is there, where it ends, and how far round the river has come by then. */
const BEND = { round: 12, x: 1.6, z: -0.36, turn: (47 * Math.PI) / 180 };
/** The river's own speed in its middle, in metres a second: what floats on it goes as fast. */
const SPEED = riverBank.streams["river-flow"]!.speed;

export type Shore = {
	/** Metres from this shore, inland; less than 0 in the river, and beyond it. */
	inland: number;
	/** The same from whichever shore is the nearer. */
	dry: number;
	/** Metres down the river. */
	along: number;
};
/** Where a place is as the river counts it. */
export function shoreAt(x: number, z: number): Shore {
	const { round, turn } = BEND;
	const [dx, dz] = [x - BEND.x, z - (BEND.z - round)];
	const [s, c] = [Math.sin(turn), Math.cos(turn)];
	// (Above the bend the river runs straight: how far this is from that shore, and down along it.)
	const above = round + dx * s - dz * c;
	const angle = Math.atan2(-dx, dz);
	let inland: number;
	let along: number;
	if (dx >= 0) {
		inland = dz < 0 ? Math.min(round - dz, above) : round - dz;
		along = dx;
	} else if (angle < turn) {
		inland = round - Math.hypot(dx, dz);
		along = -angle * round;
	} else {
		// Further up it comes round the bank's trees again, out of the hills: and once more
		// behind them: one sees no end of it, and hills all round.
		const up = -(dx * c + dz * s);
		const bent = (from: number, wide: number) =>
			Math.hypot(Math.max(0, up - from), wide) - wide;
		inland = above - 0.85 * bent(16, 60) + 1.15 * bent(220, 80);
		along = -up - round * turn;
	}
	// The shore is not drawn with a pair of compasses.
	const near = 1 - smooth(6, 16, Math.abs(inland));
	inland +=
		near *
		(0.5 * (noise2(along / 3.4, 1.5, 11) - 0.5) +
			0.24 * (noise2(along / 1.1, 4.5, 12) - 0.5)) *
		smooth(3, 7, Math.hypot(x - 0.4, z));
	return { inland, dry: Math.max(inland, -inland - WIDE), along };
}
/** How fast the water goes there, in metres a second: slower along the shores. */
export const flowAt = ({ dry }: Shore) =>
	SPEED * mix(0.12, 1, smooth(0.1, -2.2, dry));

type At = readonly [x: number, z: number];
/** Metres to a line of places. */
function offLine(line: readonly At[], x: number, z: number) {
	let least = Infinity;
	for (let i = 1; i < line.length; i++) {
		const [ax, az] = line[i - 1]!;
		const [bx, bz] = [line[i]![0] - ax, line[i]![1] - az];
		const t = clamp(
			((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1),
			0,
			1,
		);
		least = Math.min(least, Math.hypot(x - ax - bx * t, z - az - bz * t));
	}
	return least;
}
const { marks, ways } = riverBank;
/** The ways of the plan as lines, from the first of their marks to the second. */
export const lines: readonly (readonly At[])[] = ways.map(
	({ between: [from, to], by = [] }) => [marks[from]!.at, ...by, marks[to]!.at],
);
/** The path from the village down to the stone: all of it is trodden. It goes on beyond the bank, out of the shots. */
const village: readonly At[] = [
	[7.5, -46],
	[3.5, -34],
	[6.2, -22],
	[5.6, -14],
	[4, -8.4],
	...lines[0]!,
];
/** Metres from the middle of the trodden path; and from anywhere that one walks, shingle and water too. */
export const offPath = (x: number, z: number) => offLine(village, x, z);
export const offWays = (x: number, z: number) =>
	Math.min(offPath(x, z), offLine(lines[1]!, x, z));

/** The washing stone, flat and let into the shore: its middle, its half sizes, how it is turned, and its top. */
export const stone = {
	at: [1.4, -0.5] as At,
	half: [0.82, 0.7] as At,
	turn: 0.12,
	high: 0.105,
} as const;
/** How far out from the stone's middle a place is: 1 at its rim. And the way out there. */
export function onStone(x: number, z: number) {
	const [c, s] = [Math.cos(stone.turn), Math.sin(stone.turn)];
	const [dx, dz] = [x - stone.at[0], z - stone.at[1]];
	const u = (dx * c + dz * s) / stone.half[0];
	const v = (dz * c - dx * s) / stone.half[1];
	const angle = Math.atan2(v, u);
	return { off: Math.hypot(u, v) / rimAt(angle), angle };
}
/** The rim's own shape: a block that broke square and was worn round. */
const rimAt = (angle: number) => {
	const [c, s] = [Math.cos(angle), Math.sin(angle)];
	const square = (Math.abs(c) ** 3.4 + Math.abs(s) ** 3.4) ** (-1 / 3.4);
	return (
		square *
		(1 +
			0.05 * Math.sin(3 * angle + 0.7) +
			0.035 * Math.sin(5 * angle + 2.1) +
			0.02 * Math.sin(9 * angle))
	);
};
/** Where on the ground the stone's place is that lies `off` out at `angle`. */
export function stonePlace(off: number, angle: number): At {
	const [c, s] = [Math.cos(stone.turn), Math.sin(stone.turn)];
	const far = off * rimAt(angle);
	const u = far * Math.cos(angle) * stone.half[0];
	const v = far * Math.sin(angle) * stone.half[1];
	return [stone.at[0] + u * c - v * s, stone.at[1] + u * s + v * c];
}
/** The stone's top, hollowed by the feet and the washing of many years; its rim is worn round. */
export const stoneTop = (x: number, z: number, off: number) =>
	stone.high +
	0.006 * (noise2(x * 2.2, z * 2.2, 31) - 0.5) -
	0.008 * (1 - smooth(0, 0.8, off)) -
	0.028 * smooth(0.88, 1, off) ** 2;

/** Metres deep, so far out from a shore. */
const deepAt = (out: number) => 1.25 * (1 - Math.exp(-0.18 * out));
/** The hills: low ones behind the bank, higher ones far off. */
function hillsAt(x: number, z: number, dry: number) {
	const first = smooth(45, 230, dry) * (12 + 44 * fbm2(x / 190, z / 190, 21));
	const far =
		smooth(300, 780, Math.hypot(x, z)) *
		smooth(50, 260, dry) *
		(45 + 190 * fbm2(x / 420, z / 420, 22));
	return first + far;
}
/** How high the ground is, before the grid that it is drawn with (./ground.ts). The river's bed under the water. */
export function landAt(x: number, z: number) {
	const shore = shoreAt(x, z);
	const { inland, dry, along } = shore;
	const rough = 0.05 * (fbm2(x / 0.9, z / 0.9, 23) - 0.5);
	if (dry < 0)
		return (
			WATER -
			deepAt(Math.min(-inland, 1.25 * (inland + WIDE))) +
			rough * smooth(0, -0.6, dry)
		);
	const way = smooth(0.35, 1.5, offWays(x, z));
	// Shingle, a low step, the bank's side, and the flat land over it.
	const lumps =
		0.3 * (fbm2(x / 3.1, z / 3.1, 24) - 0.5) * smooth(1.6, 3.4, dry);
	const flat = 0.5 * (fbm2(x / 14, z / 14, 25) - 0.5) * smooth(6, 16, dry);
	// (Out of reach of the shots' middle the bank is lower here and higher there.)
	const uneven = smooth(9, 22, Math.hypot(x, z));
	const rise = mix(1.5, 0.5 + 2 * noise2(along / 17, 2.5, 26), uneven);
	const high =
		0.115 * Math.min(dry, 1.3) +
		0.1 * smooth(0.9, 2, dry) +
		rise * smooth(1.5, 5.7, dry);
	// Where one walks the ground is trodden down a little, and even.
	return (
		WATER +
		high +
		way * (lumps + rough) -
		0.03 * (1 - smooth(0.1, 0.5, offPath(x, z))) * smooth(1.2, 2, dry) +
		flat +
		hillsAt(x, z, dry)
	);
}

/** How thick the woods are, 0 to 1: none by the river, few on the bank, closed on the hills. */
export function woodsAt(x: number, z: number, dry: number) {
	const patchy = noise2(x / 26, z / 26, 41);
	const near = smooth(8, 15, dry) * smooth(0.3, 0.62, patchy + 0.12);
	const hills = smooth(60, 120, dry);
	return Math.max(near * smooth(1.6, 4.5, offPath(x, z)), hills);
}

/** Lines close together where one walks, further and further apart outwards, up to `most` metres. */
function linesOf(from: number, to: number, out: number) {
	const fine = 0.125;
	const all: number[] = [];
	for (let v = from; v <= to + 1e-9; v += fine) all.push(v);
	for (const way of [-1, 1]) {
		let step = fine;
		let at = way < 0 ? from : all.at(-1)!;
		while (Math.abs(at) < out) {
			step = Math.min(1, step * 1.09);
			at += way * step;
			if (way < 0) all.unshift(at);
			else all.push(at);
		}
	}
	return Float64Array.from(all);
}
/** Metres from the middle to where the fine ground ends, and the far one alone goes on. */
const OUT = 62;
/** The grid that the ground is drawn with, and how high it is at each of its places, row after row along x. */
export function gridOf() {
	const xs = linesOf(-8, 6, OUT);
	const zs = linesOf(-7, 2.5, OUT);
	const high = new Float32Array(xs.length * zs.length);
	zs.forEach((z, j) =>
		xs.forEach((x, i) => {
			high[j * xs.length + i] = landAt(x, z);
		}),
	);
	return { xs, zs, high };
}
export type Grid = ReturnType<typeof gridOf>;
/** The last of the lines that does not lie beyond `v`. */
function before(list: Float64Array, v: number) {
	let [low, high] = [0, list.length - 2];
	while (low < high) {
		const middle = (low + high + 1) >> 1;
		if (list[middle]! <= v) low = middle;
		else high = middle - 1;
	}
	return low;
}
/** How high the ground is as it is drawn: on the very triangles of the grid (./ground.ts), or on the washing stone. */
export function standing({ xs, zs, high }: Grid) {
	return (x: number, z: number) => {
		let ground: number;
		if (
			x < xs[0]! ||
			z < zs[0]! ||
			x > xs[xs.length - 1]! ||
			z > zs[zs.length - 1]!
		)
			ground = landAt(x, z);
		else {
			const [i, j] = [before(xs, x), before(zs, z)];
			const u = (x - xs[i]!) / (xs[i + 1]! - xs[i]!);
			const v = (z - zs[j]!) / (zs[j + 1]! - zs[j]!);
			const at = (a: number, b: number) => high[(j + b) * xs.length + i + a]!;
			// (Each square is parted from its (1, 0) to its (0, 1).)
			ground =
				u + v <= 1
					? at(0, 0) + u * (at(1, 0) - at(0, 0)) + v * (at(0, 1) - at(0, 0))
					: at(1, 1) +
						(1 - u) * (at(0, 1) - at(1, 1)) +
						(1 - v) * (at(1, 0) - at(1, 1));
		}
		const { off } = onStone(x, z);
		return off < 1 ? Math.max(ground, stoneTop(x, z, off)) : ground;
	};
}
