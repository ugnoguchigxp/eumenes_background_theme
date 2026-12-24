import { randomOf } from "../random";
import { mix, type V } from "../vector";
import { beam, works, type Works } from "../works/shape";
import type { Floor, Ground } from "./banks";
import { TERRACE, TOWER_FOOT } from "./grounds";
import { cutStones, paved } from "./paving";

/**
 * What a pagoda stands on: white gravel on a terrace with a rim of stone, laid stones all round its foot, and from
 * there to the way, which goes over the terrace too.
 */

/** From the pagoda's middle to where the laid stones round it end, and half the width of those that lead there. */
export const LAID = 12.2;
const LEADS = 1.8;
/** The rim's width, and how high it stands over the gravel's edge; the lower stones' width and height along what is laid. */
const RIM = { wide: 0.38, high: 0.13, foot: -1.2 } as const;
const KERB = { wide: 0.2, high: 0.035, foot: -0.3 } as const;
/** The gravel lies so much lower than what one goes on. */
const GRAVEL = -0.035;
const white: Floor = [0, 2, 0, 1];

type On = (x: number, h: number, z: number) => V;
/** Of each side: `x` along it and `out` from the middle, each as the one before it turned to the right. */
const sides: readonly ((x: number, h: number, out: number) => V)[] = [
	(x, h, out) => [x, h, out],
	(x, h, out) => [-out, h, x],
	(x, h, out) => [-x, h, -out],
	(x, h, out) => [out, h, -x],
];

/** Stones end to end from `a` to `b`, about `long` metres each, from `foot` up to `high`. */
function row(
	out: Works,
	at: (l: number, h: number) => V,
	[a, b]: readonly [number, number],
	{ wide, high, foot }: { wide: number; high: number; foot: number },
	long: number,
	random: () => number,
) {
	if (b - a < 0.1) return;
	const many = Math.max(1, Math.round((b - a) / long));
	for (let k = 0; k < many; k++) {
		const [from, to] = [k, k + 1].map((n) => mix(a, b, n / many)) as [
			number,
			number,
		];
		// (None lies quite as high as the next.)
		const top = high - 0.005 * random();
		beam(
			out,
			at(from + 0.004, (top + foot) / 2),
			at(to - 0.004, (top + foot) / 2),
			[top - foot, wide],
			{
				stuff: "dressed",
				shade: 0.82 + 0.26 * random(),
				seed: Math.floor(random() * 90),
			},
		);
	}
}

/**
 * The terrace round a pagoda that stands `aside` to the right of the way, straight there and `half` as wide as it is:
 * `on` tells its places, `x` metres further along the way than the pagoda's middle and `z` to the right of that.
 */
export function* terraceOf(
	on: On,
	aside: number,
	half: number,
	seed: number,
): Generator<void, { works: Works[]; gravel: Ground }> {
	const random = randomOf(seed, 487);
	const all: Works[] = [];
	const [edge, rim] = [TERRACE, TERRACE - RIM.wide / 2];
	/** The side that the way goes by on. */
	const near = aside > 0 ? 2 : 0;
	const far = Math.abs(aside);

	// Round its foot, two sides from corner to corner and two between them.
	const deep = LAID - TOWER_FOOT + 0.06;
	for (const [q, side] of sides.entries()) {
		const end = q % 2 ? TOWER_FOOT - 0.06 : LAID;
		all.push(
			paved(
				cutStones(2 * end, deep / 2, seed + 11 * q, 0.75),
				(l, w, h) => on(...side(l - end, h, LAID - deep / 2 + w)),
				{ seed: seed + q, round: 0.01 },
			),
		);
		yield;
	}
	// And from there to the way.
	const [from, to] = [LAID + 0.008, far - half - 0.012];
	all.push(
		paved(
			cutStones(to - from, LEADS, seed + 5, 0.75),
			(l, w, h) => on(...sides[near]!(-w, h, from + l)),
			{ seed: seed + 5, round: 0.01 },
		),
	);
	yield;

	const stones = works();
	const lead = LEADS + KERB.wide / 2 + 0.01;
	for (const [q, side] of sides.entries()) {
		const along =
			(out: number) =>
			(x: number, h: number): V =>
				on(...side(x, h, out));
		// The rim, open where the way comes on and goes off again: along that `x` is so much there.
		const crosses = q === 1 ? -aside : q === 3 ? aside : undefined;
		const [a, b] = [-edge, edge - RIM.wide];
		const runs =
			crosses === undefined
				? [[a, b] as const]
				: [
						[a, crosses - half - 0.012] as const,
						[crosses + half + 0.012, b] as const,
					];
		for (const run of runs) {
			row(stones, along(rim), run, { ...RIM, foot: -0.22 }, 1.5, random);
			row(
				stones,
				along(rim - 0.025),
				run,
				{ wide: RIM.wide - 0.05, high: -0.224, foot: RIM.foot },
				1.1,
				random,
			);
		}
		// Low ones round the laid stones, open where those lead to the way.
		const out = LAID + KERB.wide / 2 + 0.01;
		const [c, d] = [-out - KERB.wide / 2, out - KERB.wide / 2];
		if (q === near) {
			row(stones, along(out), [c, -lead - KERB.wide / 2], KERB, 1.1, random);
			row(stones, along(out), [lead + KERB.wide / 2, d], KERB, 1.1, random);
		} else row(stones, along(out), [c, d], KERB, 1.1, random);
	}
	const by = half + KERB.wide / 2 + 0.01;
	for (const s of [-1, 1]) {
		row(
			stones,
			(l, h) => on(...sides[near]!(s * lead, h, l)),
			[LAID + 0.01, far - by - KERB.wide / 2],
			KERB,
			1.1,
			random,
		);
		// Along the way itself: on the far side all of it, on this one but where they lead off.
		const end = edge - RIM.wide - 0.01;
		row(
			stones,
			(l, h) => on(s * l, h, -aside + Math.sign(aside) * by),
			[lead + KERB.wide / 2, end],
			KERB,
			1.1,
			random,
		);
		row(
			stones,
			(l, h) => on(s * l, h, -aside - Math.sign(aside) * by),
			[0, end],
			KERB,
			1.1,
			random,
		);
	}
	all.push(stones);
	yield;

	const inner = edge - RIM.wide / 2;
	const gravel: Ground = {
		places: sides.map((side) => on(...side(inner, GRAVEL, inner))),
		floors: [white, white, white, white],
		index: [0, 2, 1, 0, 3, 2],
	};
	return { works: all, gravel };
}
