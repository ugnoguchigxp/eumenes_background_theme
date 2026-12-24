import { add, cross, dot, sub, unit, type V } from "../vector";
import { slab, tube, works, type Works } from "../works/shape";
import { joiner } from "./built";
import { court, type Place, veranda } from "./kinds";
import type { Thing } from "./models";

/** The hall's end walls stand so far from the middle of its veranda, along it. */
export const HALL_END = court.wide / 2 + veranda.past;
/**
 * The hall behind a veranda. Its great roof starts over the veranda's eaves and is steeper: `eaves` where it starts, how
 * high that is over the ground, how much it climbs for each metre inwards, and where its ridge runs; all by `away`.
 */
export const hall = {
	eaves: 0.92,
	high: 3.92,
	rise: 0.6,
	ridge: -6.2,
	/** Its back wall, and how far the roof reaches out past its end walls. */
	back: -12.6,
	past: 0.8,
} as const;
const topOf = (away: number) =>
	hall.high +
	hall.rise * (hall.eaves - hall.ridge - Math.abs(away - hall.ridge));

/** A board in a court's own axes with these corners, its face towards `out_`: whichever way round they are given. */
export function boardIn(
	out: Works,
	place: Place,
	corners: readonly V[],
	facing: V,
	thick: number,
	of: Omit<Parameters<typeof slab>[3], "along"> & { along: V },
) {
	const { way } = joiner(out, place);
	const at = corners.map((p) => place(...p));
	const normal = cross(sub(at[1]!, at[0]!), sub(at[2]!, at[0]!));
	slab(out, dot(normal, way(...facing)) < 0 ? at.reverse() : at, thick, {
		...of,
		along: way(...of.along),
	});
}

/** One face of a tiled roof: `low` and `high`, the ends of its eaves and of its ridge, `from` one side to the other. */
export function tiledFace(
	out: Works,
	place: Place,
	[lowA, lowB]: readonly [V, V],
	[highA, highB]: readonly [V, V],
	{ rows, seed }: { rows: number; seed: number },
) {
	const { way } = joiner(out, place);
	const own = [lowA, lowB, highB, highA].map((p) => place(...p)) as [
		V,
		V,
		V,
		V,
	];
	let normal = unit(cross(sub(own[1], own[0]), sub(own[3], own[0])));
	const up = normal[1] < 0 ? -1 : 1;
	normal = [normal[0] * up, normal[1] * up, normal[2] * up];
	const down = unit(sub(own[0], own[3]));
	slab(out, up < 0 ? [...own].reverse() : own, 0.07, {
		stuff: "tile",
		shade: 0.8,
		seed,
		along: down,
	});
	if (!rows) return;
	const long = Math.hypot(...sub(lowB, lowA));
	const along = way(...unit(sub(lowB, lowA)));
	const many = Math.floor((long - 0.14) / rows);
	const first = (long - many * rows) / 2;
	for (let k = 0; k <= many; k++) {
		const [foot, head] = [own[0], own[3]].map((p) =>
			add(add(p, along, first + k * rows), normal, 0.012),
		) as [V, V];
		tube(
			out,
			[
				[add(foot, down, 0.03), 0.066],
				[add(head, down, 0.02), 0.066],
			],
			{ stuff: "tile", shade: 1.05, seed: (k + seed) % 37, sides: 8 },
		);
	}
}

/** Flat tiles one on the other along a ridge from `a` to `b`, and round ones over them. */
export function ridgeOf(
	out: Works,
	place: Place,
	a: V,
	b: V,
	{ layers, wide }: { layers: number; wide: number },
) {
	const { put } = joiner(out, place);
	const each = 0.045;
	const along = Math.sign(b[0] - a[0]);
	const at = (p: V, h: number, on = 0): V => [
		p[0] + along * on,
		p[1] + h,
		p[2],
	];
	for (let k = 0; k < layers; k++)
		put(
			at(a, each * (k + 0.5)),
			at(b, each * (k + 0.5)),
			[each, wide * (k % 2 ? 0.8 : 1) * (1 - 0.04 * k)],
			{ stuff: "tile", shade: k % 2 ? 0.7 : 0.95, seed: 5 + k },
		);
	const top = each * layers + wide * 0.16;
	tube(
		out,
		[
			[place(...at(a, top, -0.02)), wide * 0.27],
			[place(...at(b, top, 0.02)), wide * 0.27],
		],
		{ stuff: "tile", seed: 6, sides: 9 },
	);
}

/** The tile that closes a ridge, at its end `at` and as large as is asked for; it looks the way `out_` goes. */
export function ridgeEnd(
	place: Place,
	at: V,
	out_: V,
	size: V,
	seed: number,
): Thing {
	const zero = place(0, 0, 0);
	const z = unit(sub(place(...out_), zero));
	return {
		model: "ridge-end",
		at: place(...at),
		along: cross([0, 1, 0], z),
		up: [0, 1, 0],
		size,
		moss: 0.1,
		seed,
	};
}

/**
 * All of a hall but its veranda (./built.ts): its end walls of plaster between dark posts, under which one comes onto
 * the veranda and leaves it, and the great roof. `place`: the court's.
 */
export function hallOf(place: Place): Works {
	const out = works();
	const { put } = joiner(out, place);
	const { up: floor } = veranda;
	const inner = -veranda.wide - 0.08;
	const [ridge, back] = [hall.ridge, hall.back];
	const dark = (shade: number, seed: number) =>
		({ stuff: "polished", shade, seed }) as const;
	const plaster = { stuff: "plaster", shade: 0.92, seed: 1 } as const;
	const upright: V = [0, 1, 0];
	/** The underside of the roof. */
	const under = (away: number) => topOf(away) - 0.16;
	for (const side of [-1, 1]) {
		const end = side * HALL_END;
		const facing: V = [side, 0, 0];
		// Over the way through it, and all along: a beam, and plaster from there up to the roof.
		put(
			[end, 3.36, 0.5],
			[end, 3.36, back + 0.04],
			[0.26, 0.19],
			dark(0.85, 3),
		);
		boardIn(
			out,
			place,
			[
				[end + side * 0.05, 3.4, 0.46],
				[end + side * 0.05, under(0.46), 0.46],
				[end + side * 0.05, under(ridge), ridge],
				[end + side * 0.05, under(back), back],
				[end + side * 0.05, 3.4, back],
			],
			facing,
			0.1,
			{ ...plaster, along: [0, 0, 1] },
		);
		for (const [up, from, to] of [
			[4.7, -1.5, -10.9],
			[6.1, -3.9, -8.5],
		] as const)
			put([end, up, from], [end, up, to], [0.22, 0.17], dark(0.85, 8));
		for (const away of [ridge - 2.4, ridge, ridge + 2.4])
			put(
				[end, 3.44, away],
				[end, under(away) - 0.02, away],
				[0.16, 0.165],
				dark(0.85, 14),
				[0, 0, 1],
			);
		// The wall below, beside the way: boards to the hip, plaster over them.
		boardIn(
			out,
			place,
			[
				[end + side * 0.04, 1.62, inner],
				[end + side * 0.04, 3.36, inner],
				[end + side * 0.04, 3.36, back + 0.01],
				[end + side * 0.04, 1.62, back + 0.01],
			],
			facing,
			0.08,
			{ ...plaster, along: [0, 0, 1] },
		);
		put([end, 0.93, inner - 0.02], [end, 0.93, back + 0.02], [1.42, 0.06], {
			stuff: "plank",
			shade: 0.62,
			seed: 5,
		});
		for (const up of [0.24, 1.64, 2.72])
			put(
				[end, up, inner - 0.04],
				[end, up, back + 0.03],
				[0.14, 0.15],
				dark(0.9, 6),
			);
		for (let k = 0; k <= 4; k++) {
			const away = inner + ((back - inner) * k) / 4;
			put(
				[end, 0.02, away],
				[end, 3.34, away],
				[0.2, 0.2],
				dark(0.95, 30 + k),
				[0, 0, 1],
			);
		}
		put(
			[end - side * 0.02, 0.02, -0.22],
			[end - side * 0.02, 3.34, -0.22],
			[0.17, 0.17],
			dark(1, 44),
			[0, 0, 1],
		);
		put([end - 0.2, 0.02, -0.22], [end + 0.16, 0.02, -0.22], [0.12, 0.38], {
			stuff: "dressed",
			shade: 0.9,
			seed: 3,
		});
		put([end, 0.06, inner + 0.16], [end, 0.06, back - 0.2], [0.24, 0.4], {
			stuff: "dressed",
			shade: 0.85,
			seed: 9,
		});
		// Between the last of the doors and the end.
		const door = side * 13;
		boardIn(
			out,
			place,
			[
				[door, floor, inner + 0.03],
				[end - side * 0.02, floor, inner + 0.03],
				[end - side * 0.02, 4.36, inner + 0.03],
				[door, 4.36, inner + 0.03],
			],
			[0, 0, 1],
			0.06,
			{ ...plaster, along: [1, 0, 0] },
		);
		// The roof's edge over the end: a board along either slope.
		const verge = side * (HALL_END + hall.past - 0.05);
		for (const [low, high] of [
			[hall.eaves - 0.06, ridge + 0.02],
			[2 * ridge - hall.eaves + 0.06, ridge - 0.02],
		] as const)
			put(
				[verge, topOf(low) - 0.24, low],
				[verge, topOf(high) - 0.24, high],
				// (Where they cross at the ridge one lies within the other.)
				[0.32, low > ridge ? 0.06 : 0.05],
				{ stuff: "plank", shade: 0.6, seed: 17 },
				[0, 1, 0],
			);
	}
	// Its back: boards below, plaster over them, between posts.
	const wall = (from: number, to: number, off: number): V[] => {
		const end = HALL_END + off / 3;
		return [
			[-end, from, back + off],
			[end, from, back + off],
			[end, to, back + off],
			[-end, to, back + off],
		];
	};
	boardIn(out, place, wall(1.6, under(back), -0.012), [0, 0, -1], 0.05, {
		...plaster,
		along: [1, 0, 0],
	});
	boardIn(out, place, wall(-0.05, 1.62, -0.03), [0, 0, -1], 0.05, {
		stuff: "plank",
		shade: 0.62,
		seed: 8,
		along: [1, 0, 0],
	});
	for (const up of [1.68, 3.1])
		put(
			[0.02 - HALL_END, up, back - 0.01],
			[HALL_END - 0.02, up, back - 0.01],
			[0.14, 0.14],
			dark(0.9, 7),
		);
	for (let k = 1; k < 6; k++) {
		const right = HALL_END * (k / 3 - 1);
		put(
			[right, -0.09, back],
			[right, under(back) - 0.03, back],
			[0.19, 0.19],
			dark(0.95, 50 + k),
			[0, 0, 1],
		);
	}
	const half = HALL_END + hall.past;
	const low = 2 * ridge - hall.eaves;
	const line = (up: number, away: number, wide = half): [V, V] => [
		[-wide, up, away],
		[wide, up, away],
	];
	/** (Under the ridge the two slopes run into each other: at their ends one lies within the other.) */
	for (const [eaves, rows, within] of [
		[hall.eaves, 0.27, 0],
		[low, 0, 0.006],
	] as const) {
		tiledFace(
			out,
			place,
			line(topOf(eaves), eaves, half - within),
			line(topOf(ridge), ridge, half - within),
			{ rows, seed: 3 },
		);
		// Boards under it.
		const inwards = eaves > ridge ? -0.05 : 0.05;
		boardIn(
			out,
			place,
			[
				...line(topOf(eaves) - 0.085, eaves + inwards, half - 0.035 - within),
				...line(topOf(ridge) - 0.085, ridge, half - 0.035 - within).reverse(),
			],
			upright,
			0.05,
			{ stuff: "plank", shade: 0.62, seed: 4, along: [1, 0, 0] },
		);
	}
	ridgeOf(out, place, ...line(topOf(ridge) - 0.02, ridge, half - 0.1), {
		layers: 9,
		wide: 0.46,
	});
	return out;
}
/** The tiles that close its ridge. */
export const hallEnds = (place: Place): Thing[] =>
	[-1, 1].map((side) =>
		ridgeEnd(
			place,
			[
				side * (HALL_END + hall.past - 0.12),
				topOf(hall.ridge) - 0.1,
				hall.ridge,
			],
			[side, 0, 0],
			[1.15, 0.86, 0.24],
			7 + side,
		),
	);
