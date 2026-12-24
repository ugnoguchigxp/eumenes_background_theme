import { add, scale, sub, type V } from "../vector";
import { tube, works, type Works } from "../works/shape";
import { joiner } from "./joiner";
import { boardIn } from "./roofs";
import type { Place } from "./kinds";
import { cutStones, paved } from "./paving";

/**
 * Small buildings that stand by themselves in a garden. Their axes: `right`, up from their floor, and `away` from the
 * way that one comes; their middle is at 0.
 */
const upright: V = [0, 0, 1];
const dark = (shade: number, seed: number) =>
	({ stuff: "polished", shade, seed }) as const;

/** Bark in many layers on boards: a face of a roof by its corners, its lower edge first. */
function barkFace(
	out: Works,
	place: Place,
	corners: readonly V[],
	along: V,
	thick: number,
	seed: number,
) {
	const lifted = (up: number) => corners.map(([x, h, y]): V => [x, h + up, y]);
	boardIn(out, place, lifted(thick), [0, 1, 0], thick, {
		stuff: "shingle",
		seed,
		along,
	});
	// (The boards under it end a little before it does.)
	const middle = scale(
		corners.reduce((sum, corner) => add(sum, corner), [0, 0, 0] as V),
		1 / corners.length,
	);
	boardIn(
		out,
		place,
		corners.map((corner) => add(corner, sub(middle, corner), 0.012)),
		[0, 1, 0],
		0.024,
		{ ...dark(0.8, seed), along },
	);
}

/** What an arbour's roof is like: half its breadth, and its height at the eaves and at the top. */
const roof = { half: 2.2, eaves: 2.28, peak: 3.62 } as const;
/** Four posts under a roof that goes up to one point, benches on two sides; one comes in from where `away` is least. */
export function arbourOf(place: Place, seed: number): Works[] {
	const out = works();
	const { put } = joiner(out, place);
	const post = 1.32;
	const { half, eaves, peak } = roof;
	const rise = (peak - eaves) / half;
	/** The underside of the roof, so far from its middle. */
	const under = (off: number) => peak - rise * off;
	for (const x of [-1, 1])
		for (const y of [-1, 1]) {
			put(
				[x * post - 0.15, 0.03, y * post],
				[x * post + 0.15, 0.03, y * post],
				[0.12, 0.3],
				{ stuff: "dressed", shade: 0.9, seed: 4 },
			);
			tube(
				out,
				[
					[place(x * post, 0.05, y * post), 0.075],
					[place(x * post, under(post) - 0.17, y * post), 0.07],
				],
				{ ...dark(1.02, x + 2 * y + 5), sides: 10 },
			);
		}
	// The ring of beams that they bear, one pair over the other, and lower down a thinner one.
	const top = under(post) - 0.13;
	for (const side of [-1, 1]) {
		put(
			[-post - 0.28, top, side * post],
			[post + 0.28, top, side * post],
			[0.13, 0.1],
			dark(1, 3 + side),
		);
		put(
			[side * post, top - 0.05, -post - 0.28],
			[side * post, top - 0.05, post + 0.28],
			[0.13, 0.096],
			dark(0.95, 6 + side),
		);
		put(
			[side * post, 1.93, -post],
			[side * post, 1.93, post],
			[0.075, 0.045],
			dark(1.05, 9 + side),
		);
	}
	put([-post, 1.96, post], [post, 1.96, post], [0.075, 0.045], dark(1.05, 13));
	// Rafters: to the four corners, and square to the eaves between them.
	for (const x of [-1, 1])
		for (const y of [-1, 1])
			put(
				[x * (half - 0.06), eaves - 0.03, y * (half - 0.06)],
				[x * 0.07, peak - 0.06, y * 0.07],
				[0.085, 0.07],
				dark(1, 15 + x + 2 * y),
			);
	const step = 0.36;
	for (let k = -5; k <= 5; k++) {
		const aside = k * step;
		const inner = Math.abs(aside) + 0.09;
		for (const way of [-1, 1]) {
			const line = (off: number, down: number): readonly [number, number] => [
				way * off,
				under(off) - down,
			];
			const [low, high] = [line(half - 0.05, 0.032), line(inner, 0.032)];
			put(
				[aside, low[1], low[0]],
				[aside, high[1], high[0]],
				[0.052, 0.045],
				dark(1.06, 20 + k),
			);
			put(
				[low[0], low[1], aside],
				[high[0], high[1], aside],
				[0.052, 0.045],
				dark(1.06, 31 + k),
			);
		}
	}
	const at = ([x, y]: readonly [number, number]): V => [
		x * half,
		eaves,
		y * half,
	];
	const point: V = [0, peak, 0];
	for (const [k, [a, b]] of (
		[
			[
				[-1, -1],
				[1, -1],
			],
			[
				[1, -1],
				[1, 1],
			],
			[
				[1, 1],
				[-1, 1],
			],
			[
				[-1, 1],
				[-1, -1],
			],
		] as const
	).entries())
		barkFace(
			out,
			place,
			[at(a), at(b), point],
			k % 2 ? [0, 0, 1] : [1, 0, 0],
			0.13,
			seed + k,
		);
	// A cap of tiles over the point, and a jar on that.
	tube(
		out,
		(
			[
				[0.06, 0.24],
				[0.17, 0.23],
				[0.22, 0.13],
				[0.27, 0.1],
				[0.34, 0.15],
				[0.44, 0.145],
				[0.52, 0.07],
				[0.6, 0.012],
			] as const
		).map(([up, radius]) => [place(0, peak + up, 0), radius]),
		{ stuff: "tile", shade: 0.95, seed: 7, sides: 12 },
	);
	// Benches on the two sides that one does not come in from, or look out of.
	for (const [k, side] of [-1, 1].entries()) {
		const x = side * (post - 0.2);
		put([x, 0.42, -post + 0.1], [x, 0.42, post - 0.1], [0.05, 0.36], {
			stuff: "plank",
			shade: 0.78,
			seed: seed + k,
		});
		for (const y of [-0.95, 0, 0.95])
			put([x, 0, y], [x, 0.396, y], [0.075, 0.26], dark(0.95, 40 + k), upright);
		put(
			[side * post, 0.8, -post],
			[side * post, 0.8, post],
			[0.07, 0.05],
			dark(1.05, 44 + k),
		);
	}
	const floor = paved(
		cutStones(3.4, 1.7, seed),
		(l, w, h) => place(w, 0.012 + h, l - 1.7),
		{ seed, round: 0.008 },
	);
	return [out, floor];
}

/** A house for tea, by its walls: half its length and depth, and how high its walls and its ridge are. */
export const teahouse = {
	half: [1.95, 1.45],
	wall: 2.05,
	ridge: 3.5,
} as const;
/**
 * Two mats and a half within walls of earth, under a roof of bark. One goes in at a door that one must stoop for, in
 * the wall towards the way, under a lower roof of its own.
 */
export function teahouseOf(place: Place, seed: number): Works {
	const out = works();
	const { put } = joiner(out, place);
	const [halfX, halfY] = teahouse.half;
	const { wall, ridge } = teahouse;
	const FLOOR = 0.42;
	const earth = (shade: number, own: number) =>
		({ stuff: "loam", shade, seed: own }) as const;
	/** A wall from `a` to `b`, by what is left of it round its openings: from where to where along it, and up. */
	const walls = (
		a: readonly [number, number],
		b: readonly [number, number],
		own: number,
		parts: readonly (readonly [
			from: number,
			to: number,
			low: number,
			high: number,
		])[],
	) => {
		const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
		const on = (l: number, h: number): V => [
			a[0] + ((b[0] - a[0]) * l) / long,
			h,
			a[1] + ((b[1] - a[1]) * l) / long,
		];
		for (const [from, to, low, high] of parts)
			put(
				on(from, (low + high) / 2),
				on(to, (low + high) / 2),
				[high - low, 0.07],
				earth(1, own),
			);
	};
	// On stones a hand over the ground, with a sill round them.
	for (const x of [-halfX, 0.1, halfX])
		for (const y of [-halfY, halfY]) {
			tube(
				out,
				[
					[place(x, -0.02, y), 0.062],
					[place(x, wall + 0.26, y), 0.058],
				],
				{ ...dark(1.02, 3 + (x > 0 ? 2 : 0)), sides: 9 },
			);
			put([x - 0.13, 0.02, y], [x + 0.13, 0.02, y], [0.14, 0.26], {
				stuff: "dressed",
				shade: 0.8,
				seed: 9,
			});
		}
	for (const side of [-1, 1]) {
		for (const [up, thick] of [
			[0.27, 0.1],
			[wall + 0.05, 0.1],
		] as const) {
			put(
				[-halfX, up, side * halfY],
				[halfX, up, side * halfY],
				[thick, 0.085],
				dark(1, 5 + side),
			);
			put(
				[side * halfX, up + 0.012, -halfY],
				[side * halfX, up + 0.012, halfY],
				[thick, 0.082],
				dark(1, 8 + side),
			);
		}
	}
	// Towards the way: the low door at its one end, a window with bars of bamboo at the other, one over the door.
	const [low, high] = [0.32, wall];
	const long = 2 * halfX;
	const door = { from: 0.34, to: 1.02, low: FLOOR + 0.04, high: FLOOR + 0.74 };
	const window = { from: 2.42, to: 3.36, low: 0.92, high: 1.62 };
	const small = { from: 0.5, to: 1.36, low: 1.42, high: 1.84 };
	walls([-halfX, -halfY], [halfX, -halfY], 1, [
		[0.06, door.from, low, high],
		[door.from, door.to, low, door.low],
		[door.from, small.from, door.high, high],
		[small.from, door.to, door.high, small.low],
		[small.from, small.to, small.high, high],
		[door.to, small.to, low, small.low],
		[small.to, 2.02, low, high],
		[2.08, window.from, low, high],
		[window.from, window.to, low, window.low],
		[window.from, window.to, window.high, high],
		[window.to, long - 0.06, low, high],
	]);
	const deep = 2 * halfY;
	for (const side of [-1, 1])
		walls([side * halfX, -halfY], [side * halfX, halfY], 3 + side, [
			[0.06, 1.0, low, high],
			[1.0, 1.9, low, 0.9],
			[1.0, 1.9, 1.7, high],
			[1.9, deep - 0.06, low, high],
		]);
	walls([-halfX, halfY], [halfX, halfY], 5, [
		[0.06, 2.02, low, high],
		[2.08, long - 0.06, low, high],
	]);
	/** Paper behind bars, in a frame, with its middle at `at`; `along`: which way it is long. */
	const lights = (at: V, along: V, wide: number, tall: number, own: number) => {
		const inwards: V = [-Math.sign(at[0]) * along[2], 0, along[0]];
		const by = (l: number, h: number, w: number): V => [
			at[0] + along[0] * l + inwards[0] * w,
			at[1] + h,
			at[2] + along[2] * l + inwards[2] * w,
		];
		put(by(-wide / 2, 0, 0.012), by(wide / 2, 0, 0.012), [tall, 0.012], {
			stuff: "paper",
			shade: 0.95,
			seed: own,
		});
		for (const h of [-1, 1])
			put(
				by(-wide / 2 - 0.03, h * (tall / 2 + 0.012), -0.022),
				by(wide / 2 + 0.03, h * (tall / 2 + 0.012), -0.022),
				[0.04, 0.05],
				dark(1.05, own),
			);
		for (const l of [-1, 1])
			put(
				by(l * (wide / 2 + 0.012), -tall / 2, -0.02),
				by(l * (wide / 2 + 0.012), tall / 2, -0.02),
				[0.04, 0.04],
				dark(1.05, own + 1),
				along,
			);
		const bars = Math.round(wide / 0.13);
		for (let k = 1; k < bars; k++)
			tube(
				out,
				[-1, 1].map((h) => [
					place(...by((k / bars - 0.5) * wide, (h * tall) / 2, -0.026)),
					0.011,
				]),
				{ stuff: "bamboo", seed: k + own, sides: 6 },
			);
	};
	const front = (l: number) => l - halfX;
	for (const [k, one] of [window, small].entries())
		lights(
			[front((one.from + one.to) / 2), (one.low + one.high) / 2, -halfY],
			[1, 0, 0],
			one.to - one.from,
			one.high - one.low,
			11 + 3 * k,
		);
	for (const side of [-1, 1])
		lights([side * halfX, 1.3, -halfY + 1.45], [0, 0, 1], 0.9, 0.8, 19 + side);
	// The door: boards that slide before the opening, in their two grooves.
	put(
		[front(door.from) - 0.03, (door.low + door.high) / 2, -halfY - 0.055],
		[front(door.to) + 0.02, (door.low + door.high) / 2, -halfY - 0.055],
		[door.high - door.low + 0.03, 0.022],
		{ stuff: "plank", shade: 0.82, seed: seed % 50 },
	);
	for (const h of [door.low - 0.035, door.high + 0.035])
		put(
			[front(door.from) - 0.1, h, -halfY - 0.06],
			[front(door.to) + 0.72, h, -halfY - 0.06],
			[0.045, 0.06],
			dark(1, 23),
		);

	// The great roof, its ridge along the house.
	const [past, over] = [0.55, 0.62];
	const reach = halfY + over;
	const rise = (ridge - wall - 0.16) / halfY;
	const under = (y: number) => ridge - rise * Math.abs(y);
	for (const side of [-1, 1]) {
		const wide = halfX + past - (side < 0 ? 0 : 0.006);
		barkFace(
			out,
			place,
			[
				[-wide, under(reach), side * reach],
				[wide, under(reach), side * reach],
				[wide, ridge, 0],
				[-wide, ridge, 0],
			],
			[1, 0, 0],
			0.15,
			seed + side,
		);
		const rafters = 13;
		for (let k = 0; k <= rafters; k++) {
			const x = (k / rafters - 0.5) * 2 * (halfX + past - 0.09);
			put(
				[x, under(reach - 0.04) - 0.03, side * (reach - 0.04)],
				[x, under(0.03) - 0.03, side * 0.03],
				[0.05, 0.045],
				dark(1.05, 30 + k),
			);
		}
		// The gable: earth up to the roof, its edge a thin board.
		const x = side * halfX;
		boardIn(
			out,
			place,
			[
				[x + side * 0.03, wall + 0.1, -halfY + 0.02],
				[x + side * 0.03, wall + 0.1, halfY - 0.02],
				[x + side * 0.03, ridge - 0.07, 0],
			],
			[side, 0, 0],
			0.06,
			{ ...earth(1.02, 6), along: [0, 0, 1] },
		);
		tube(
			out,
			[
				[place(-halfX - past - 0.03, ridge + 0.2, side * 0.055), 0.05],
				[place(halfX + past + 0.03, ridge + 0.2, side * 0.055), 0.05],
			],
			{ stuff: "bamboo", seed: 41 + side, sides: 9 },
		);
	}
	put(
		[-halfX - past + 0.08, ridge - 0.1, 0],
		[halfX + past - 0.08, ridge - 0.1, 0],
		[0.11, 0.1],
		dark(1, 27),
	);
	// The lower one over the door, on two thin posts.
	const [near, far] = [-halfY - 1.12, -halfY - 0.03];
	const [x0, x1] = [-halfX - 0.12, 0.42];
	const [down, up] = [1.8, 2.14];
	barkFace(
		out,
		place,
		[
			[x0, down, near],
			[x1, down, near],
			[x1, up, far],
			[x0, up, far],
		],
		[1, 0, 0],
		0.08,
		seed + 5,
	);
	const slope = (up - down) / (far - near);
	for (const x of [x0 + 0.14, x1 - 0.14])
		tube(
			out,
			[
				[place(x, -0.05, near + 0.2), 0.042],
				[place(x, down + slope * 0.2 - 0.09, near + 0.2), 0.04],
			],
			{ stuff: "bark", shade: 0.95, seed: 8, sides: 8 },
		);
	put(
		[x0 + 0.03, down + slope * 0.2 - 0.062, near + 0.2],
		[x1 - 0.03, down + slope * 0.2 - 0.062, near + 0.2],
		[0.07, 0.06],
		dark(1, 28),
	);
	for (let k = 0; k <= 6; k++) {
		const x = x0 + 0.08 + ((x1 - x0 - 0.16) * k) / 6;
		tube(
			out,
			[
				[place(x, down + slope * 0.03 - 0.02, near + 0.03), 0.017],
				[place(x, up - 0.022, far), 0.017],
			],
			{ stuff: "bamboo", seed: 50 + k, sides: 6 },
		);
	}
	return out;
}
