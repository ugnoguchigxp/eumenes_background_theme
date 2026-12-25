/** The top of a table: what it is like from above, how its edge is cut, and what cloth lies over it. */
import {
	bent,
	block,
	boxed,
	cornered,
	type Flat,
	type Outline,
	oval,
	plate,
	rounds,
	sided,
	type Solid,
} from "../../algorithms/solid";
import { clamp, gently } from "../../algorithms/vector";
import { combed } from "./soft";

export const tops = [
	"square",
	"rounded",
	"round",
	"capsule",
	"octagon",
	"half",
	"slab",
] as const;
export const trims = [
	"eased",
	"thin",
	"bullnose",
	"moulded",
	"banded",
] as const;
type Trim = (typeof trims)[number];

export type Top = {
	outline: Outline;
	/** Its edge goes in and out. */
	bays?: true;
	/** All of a rectangle over it is over its top: its middle, and how large it is. */
	clear: { at: Flat; wide: number; deep: number };
	/** Where its edge is on the left, for a hand. */
	left: Flat;
	/** Which way its edge looks near a place, about, and how much of a corner that is, 0 to 1. */
	out(x: number, z: number): { way: Flat; corner: number };
};

/** How far in a rectangle has its corners, if those are cut off so round. */
const cutOff = (round: number) => round * (2 - Math.SQRT2);
const HALF = 28;
const WAVES = 18;

export function topOf(
	kind: (typeof tops)[number],
	wide: number,
	deep: number,
	chance: () => number,
): Top {
	const [x, z] = [wide / 2, deep / 2];
	const least = Math.min(wide, deep);
	const all = { at: [0, 0] as const, wide, deep };
	const inner = (less: number) => ({
		at: [0, 0] as const,
		wide: wide - less,
		deep: deep - less,
	});
	/** As the edge of what is nearly a rectangle, the more so the higher `power` is, looks; `from`: where its middle is. */
	const outOf =
		(power: number, from = 0, far = z) =>
		(px: number, pz: number) => {
			const [a, b] = [px / x, (pz - from) / far];
			const gx = (Math.sign(a) * Math.abs(a) ** (power - 1)) / x;
			const gz = (Math.sign(b) * Math.abs(b) ** (power - 1)) / far;
			const long = Math.hypot(gx, gz) || 1;
			const corner = power > 2 ? Math.min(1, Math.abs(a * b) ** power) : 0;
			return { way: [gx / long, gz / long] as const, corner };
		};
	const left = [x, 0] as const;
	switch (kind) {
		case "square": {
			const outline = cornered(wide, deep, Math.min(0.024, deep * 0.05));
			return { outline, clear: all, left, out: outOf(10) };
		}
		case "rounded": {
			const round = 0.2 * least;
			const outline = cornered(wide, deep, round, 8);
			return { outline, clear: inner(cutOff(round)), left, out: outOf(5) };
		}
		case "round": {
			const clear = { at: [0, 0] as const, wide: wide * 0.7, deep: deep * 0.7 };
			return { outline: oval(wide, deep, 56), clear, left, out: outOf(2) };
		}
		case "capsule": {
			const outline = cornered(wide, deep, least / 2, 14);
			return { outline, clear: inner(cutOff(least / 2)), left, out: outOf(3) };
		}
		case "octagon": {
			const cut = 0.29 * least;
			const [a, b] = [x - cut, z - cut];
			const outline = sided([
				[x, -b],
				[x, b],
				[a, z],
				[-a, z],
				[-x, b],
				[-x, -b],
				[-a, -z],
				[a, -z],
			]);
			return { outline, clear: inner(cut), left, out: outOf(3) };
		}
		case "half": {
			// (Its straight side is behind, for a wall.)
			const outline = sided(
				Array.from({ length: HALF + 1 }, (_, i): Flat => {
					const turn = (i / HALF) * Math.PI;
					return [x * Math.cos(turn), -z + deep * Math.sin(turn)];
				}),
			);
			const far = 0.04;
			return {
				outline,
				clear: { at: [0, -0.15 * deep], wide: wide * 0.7, deep: deep * 0.68 },
				left: [x * Math.sqrt(1 - (far / deep) ** 2), far - z],
				out: outOf(2, -z, deep),
			};
		}
		case "slab": {
			const goes = Math.min(0.06, 0.12 * deep);
			/** How far in its edge is along it, as the tree has grown. */
			const grown = () => {
				const [a, b, c] = [chance() * 6, chance() * 6, chance() * 6];
				return (at: number) =>
					goes *
					(0.5 +
						0.28 * Math.sin(at * 3.1 + a) +
						0.15 * Math.sin(at * 7.7 + b) +
						0.07 * Math.sin(at * 17 + c));
			};
			const [front, back] = [grown(), grown()];
			const along = Array.from(
				{ length: WAVES + 1 },
				(_, i) => x - (wide * i) / WAVES,
			);
			const outline = sided([
				...along.map((at): Flat => [at, z - front(at)]),
				...along.toReversed().map((at): Flat => [at, back(at) - z]),
			]);
			return {
				outline,
				bays: true,
				clear: inner(2 * goes),
				left,
				out: outOf(10),
			};
		}
	}
}

/** The board itself, from one height to another; `under`: how far in it may be cut away below. */
export function board(
	out: Solid,
	{ outline, bays }: Top,
	[from, to]: Flat,
	trim: Trim,
	under: number,
) {
	const thick = to - from;
	const flat = [-0.02, to] as const;
	const eased = [
		[-0.005, from],
		[0, from, 0.004],
		[0, to, 0.005],
		flat,
	] as const;
	const step = Math.min(0.014, 0.5 * thick);
	const lip = Math.min(0.01, 0.4 * thick);
	const rows = {
		eased,
		banded: eased,
		thin: [
			[-under - 0.006, from],
			[-under, from, 0.004],
			[0, to - lip, 0.003],
			[0, to, 0.004],
			flat,
		],
		bullnose: [
			[-0.5 * thick - 0.004, from],
			[0, from, 0.5 * thick],
			[0, to, 0.5 * thick],
			[-0.5 * thick - 0.004, to],
		],
		moulded: [
			[-step - 0.006, from],
			[-step, from, 0.003],
			[-step, from + 0.36 * thick],
			[0, from + 0.6 * thick, 0.35 * thick],
			[0, to, 0.004],
			flat,
		],
	} as const;
	boxed(out, outline, rounds(rows[trim], trim === "bullnose" ? 5 : 3), {
		...(bays && { bays }),
	});
}
/** A band round its edge. */
export const band = (out: Solid, { outline }: Top, [from, to]: Flat) =>
	boxed(
		out,
		outline,
		rounds([
			[-0.002, from + 0.001],
			[0.0025, from + 0.001, 0.001],
			[0.0025, to - 0.001, 0.001],
			[-0.002, to - 0.001],
		]),
		{ open: "both" },
	);

/** What is left of an outline without bays between two lines along x. */
function between(places: readonly Flat[], from: number, to: number): Flat[] {
	const cut = (all: readonly Flat[], line: number, side: 1 | -1) =>
		all.flatMap((p, i): Flat[] => {
			const q = all[(i + 1) % all.length]!;
			const [a, b] = [(p[1] - line) * side, (q[1] - line) * side];
			const own: Flat[] = a >= 0 ? [p] : [];
			if (a * b < 0) {
				const t = a / (a - b);
				own.push([p[0] + (q[0] - p[0]) * t, line]);
			}
			return own;
		});
	const left = cut(cut(places, from, 1), to, -1);
	// (Of places that are as good as one, one is enough.)
	return left.filter((p, i) => {
		const q = left[(i + 1) % left.length]!;
		return Math.hypot(q[0] - p[0], q[1] - p[1]) > 5e-4;
	});
}
/** The same top of boards side by side, a groove between each two of them, on battens. */
export function boards(
	out: Solid,
	across: Solid,
	{ outline }: Top,
	deep: number,
	[from, to]: Flat,
) {
	const places = outline(0).map(({ at }) => at);
	const many = 2 * Math.round(deep / 0.26) + 1;
	const each = deep / many;
	const gap = 0.003;
	for (let i = 0; i < many; i++) {
		const start = i * each - deep / 2;
		const own = between(places, start + gap, start + each - gap);
		if (own.length > 2)
			boxed(
				out,
				sided(own),
				rounds([
					[-0.002, from],
					[0, from + 0.002],
					[0, to - 0.004],
					[-0.004, to],
				]),
			);
	}
	const wide = Math.max(...places.map(([x]) => x));
	const thin = 0.012;
	for (const share of wide > 0.8 ? [-0.6, 0, 0.6] : [-0.5, 0.5]) {
		const at = share * wide;
		const ends = between(
			places.map(([x, z]): Flat => [z, x]),
			at - 0.02,
			at + 0.02,
		).map(([z]) => z);
		block(
			across,
			[at - 0.02, from - thin, Math.min(...ends) + 0.03],
			[at + 0.02, from + 0.001, Math.max(...ends) - 0.03],
			0.002,
		);
	}
}

/** A cloth over all of it, that hangs so far down on every side; `phase`: where its folds begin. */
export function cloth(
	out: Solid,
	top: Top,
	[wide, deep]: Flat,
	high: number,
	down: number,
	phase: number,
) {
	const over = 0.006;
	const thin = 0.004;
	const first = out.position.length / 3;
	const wave = Math.min(0.034, 0.01 + 0.036 * down);
	const steps = [0.72, 0.45, 0.2].map((share) => high - share * down);
	/** One sees its inner side below a table, if it does not hang down to the floor. */
	const inner = down < 0.8 * high;
	boxed(
		out,
		combed((inward) => top.outline(inward - over), 0.045),
		rounds([
			...(inner
				? [high - 0.02, ...steps.toReversed(), high - down].map((up): Flat => [
						-thin,
						up,
					])
				: []),
			[0, high - down],
			...steps.map((up): Flat => [0, up]),
			[0, high, 0.01],
			[-0.03, high],
		]),
		{ open: "below", ...(top.bays && { bays: top.bays }) },
	);
	const round = Math.max(6, Math.round((wide + deep) * 5.6));
	bent(
		out,
		([x, y, z]) => {
			const free = gently((high - y) / down - 0.06) * clamp((high - y) / 0.03);
			if (!free) return [x, y, z];
			const { way, corner } = top.out(x, z);
			// (Along straight sides its folds go by metres, and round a circle by turns.)
			const turn = Math.atan2(z / deep, x / wide) * round;
			const goes = 22 * (x + z) + 1.3 * Math.sin(5 * x - 4 * z + phase);
			const at = top.clear.wide < 0.72 * wide ? turn : goes;
			const far =
				free * (wave * (0.9 + Math.sin(at + phase)) + 1.6 * wave * corner);
			return [x + way[0] * far, y, z + way[1] * far];
		},
		first,
	);
}
/** A narrow cloth along its middle: it hangs over both ends, if those are straight, and else ends before them; tells which. */
export function runner(
	out: Solid,
	{ outline, clear, bays }: Top,
	deep: number,
	high: number,
	down: number,
): boolean {
	const thin = 0.0018;
	const z = clear.at[1];
	const [near, far] = [z - deep / 2, z + deep / 2];
	const places = outline(0).map(({ at }) => at);
	const strip = bays ? places : between(places, near, far);
	const ends = strip.map(([x]) => x);
	const x = Math.max(...ends) + 0.004;
	const straight =
		bays ||
		strip.filter(([a, b]) => a > x - 0.006 && Math.abs(b - z) > 0.45 * deep)
			.length > 1;
	if (!straight) {
		const least = Math.min(
			...strip
				.filter(([a, b]) => a > 0 && Math.abs(b - z) > 0.499 * deep)
				.map(([a]) => a),
		);
		block(
			out,
			[-least + 0.02, high - thin, near],
			[least - 0.02, high, far],
			0.0006,
		);
		return false;
	}
	const r = 0.006;
	const turned = [0, 30, 60, 90].map((a) => (a * Math.PI) / 180);
	/** Its outer side from the right to the left, and its inner one back. */
	const half = (less: number): Flat[] => [
		[x - less, high - down],
		...turned.map((a): Flat => [
			x - r + (r - less) * Math.cos(a),
			high - r + (r - less) * Math.sin(a),
		]),
	];
	const whole = (less: number) => [
		...half(less),
		...half(less)
			.toReversed()
			.map(([a, b]): Flat => [-a, b]),
	];
	plate(out, [...whole(0), ...whole(thin).toReversed()], "z", [near, far]);
	return true;
}
