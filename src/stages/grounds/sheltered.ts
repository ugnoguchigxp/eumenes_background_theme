/** What shelters a horse in a court: a stable of boards that leans on the houses in its corner, and a tent of canvas over all that is played. */
import type { Layout } from "../../algorithms/grounds";
import {
	bar,
	board,
	type Built,
	frame,
	type Of,
	quad,
	type Rgb,
} from "../../algorithms/house/pieces";
import type { V } from "../../algorithms/vector";

const plain = frame([0, 0, 0]);
/** Adds a flat face that is seen from both of its sides. */
function sheet(
	out: Built,
	four: readonly [V, V, V, V],
	of: Of,
	open: readonly [front: number, back: number],
) {
	const [a, b, c, d] = four;
	quad(out, plain, four, of, { open: Array(4).fill(open[0]) });
	quad(out, plain, [b, a, d, c], of, { open: Array(4).fill(open[1]) });
}

const [BOARDS, POSTS]: readonly Rgb[] = [
	[0.42, 0.36, 0.29],
	[0.34, 0.29, 0.24],
];
/** How high its door is; and how dark it is in there. */
const [DOOR, INSIDE] = [2.45, 0.34] as const;
export function stable(
	out: Built,
	{ from, to, high, door }: NonNullable<Layout["stable"]>,
	seed: number,
) {
	const [[left, back], [right, front]] = [from, to];
	const top = high + (front - back) * 0.32;
	const wood = (k: number, tint = BOARDS!): Of => ({
		stuff: "planks",
		tint: tint.map(
			(it) => it * (0.96 + 0.03 * ((k * 7) % 4)),
		) as unknown as Rgb,
		seed: (seed * 13 + k * 37) % 256,
	});
	const beam: Of = { stuff: "timber", tint: POSTS!, seed };
	const [a, b] = door;
	for (const [k, [x0, x1, low]] of (
		[
			[left, a, 0],
			[b, right, 0],
			[a, b, DOOR],
		] as const
	).entries())
		board(out, plain, [x0, low, front - 0.06], [x1, high, front], wood(k), {
			but: "b",
			laid: true,
		});
	// Its side goes up to where it leans on the wall behind.
	quad(
		out,
		plain,
		[
			[right, 0, front],
			[right, 0, back],
			[right, top, back],
			[right, high, front],
		],
		wood(5),
	);
	// From within: the boards, and straw on the ground.
	const dim = { open: Array(4).fill(INSIDE) as number[] };
	const inner = (four: readonly [V, V, V, V], k: number) =>
		quad(out, plain, four, wood(k), dim);
	const behind = front - 0.07;
	inner(
		[
			[left, 0, back + 0.05],
			[right, 0, back + 0.05],
			[right, top, back + 0.05],
			[left, top, back + 0.05],
		],
		11,
	);
	inner(
		[
			[right - 0.05, 0, back],
			[right - 0.05, 0, behind],
			[right - 0.05, high, behind],
			[right - 0.05, top, back],
		].reverse() as unknown as [V, V, V, V],
		12,
	);
	inner(
		[
			[a - 1.1, 0, behind],
			[a - 1.1, 0, back],
			[a - 1.1, top, back],
			[a - 1.1, high, behind],
		],
		13,
	);
	board(
		out,
		plain,
		[a - 1.1, 0, back],
		[right - 0.05, 0.035, front - 0.02],
		{ stuff: "earth", tint: [0.5, 0.44, 0.31], seed: 3 },
		{ but: "db", open: 0.55 },
	);
	// The posts of its door, a leaf that stands open against the boards, and the bar and the braces on that.
	for (const x of [left + 0.08, a - 0.08, b + 0.08, right - 0.08])
		board(
			out,
			plain,
			[x - 0.08, 0, front - 0.03],
			[x + 0.08, high, front + 0.05],
			beam,
			{
				but: "bd",
			},
		);
	board(
		out,
		plain,
		[a - 0.16, DOOR, front - 0.03],
		[b + 0.16, DOOR + 0.16, front + 0.06],
		beam,
		{
			but: "b",
		},
	);
	const [leaf, at] = [b - a, front + 0.06];
	board(
		out,
		plain,
		[a - 0.2 - leaf, 0.06, at],
		[a - 0.2, DOOR - 0.04, at + 0.05],
		wood(8, [0.38, 0.4, 0.37]),
		{
			but: "b",
			laid: true,
		},
	);
	const [l, r] = [a - 0.2 - leaf, a - 0.2];
	for (const y of [0.35, DOOR - 0.4])
		board(
			out,
			plain,
			[l + 0.04, y, at + 0.05],
			[r - 0.04, y + 0.14, at + 0.08],
			beam,
			{
				but: "b",
			},
		);
	bar(
		out,
		plain,
		[l + 0.12, 0.48, at + 0.065],
		[r - 0.12, DOOR - 0.38, at + 0.065],
		0.13,
		0.03,
		beam,
		[0, 0, 1],
	);
	// The roof goes out over it.
	const slope = (z: number) =>
		high + (front - z) * ((top - high) / (front - back));
	const [eaves, off] = [front + 0.45, 0.09];
	const roof: Of = { stuff: "slate", tint: [0.4, 0.4, 0.4], seed };
	quad(
		out,
		plain,
		[
			[left - 0.1, slope(eaves) + off, eaves],
			[right + 0.25, slope(eaves) + off, eaves],
			[right + 0.25, top + off, back],
			[left - 0.1, top + off, back],
		],
		roof,
	);
	quad(
		out,
		plain,
		[
			[right + 0.25, slope(eaves), eaves],
			[left - 0.1, slope(eaves), eaves],
			[left - 0.1, top, back],
			[right + 0.25, top, back],
		],
		wood(9, POSTS),
		{ open: Array(4).fill(0.5) },
	);
	board(
		out,
		plain,
		[left - 0.1, slope(eaves) - 0.03, eaves - 0.03],
		[right + 0.25, slope(eaves) + off + 0.01, eaves],
		beam,
		{ but: "b" },
	);
}

const CANVAS: Rgb = [0.74, 0.7, 0.6];
/** About so wide is a length of canvas from pole to pole, and so far does it hang in between them. */
const [LENGTH, HANGS] = [2.1, 0.07] as const;
const STEPS = 5;
/** Under canvas it is as light as outside in the shade, and the light has its colour. */
const [UNDER, OUTSIDE] = [0.86, 1] as const;
export function canvas(
	out: Built,
	{ half, back, front, wall, ridge, door }: NonNullable<Layout["tent"]>,
	seed: number,
) {
	const cloth = (k: number): Of => ({
		stuff: "cloth",
		tint: CANVAS.map(
			(it) => it * (0.97 + 0.02 * ((k * 5) % 4)),
		) as unknown as Rgb,
		seed: (seed + k * 29) % 256,
	});
	const pole: Of = { stuff: "timber", tint: [0.47, 0.4, 0.31], seed };
	/** From one pole to the next, a sheet between two lines that hangs a little inwards. */
	const lengths = (
		from: number,
		to: number,
		edge: (along: number) => readonly [low: V, high: V],
		inwards: V,
		k: number,
	) => {
		const many = Math.max(1, Math.round((to - from) / LENGTH));
		const lines = Array.from({ length: many * STEPS + 1 }, (_, i) => {
			const deep =
				HANGS * 4 * ((i % STEPS) / STEPS) * (1 - (i % STEPS) / STEPS);
			const [low, high] = edge(from + ((to - from) * i) / (many * STEPS));
			const off = (p: V, by: number): V => [
				p[0] + inwards[0] * by,
				p[1] + inwards[1] * by,
				p[2] + inwards[2] * by,
			];
			const middle = off(
				[
					(low[0] + high[0]) / 2,
					(low[1] + high[1]) / 2,
					(low[2] + high[2]) / 2,
				],
				deep + 0.03,
			);
			return [low, middle, high] as const;
		});
		for (const [i, one] of lines.slice(1).entries())
			for (const row of [0, 1] as const)
				sheet(
					out,
					[lines[i]![row]!, one[row]!, one[row + 1]!, lines[i]![row + 1]!],
					cloth(k + Math.floor(i / STEPS)),
					[UNDER, OUTSIDE],
				);
		return Array.from(
			{ length: many + 1 },
			(_, i) => from + ((to - from) * i) / many,
		);
	};
	/** How high the roof is over a place. */
	const up = (x: number) => ridge - (Math.abs(x) / half) * (ridge - wall);
	for (const side of [-1, 1] as const) {
		const x = side * half;
		const poles = lengths(
			back,
			front,
			(z) => [
				[x, 0, z],
				[x, wall, z],
			],
			[-side, 0, 0],
			side + 2,
		);
		lengths(
			back,
			front,
			(z) => [
				[x, wall, z],
				[0, ridge, z],
			],
			[0, -1, 0],
			side + 20,
		);
		for (const z of poles) {
			const own = side * (half - 0.07);
			bar(
				out,
				plain,
				[own, 0, z],
				[own, wall + 0.02, z],
				0.09,
				0.09,
				pole,
				[0, 0, 1],
			);
			bar(
				out,
				plain,
				[own, wall - 0.03, z],
				[0, ridge - 0.06, z],
				0.06,
				0.07,
				pole,
			);
		}
	}
	bar(
		out,
		plain,
		[0, ridge - 0.08, back],
		[0, ridge - 0.08, front],
		0.09,
		0.09,
		pole,
	);
	// Its ends, up into the gable; the one at the back stands open for whoever comes in.
	const end = (
		z: number,
		from: number,
		to: number,
		low: number,
		inwards: 1 | -1,
		k: number,
	) => {
		if (to - from < 0.1) return;
		lengths(
			from,
			to,
			(x) => [
				[x, low, z],
				[x, up(x), z],
			],
			[0, 0, inwards],
			k,
		);
	};
	const [a, b] = door;
	const lintel = 2.75;
	end(back, -half, 0, 0, 1, 40);
	end(back, 0, a, 0, 1, 44);
	end(back, a, b, lintel, 1, 47);
	end(back, b, half, 0, 1, 50);
	end(front, -half, 0, 0, -1, 60);
	end(front, 0, half, 0, -1, 65);
	for (const x of [a, b])
		bar(
			out,
			plain,
			[x, 0, back + 0.06],
			[x, up(x), back + 0.06],
			0.1,
			0.1,
			pole,
			[0, 0, 1],
		);
	bar(
		out,
		plain,
		[a, lintel, back + 0.06],
		[b, lintel, back + 0.06],
		0.08,
		0.08,
		pole,
	);
	// The canvas of the opening is drawn aside and tied.
	const fold = (x: number, side: 1 | -1) => {
		const line = Array.from({ length: 9 }, (_, i) => {
			const y = lintel * (1 - i / 8);
			const wide = 0.12 + 0.34 * Math.abs(i / 8 - 0.62);
			return { y, wide };
		});
		for (const [i, { y, wide }] of line.slice(1).entries()) {
			const before = line[i]!;
			for (const [depth, k] of [
				[0.16, 0],
				[0.24, 1],
			] as const)
				sheet(
					out,
					[
						[x, y, back + depth],
						[x + side * wide * (1 - 0.35 * k), y, back + depth + 0.05],
						[
							x + side * before.wide * (1 - 0.35 * k),
							before.y,
							back + depth + 0.05,
						],
						[x, before.y, back + depth],
					],
					cloth(70 + k),
					[UNDER, UNDER],
				);
		}
	};
	fold(a, 1);
	fold(b, -1);
}
