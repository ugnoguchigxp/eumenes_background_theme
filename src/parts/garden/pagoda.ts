import { clamp, mix, type V } from "../vector";
import { tube, works, type Works } from "../works/shape";
import { joiner } from "./joiner";
import { TOWER_FOOT } from "./grounds";
import { boardIn } from "./roofs";
import type { Place } from "./kinds";
import { sheet } from "./sheets";

/**
 * A pagoda of five roofs, as high as the highest that stand (Toji's is 55 m), seen from the ground and from afar. Its
 * axes: `right`, up from the ground, and `away`, from the middle of its foot. Its body is 9.2 m wide at the ground and
 * 0.65 of that at the top, as the old ones are.
 *
 * All measures here are for one `SIZE` times smaller: they are made that much larger where it is put together.
 */
const SIZE = 2;
const STORIES = 5;
const [WIDE, NARROWS] = [4.6, 0.65];
/** How high its stone foot is, the first story's floor over the ground, and from one floor to the next. */
const FOOT = 0.95;
const NEXT = 2.82;

/** One of its stories: half its body's width; the heights of its floor, its posts' heads and the plate its rafters lie on. */
type Story = {
	half: number;
	floor: number;
	head: number;
	plate: number;
	/** Its roof: half its width at the eaves and where it goes in under the next story, and how high it is there. */
	eaves: number;
	low: number;
	inner: number;
	high: number;
};
const stories: readonly Story[] = Array.from({ length: STORIES }, (_, k) => {
	const halfOf = (n: number) =>
		(WIDE / 2) * mix(1, NARROWS, Math.min(1, n / (STORIES - 1)));
	const half = halfOf(k);
	const tall = k ? 1.12 : 2.6;
	const floor = k ? FOOT + 4.62 + NEXT * (k - 1) : FOOT;
	const head = floor + tall;
	const plate = head + 0.86;
	const eaves = half + 2.12 - 0.05 * k;
	const low = plate - 0.33;
	const top = k === STORIES - 1;
	return {
		half,
		floor,
		head,
		plate,
		eaves,
		low,
		inner: top ? 0.34 : halfOf(k + 1) + 0.26,
		high: top ? low + 2.5 : FOOT + 4.62 + NEXT * k - 0.04,
	};
});
/** Over the ground: the last roof's top, and its finial's. */
const PEAK = stories.at(-1)!.high;
/** In metres: how high it is, and each story's floor. */
export const PAGODA = {
	high: SIZE * (PEAK + 7.3),
	floors: stories.map(({ floor }) => SIZE * floor),
} as const;
/** From row to row of its tiles, and from rafter to rafter. */
const [ROW, RAFTER] = [0.18, 0.17];

/** Its corners rise by so much, from this share of the way out from the middle of a side. */
const LIFT = 0.27;
const LEVEL = 0.3;
const lift = (p: number) =>
	LIFT * clamp((Math.abs(p) - LEVEL) / (1 - LEVEL)) ** 2.7;

type Turned = (x: number, h: number, out: number) => V;
const upright: V = [0, 1, 0];
/** Of each side: `x` along it, up, and `out` from the pagoda's middle. */
const sides = ([0, 1, 2, 3] as const).map((q): Turned => {
	const [c, s] = [
		[1, 0],
		[0, 1],
		[-1, 0],
		[0, -1],
	][q]! as [number, number];
	return (x, h, out) => [x * c - out * s, h, x * s + out * c];
});
const red = (shade: number, seed = 1) =>
	({ stuff: "vermilion", shade, seed: 100 + seed }) as const;
const bronze = (shade: number, seed: number) =>
	({ stuff: "iron", shade, seed }) as const;

/** What it is put together with: how thick each part is grows with the rest. */
function frame(out: Works, place: Place) {
	const { put, way } = joiner(out, place);
	type Bent = Parameters<typeof sheet>;
	type Board = Parameters<typeof boardIn>;
	return {
		way,
		put(...[a, b, [tall, wide], of, up]: Parameters<typeof put>) {
			put(a, b, [tall * SIZE, wide * SIZE], of, up);
		},
		pipe(
			line: readonly (readonly [at: V, radius: number])[],
			of: Parameters<typeof tube>[2],
		) {
			tube(
				out,
				line.map(([at, radius]) => [at, radius * SIZE] as const),
				of,
			);
		},
		bent(...[at, parts, facing, of, grain]: Tail<Bent>) {
			sheet(out, at, parts, facing, of, (s, t) => {
				const [along, across] = grain(s, t);
				return [along * SIZE, across * SIZE];
			});
		},
		board(corners: Board[2], facing: V, thick: number, of: Board[5]) {
			boardIn(out, place, corners, facing, thick * SIZE, of);
		},
	};
}
type Tail<T extends unknown[]> = T extends [unknown, ...infer Rest]
	? Rest
	: never;

/** The roof's upper face on one side: `p` from corner to corner, -1 to 1, and `t` from the eaves up. */
function roofAt(story: Story, p: number, t: number, over = 0): V {
	const { eaves, inner, low, high } = story;
	const wide = mix(eaves, inner, t);
	return [
		p * wide,
		// (Flatter at the eaves than further up.)
		low +
			0.2 +
			over +
			(high - low - 0.2) * (0.68 * t + 0.32 * t * t) +
			lift(p) * (1 - t) ** 1.7,
		wide,
	];
}

/** Tiles over one story, and the boards and rafters that bear them. */
function roofOf(out: Works, place: Place, story: Story) {
	const { eaves, inner, plate, low, half } = story;
	const { put, way, pipe, bent } = frame(out, place);
	for (const [q, turned] of sides.entries()) {
		const to = (v: V) => place(...turned(...v));
		const facing = way(...turned(0, 1, 0.5));
		bent(
			(s, t) => to(roofAt(story, s * 2 - 1, t)),
			[14, 6],
			facing,
			{ stuff: "tile", shade: 0.8, seed: 3 + q },
			(s, t) => [t * (eaves - inner) * 1.2, (s - 0.5) * 2 * eaves],
		);
		// Round tiles in rows, straight up from the eaves till they come to a corner's ridge.
		const rows = Math.floor((2 * eaves - 0.2) / ROW);
		for (let r = 0; r <= rows; r++) {
			const x = (r - rows / 2) * ROW;
			const end = Math.min(1, (eaves - Math.abs(x) - 0.05) / (eaves - inner));
			if (end < 0.04) continue;
			const parts = Math.max(1, Math.round(end * 4));
			pipe(
				Array.from({ length: parts + 1 }, (_, j) => {
					const t = mix(-0.018, end, j / parts);
					const at = roofAt(story, x / mix(eaves, inner, t), t, 0.012);
					return [to(at), 0.043] as const;
				}),
				{ stuff: "tile", shade: 1.05, seed: (r + q) % 37, sides: 6 },
			);
		}
		// Down each corner a ridge, thicker where it ends.
		const corner = (t: number, over: number): V => roofAt(story, 1, t, over);
		pipe(
			[0.05, 0.3, 0.6, 1].map((t) => [to(corner(t, 0.1)), 0.105] as const),
			{ stuff: "tile", shade: 0.92, seed: 5, sides: 8 },
		);
		pipe(
			[0.02, 0.1, 0.17].map(
				(t, j) => [to(corner(t, 0.17 + 0.03 * (2 - j))), 0.085] as const,
			),
			{ stuff: "tile", shade: 1, seed: 7, sides: 8 },
		);
		// Under the tiles: boards, on two rows of rafters, the outer ones on the inner ones' ends.
		const reach = eaves - 0.07;
		const under = (p: number, t: number, down: number): V => {
			const off = mix(half - 0.1, reach, t);
			return [
				p * off,
				mix(plate + 0.13, low + 0.13, t) + lift(p) * t ** 1.7 - down,
				off,
			];
		};
		bent(
			(s, t) => to(under(s * 2 - 1, t, 0)),
			[14, 4],
			way(...turned(0, -1, 0)),
			{ stuff: "plaster", shade: 0.8, seed: 2 },
			(s, t) => [s * 2 * eaves, t * 2],
		);
		// (What closes the eaves between those boards and the tiles.)
		bent(
			(s, t) => {
				const p = s * 2 - 1;
				const [x, h, off] = under(p, 1, 0.05);
				return to([
					x,
					mix(h, roofAt(story, p, 0)[1] + 0.01, t),
					off + 0.035 * t,
				]);
			},
			[14, 1],
			way(...turned(0, 0, 1)),
			red(0.8),
			(s, t) => [s * 2 * eaves, t * 0.2],
		);
		const many = Math.floor(reach / RAFTER);
		for (let r = -many; r <= many; r++) {
			const x = r * RAFTER;
			const on = (from: number, until: number, down: number, wide: number) => {
				// (By the corner a rafter starts where it leaves the one along that.)
				const least = clamp((Math.abs(x) - half + 0.16) / (reach - half + 0.1));
				const [a, b] = [Math.max(from, least), until];
				if (b - a < 0.04) return;
				const at = (t: number): V => {
					const off = mix(half - 0.1, reach, t);
					return turned(...under(x / off, t, down));
				};
				put(at(a), at(b), [0.08, wide], red(0.94, r + 60));
			};
			on(0, 0.62, 0.115, 0.066);
			on(0.5, 0.985, 0.045, 0.057);
		}
		const hip = (t: number, down: number): V =>
			turned(...under(0.985, t, down));
		put(hip(0, 0.1), hip(0.97, 0.08), [0.16, 0.12], red(0.9, 3));
		// Under its end hangs a bell.
		const [x, h, off] = hip(0.955, 0.16);
		pipe(
			(
				[
					[0.02, 0.008],
					[-0.07, 0.01],
					[-0.075, 0.034],
					[-0.1, 0.05],
					[-0.26, 0.068],
					[-0.262, 0.05],
				] as const
			).map(([down, radius]) => [place(x, h + down, off), radius] as const),
			{ ...bronze(0.95, 7), sides: 8 },
		);
		put(
			[x, h - 0.24, off],
			[x, h - 0.42, off],
			[0.07, 0.008],
			bronze(1, 8),
			[1, 0, 0],
		);
	}
}

/** One set of brackets on a post: arms that reach out step by step under the roof, blocks between them. */
function brackets(
	out: Works,
	place: Place,
	story: Story,
	turned: Turned,
	x: number,
	corner = false,
) {
	const { put } = frame(out, place);
	const { half, head } = story;
	// (Those at a corner go out aslant, along both its sides at once.)
	const far = corner ? Math.SQRT2 : 1;
	const at = (along: number, h: number, off: number): V =>
		corner
			? turned(
					half + (off * far) / Math.SQRT2 - along / Math.SQRT2,
					head + h,
					half + (off * far) / Math.SQRT2 + along / Math.SQRT2,
				)
			: turned(x + along, head + h, half + off);
	const cube = (
		along: number,
		h: number,
		off: number,
		size: number,
		tall: number,
	) =>
		put(
			at(along - size / 2, h, off),
			at(along + size / 2, h, off),
			[tall, size],
			red(1.02, 5),
		);
	cube(0, 0.1, 0, 0.27, 0.17);
	for (const [step, h] of [0.24, 0.45, 0.66].entries()) {
		const off = 0.3 * (step + 1);
		put(at(0, h, -0.12), at(0, h, off + 0.09), [0.12, 0.095], red(0.95, step));
		if (!corner || step === 2) {
			const wide = corner ? 0.3 : 0.38;
			put(
				at(-wide, h + 0.012, off - 0.3),
				at(wide, h + 0.012, off - 0.3),
				[0.11, 0.09],
				red(0.98, step + 8),
			);
			for (const a of [-wide + 0.07, wide - 0.07])
				cube(a, h + 0.1, off - 0.3, 0.13, 0.085);
		}
		cube(0, h + 0.1, off, 0.14, 0.088);
	}
}

/** A story's body: posts, beams, white walls, a door in the middle of each side, brackets, and a rail round the upper ones. */
function bodyOf(out: Works, place: Place, story: Story, k: number) {
	const { half, floor, head } = story;
	const { put, way, pipe, bent, board } = frame(out, place);
	const bay = half / 3;
	const post = k ? 0.1 : 0.145;
	const foot = k ? floor - 0.3 : floor - 0.03;
	for (const [q, turned] of sides.entries()) {
		/** Where two sides' beams cross, the one lies a little higher. */
		const lies = (q % 2) * 0.004;
		// (The post at the end of a side is the next side's first.)
		for (const x of [-half, -bay, bay])
			pipe(
				[
					[place(...turned(x, foot, half)), post],
					[place(...turned(x, head, half)), post * 0.95],
				],
				{ ...red(1, 9), sides: 10 },
			);
		const along = (
			h: number,
			off: number,
			tall: number,
			deep: number,
			shade: number,
			past = 0,
		) =>
			put(
				turned(-half - past, h + lies, half + off),
				turned(half + past, h + lies, half + off),
				[tall, deep],
				red(shade, 4),
			);
		const thick = post * 1.5;
		along(floor + 0.09, 0, 0.17, thick + 0.09, 0.9);
		along(head - 0.32, 0, 0.13, thick + 0.05, 0.92);
		along(head - 0.075, 0, 0.13, thick - 0.03, 0.9);
		along(head + 0.018, 0, 0.055, thick + 0.07, 0.95, 0.2);
		// What lies on the brackets' ends, step by step, and the plate under the rafters.
		along(head + 0.45 + 0.155, 0.302, 0.085, 0.08, 0.9, 0.3);
		along(head + 0.66 + 0.155, 0.602, 0.085, 0.08, 0.9, 0.6);
		along(head + 0.66 + 0.16, 0.902, 0.1, 0.1, 0.95, 0.95);
		const [low, high] = [floor + 0.14, head - 0.02 - lies];
		const panel = (
			from: number,
			to: number,
			off: number,
			of: Parameters<typeof boardIn>[5],
		) =>
			board(
				[
					turned(from, low, half + off),
					turned(to, low, half + off),
					turned(to, high, half + off),
					turned(from, high, half + off),
				],
				turned(0, 0, 1),
				0.054,
				of,
			);
		const white = {
			stuff: "plaster",
			shade: 0.96,
			seed: 1,
			along: upright,
		} as const;
		// (They end within the posts.)
		panel(0.07 - half, -bay, -0.01, white);
		panel(bay, half - 0.07, -0.01, white);
		panel(-bay, bay, -0.03, {
			stuff: "polished",
			shade: 0.8,
			seed: 3,
			along: upright,
		});
		// The leaves of its door, and beside them windows of upright bars.
		for (const side of [-1, 1]) {
			const [a, b] = [side * 0.025, side * (bay - post - 0.02)];
			put(
				turned((a + b) / 2, low + 0.02, half - 0.012),
				turned((a + b) / 2, head - 0.4, half - 0.012),
				[Math.abs(b - a), 0.05],
				red(0.82, 6),
				turned(1, 0, 0),
			);
			// Bands across them, and on the lowest story's a row of bosses to each.
			const [least, most] = [low + 0.02, head - 0.4];
			for (const share of k ? [0.12, 0.88] : [0.06, 0.35, 0.65, 0.94]) {
				const h = mix(least, most, share);
				put(
					turned(a + side * 0.006, h, half + 0.018),
					turned(b - side * 0.006, h, half + 0.018),
					[k ? 0.07 : 0.1, 0.03],
					red(0.74, 7),
				);
				if (!k)
					for (const t of [0.14, 0.38, 0.62, 0.86])
						put(
							turned(mix(a, b, t) - 0.022, h, half + 0.038),
							turned(mix(a, b, t) + 0.022, h, half + 0.038),
							[0.044, 0.024],
							bronze(0.85, 5),
						);
			}
			if (k) continue;
			const [from, to] = [bay + 0.3, half - 0.3];
			const [sill, lintel] = [floor + 1.02, head - 0.56];
			board(
				[
					turned(side * from, sill, half - 0.002),
					turned(side * to, sill, half - 0.002),
					turned(side * to, lintel, half - 0.002),
					turned(side * from, lintel, half - 0.002),
				],
				turned(0, 0, 1),
				0.02,
				{ stuff: "polished", shade: 0.55, seed: 3, along: upright },
			);
			for (const h of [sill, lintel])
				put(
					turned(side * (from - 0.06), h, half + 0.02),
					turned(side * (to + 0.06), h, half + 0.02),
					[0.09, 0.08],
					red(0.9, 2),
				);
			const bars = 7;
			for (let j = 0; j <= bars; j++) {
				const x = side * mix(from, to, j / bars);
				put(
					turned(x, sill + 0.01, half + 0.018),
					turned(x, lintel - 0.01, half + 0.018),
					[0.045, 0.045],
					{ stuff: "polished", shade: 1.25, seed: j },
					turned(1, 0, 0),
				);
			}
		}
		// White between the brackets, up to the plate that lies furthest out.
		bent(
			(s, t) =>
				place(
					...turned(
						(s * 2 - 1) * mix(half, half + 0.9, t),
						head + mix(0.05, 0.84, t),
						mix(half - 0.02, half + 0.86, t ** 1.5),
					),
				),
			[1, 3],
			way(...turned(0, -0.4, 1)),
			{ stuff: "plaster", shade: 0.6, seed: 1 },
			(s, t) => [s * 2 * half, t],
		);
		for (const x of [-bay, bay]) brackets(out, place, story, turned, x);
		brackets(out, place, story, turned, half, true);
		if (!k) continue;
		// The rail that goes round it.
		const rail = half + 0.34;
		put(
			turned(-rail - 0.04, floor + 0.005 + lies, rail - 0.16),
			turned(rail + 0.04, floor + 0.005 + lies, rail - 0.16),
			[0.07, 0.42],
			red(0.86, 3),
		);
		for (const [h, tall, past] of [
			[0.13, 0.06, 0.02],
			[0.3, 0.05, 0.02],
			[0.47, 0.065, 0.2],
		] as const)
			put(
				turned(-rail - past, floor + h + lies, rail),
				turned(rail + past, floor + h + lies, rail),
				[tall, 0.055],
				red(0.96, 2),
			);
		const stands = 10;
		for (let j = 0; j < stands; j++) {
			const x = mix(-rail, rail, j / stands);
			put(
				turned(x, floor + 0.04, rail),
				turned(x, floor + 0.5, rail),
				[0.06, 0.062],
				red(1, 2),
				turned(1, 0, 0),
			);
		}
	}
}

/** The stone foot it stands on, and steps up to it on each side. */
function footOf(out: Works, place: Place) {
	const { put } = frame(out, place);
	const wide = TOWER_FOOT / SIZE;
	const stone = (shade: number, seed: number) =>
		({ stuff: "dressed", shade, seed }) as const;
	put(
		[-wide + 0.1, 0.23, 0],
		[wide - 0.1, 0.23, 0],
		[1.22, 2 * wide - 0.2],
		stone(0.78, 5),
	);
	put(
		[-wide + 0.05, FOOT - 0.12, 0],
		[wide - 0.05, FOOT - 0.12, 0],
		[0.16, 2 * wide - 0.1],
		stone(0.7, 6),
	);
	const EDGE = 0.44;
	for (const [q, turned] of sides.entries()) {
		// Its upper edge stands out a little: slabs, end to end, and one round its foot.
		const [from, to] = [-wide, wide - EDGE];
		const many = 9;
		for (let k = 0; k < many; k++) {
			const [a, b] = [k, k + 1].map((n) => mix(from, to, n / many));
			put(
				turned(a! + 0.003, FOOT - 0.09, wide - EDGE / 2),
				turned(b! - 0.003, FOOT - 0.09, wide - EDGE / 2),
				[0.18, EDGE],
				stone(0.96 + 0.06 * ((k * 5 + q * 3) % 4), 9 + k + q * 11),
			);
			put(
				turned(a! + (k ? 0.003 : 0.014), -0.06, wide - EDGE / 2 - 0.005),
				turned(b! - 0.003, -0.06, wide - EDGE / 2 - 0.005),
				[0.34, EDGE - 0.01],
				stone(0.88 + 0.05 * ((k * 3 + q) % 4), 50 + k + q * 7),
			);
		}
		// (Where two sides' stand in one another at a corner, the one is a little shorter.)
		const less = (q % 2) * 0.004;
		for (const k of [-2, -1, 0, 1, 2, 2.48, -2.48])
			put(
				turned(k * 1.5, less - 0.35, wide - 0.07),
				turned(k * 1.5, FOOT - 0.18 - less, wide - 0.07),
				[0.2, 0.1],
				stone(0.95, 11 + q),
				turned(1, 0, 0),
			);
		const steps = 10;
		for (let k = 0; k < steps; k++) {
			const high = (FOOT * (steps - k)) / (steps + 1);
			// (Each goes a little deeper than the one over it, and is a little narrower.)
			const [low, half] = [-0.2 - 0.005 * k, 0.95 - 0.0015 * k];
			const off = wide + 0.07 + k * 0.155;
			put(
				turned(-half, (high + low) / 2, off),
				turned(half, (high + low) / 2, off),
				[high - low, 0.16 + 0.002 * k],
				stone(0.94 + 0.03 * (k % 2), 20 + k),
			);
		}
		for (const side of [-1, 1])
			put(
				turned(side * 1.08, FOOT - 0.13, wide + 0.02),
				turned(side * 1.08, 0.02, wide + 1.62),
				[0.3, 0.24],
				stone(0.98, 31),
			);
	}
}

/** What stands on its last roof: a box and a bowl of bronze, nine rings on a pole, and flames of openwork over them. */
function finialOf(out: Works, place: Place) {
	const { put, way, pipe, bent } = frame(out, place);
	const pole = (
		list: readonly (readonly [high: number, radius: number])[],
		sides_ = 12,
	) =>
		pipe(
			list.map(([h, r]) => [place(0, PEAK + h, 0), r] as const),
			{ ...bronze(0.95, 3), sides: sides_ },
		);
	put(
		[-0.42, PEAK + 0.12, 0],
		[0.42, PEAK + 0.12, 0],
		[0.5, 0.84],
		bronze(0.9, 1),
	);
	put(
		[-0.47, PEAK + 0.4, 0],
		[0.47, PEAK + 0.4, 0],
		[0.07, 0.94],
		bronze(1, 2),
	);
	pole([
		[0.43, 0.36],
		[0.6, 0.35],
		[0.76, 0.25],
		[0.86, 0.09],
	]);
	pole([
		[0.84, 0.08],
		[0.94, 0.26],
		[1.0, 0.3],
	]);
	pole([
		[0.9, 0.065],
		[7.05, 0.04],
	]);
	/** A hoop as high as a hand is long, so that it is seen from far below. */
	const ring = (h: number, radius: number, high: number) =>
		bent(
			(s, t) => {
				// (Up its outer face, over its rim and down its inner one.)
				const at = [
					[radius, h - high / 2],
					[radius, h + high / 2],
					[radius - 0.05, h + high / 2],
					[radius - 0.05, h - high / 2],
					[radius, h - high / 2],
				] as const;
				const k = Math.min(3, Math.floor(t * 4));
				const [r, up] = [0, 1].map((n) =>
					mix(at[k]![n]!, at[k + 1]![n]!, t * 4 - k),
				) as [number, number];
				const a = s * Math.PI * 2;
				return place(Math.cos(a) * r, PEAK + up, Math.sin(a) * r);
			},
			[16, 4],
			way(1, 1, 0),
			bronze(0.95, 4),
			(s, t) => [s * 2.7, t * 0.36],
		);
	for (let k = 0; k < 9; k++) {
		const h = 1.35 + k * 0.42;
		const radius = 0.44 - 0.017 * k;
		ring(h, radius, 0.13);
		for (const a of [0, Math.PI / 2])
			put(
				[-Math.cos(a) * radius, PEAK + h + 0.001 * a, -Math.sin(a) * radius],
				[Math.cos(a) * radius, PEAK + h + 0.001 * a, Math.sin(a) * radius],
				[0.035, 0.03],
				bronze(0.9, 2),
			);
	}
	for (const a of [0, Math.PI / 2]) {
		const [c, s] = [Math.cos(a), Math.sin(a)];
		for (const side of [-1, 1])
			for (const [low, high, wide] of [
				[5.25, 6.15, 0.34],
				[5.45, 5.95, 0.2],
			] as const)
				pipe(
					[
						[low, 0.02],
						[mix(low, high, 0.35), wide],
						[mix(low, high, 0.7), wide * 0.72],
						[high, 0.03],
					].map(
						([h, r]) =>
							[place(side * r! * c, PEAK + h!, side * r! * s), 0.03] as const,
					),
					{ ...bronze(1.05, 6), sides: 5 },
				);
	}
	for (const [h, r] of [
		[6.42, 0.1],
		[6.9, 0.13],
	] as const)
		pole(
			[
				[h - r, 0.012],
				[h - r * 0.6, r * 0.8],
				[h, r],
				[h + r * 0.6, r * 0.8],
				[h + r * (r > 0.12 ? 1.9 : 1), 0.012],
			],
			10,
		);
}

/** All of it, story by story: a picture may be drawn each time it yields. */
export function* pagodaOf(on: Place): Generator<void, Works[]> {
	const place: Place = (right, up, away) =>
		on(right * SIZE, up * SIZE, away * SIZE);
	const all: Works[] = [];
	for (const [k, story] of stories.entries()) {
		const body = works();
		if (!k) footOf(body, place);
		bodyOf(body, place, story, k);
		all.push(body);
		yield;
		const roof = works();
		roofOf(roof, place, story);
		if (k === STORIES - 1) finialOf(roof, place);
		all.push(roof);
		yield;
	}
	return all;
}
