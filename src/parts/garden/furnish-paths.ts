import { randomOf } from "../random";
import { add, mix, scale, type V } from "../vector";
import { tube, works, type Works } from "../works/shape";
import { canesOf } from "./bamboo";
import { pathBanks, together } from "./banks";
import { ELDER, elderOf, roped } from "./cedars";
import { laidStones } from "./furnish";
import { bankHigh, elderAt, halfAt, towerAt } from "./grounds";
import { CROWN } from "./grove-three";
import { placeAt } from "./kinds";
import type { GardenModel } from "./models";
import { pagodaOf } from "./pagoda";
import { cutStones, paved } from "./paving";
import { bridge, bridgeOf, type InPond, islandPine, shoreStones } from "./pond";
import { shoreHigh, toShore } from "./pond-shape";
import { pondSide } from "./pond-side";
import { avenueSide, cedarFeet, sceneryOf, withScenery } from "./scenery";
import { LONG, standing, towards, type Wayside } from "./standing";
import { LAID, terraceOf } from "./terrace";
import { censerOf, RIM } from "./incense";
import { type Beside, besideOf, type Span, type TourRoad } from "./tour";
import { hidesAny, nothingYet, yardOf } from "./yard";

/** What lies beside a path that has no gate: over a pond, to a pagoda, through bamboo and under old cedars. */
type Piece = (
	road: TourRoad,
	span: Span,
	origin: readonly [number, number],
	seed: number,
) => Generator<void, Wayside>;

/** Puts models beside the way there: `off` along the span and `u` to its right, on the ground. */
const placer =
	(road: TourRoad, span: Span, at: Beside) =>
	(
		model: GardenModel,
		off: number,
		u: number,
		more?: Parameters<typeof standing>[4],
	) => {
		const s = span.from + off;
		return standing(road, at, model, [s, u, bankHigh(span, s, u) - 0.05], more);
	};

/** Stones to a bridge of slabs, and the pond round it. */
export const pondPiece: Piece = function* (road, span, origin, seed) {
	const at = besideOf(road, origin);
	const long = span.to - span.from;
	const place: InPond = (l, v, h) => at(span.from + l, v * span.open, h);
	const stones = yield* laidStones(at, span, seed, [
		[0, 5.4, true],
		[5.4, bridge[0] - 0.02, false],
		[bridge[1] + 0.02, long - 5.4, false],
		[long - 5.4, long, true],
	]);
	const ground = yield* pathBanks(span, at);
	yield;
	const { heading } = road.at(span.from);
	const along = (turn: number): V => [
		Math.cos(heading + turn),
		0,
		Math.sin(heading + turn),
	];
	const up: V = [0, 1, 0];
	const on = placer(road, span, at);
	const pine = islandPine;
	const pineHigh = shoreHigh(pine[0], pine[1], 0) - 0.04;
	/** By the way, on the side where it hides nothing, if there is one. */
	const lantern = [-2.2, 2.2]
		.map((v) => v * span.open)
		.find((u) => !hidesAny(road, span.from + bridge[0] - 3.4, u, 0.3, 1.8));
	const scenery = nothingYet();
	const yard = yardOf(
		road,
		span,
		origin,
		{
			seed,
			side: span.open,
			high: (l, v) => bankHigh(span, span.from + l, v * span.open),
			dry: (l, v) => -toShore(l, v),
		},
		scenery,
	);
	yield* pondSide(yard, place, seed, scenery);
	const own: Wayside = {
		origin,
		...ground,
		works: [bridgeOf(place, seed), ...stones],
		things: [
			...shoreStones(seed).map(({ l, v, h, turn, ...more }) => ({
				...more,
				at: place(l, v, h),
				along: along(turn),
				up,
				// (Wet with the pond they are bare below; above it moss gets at them.)
				moss: 0.7,
			})),
			...(lantern === undefined
				? []
				: [on("lantern-tall", bridge[0] - 3.4, lantern)]),
		],
		trees: [
			{
				at: place(pine[0], pine[1], pineHigh),
				// Its long branch hangs out over the water to the bridge.
				turn: heading - span.open * (Math.PI / 2 - 0.35) - LONG,
			},
		],
		pond: { place, origin, seed },
	};
	return withScenery(own, scenery);
};

/** The tall lantern as it was made: how wide, how high and how deep. */
const LANTERN = [0.6, 1.8, 0.52] as const;
/** A wide way of laid stones between lanterns to the pagoda, and past it over its terrace. */
export const pagodaPiece: Piece = function* (road, span, origin, seed) {
	const at = besideOf(road, origin);
	const long = span.to - span.from;
	const [s, u] = towerAt(span);
	const [by, side] = [s - span.from, Math.sign(u)];
	const half = halfAt(span, s);
	const stones: Works[] = [];
	const lengths = 4;
	for (let k = 0; k < lengths; k++) {
		const from = (long * k) / lengths;
		stones.push(
			paved(
				cutStones(long / lengths, half, seed + k, 0.75),
				// (As narrow as other paths where it comes from one and goes on as one.)
				(l, w, h) => {
					const there = span.from + from + l;
					return at(there, (w / half) * halfAt(span, there), h);
				},
				{ seed: seed + k, round: 0.01 },
			),
		);
		yield;
	}
	const place = placeAt(at(s, u, 0), road.at(s).heading);
	const built = yield* pagodaOf(place);
	const terrace = yield* terraceOf(
		(x, h, z) => at(s + x, u + z, h),
		u,
		half,
		seed,
	);
	const { moss, land } = yield* pathBanks(span, at);
	yield;
	const on = placer(road, span, at);
	const scenery = nothingYet();
	avenueSide(
		yardOf(
			road,
			span,
			origin,
			{
				seed,
				side: 1,
				high: (l, u) => bankHigh(span, span.from + l, u),
				clear: 3.4,
			},
			scenery,
		),
		long,
	);
	yield;
	const lantern = (off: number, aside: number, size: number) =>
		standing(road, at, "lantern-tall", [span.from + off, aside, -0.05], {
			size: LANTERN.map((n) => n * size) as [number, number, number],
			moss: 0.5,
		});
	// Before its steps, by the way to them, incense burns.
	const burns = at(s, side * (Math.abs(u) - LAID + 1.6), 0);
	const own: Wayside = {
		origin,
		moss,
		land: together(land, terrace.gravel),
		smoke: [add(burns, [0, RIM - 0.05, 0])],
		works: [
			...stones,
			...built,
			...terrace.works,
			censerOf(burns, towards(road.at(s).heading)),
		],
		things: [
			// By the way to it two and two, and a large pair on the gravel before its steps.
			...[17, 31, 45, 59, 73].flatMap((off) =>
				[-1, 1].map((k) => lantern(off, k * (half + 0.62), 1)),
			),
			...[-1, 1].map((k) =>
				lantern(by + k * 3.1, side * (Math.abs(u) - LAID - 1.4), 1.6),
			),
			on("stone-low-a", 9, -side * 3.1, {
				size: [1.1, 0.7, 0.75],
				turn: 0.6,
			}),
			on("stone-low-c", long - 8, side * 3.4, {
				size: [1.25, 0.8, 0.8],
				turn: 1.7,
			}),
			on("stone-flat-a", long - 6.9, side * 2.9, {
				size: [0.7, 0.36, 0.5],
				turn: 0.4,
			}),
		],
	};
	return withScenery(own, scenery);
};

/** Posts by the way and bamboo tied to them, rails and uprights, so low that one looks over it. */
function fenceAlong(at: Beside, span: Span, from: number, to: number): Works[] {
	const all: Works[] = [];
	const step = 1.8;
	const many = Math.round((to - from) / step);
	const high = [0.24, 0.5, 0.76] as const;
	for (const side of [-1, 1]) {
		const out = works();
		const foot = (k: number, h: number, off = 0): V => {
			const s = span.from + from + ((to - from) * k) / many;
			return at(s, side * (halfAt(span, s) + 0.42 + off), h);
		};
		for (let k = 0; k <= many; k++) {
			tube(
				out,
				[
					[foot(k, -0.3), 0.036],
					[foot(k, 0.98), 0.034],
				],
				{ stuff: "bark", shade: 0.62, seed: k % 40, sides: 7 },
			);
			if (k === many) continue;
			for (const [n, h] of high.entries())
				tube(
					out,
					[
						// (Where one ends the next is tied to it: no two are as thick.)
						[foot(k - 0.03, h, 0.05), 0.0155 - 0.0025 * (k % 2)],
						[foot(k + 1.03, h, 0.05), 0.0155 - 0.0025 * (k % 2)],
					],
					{ stuff: "bamboo", shade: 1, seed: (k * 3 + n) % 60, sides: 6 },
				);
			for (let j = 1; j <= 4; j++) {
				// (By turns before the rails and behind them.)
				const off = j % 2 ? 0.05 - 0.031 : 0.05 + 0.031;
				tube(
					out,
					[
						[foot(k + j / 5, -0.05, off), 0.013],
						[foot(k + j / 5, 0.9 + 0.012 * (j % 3), off), 0.0125],
					],
					{ stuff: "bamboo", shade: 0.95, seed: (k * 5 + j) % 60, sides: 6 },
				);
				// (Tied round the rail itself, which goes straight where the way bends.)
				const [first, last] = [
					foot(k - 0.03, 0, 0.05),
					foot(k + 1.03, 0, 0.05),
				];
				const tie = (by: number, h: number): V => {
					const on = (j / 5 + by + 0.03) / 1.06;
					return add(add(scale(first, 1 - on), last, on), [0, 1, 0], h);
				};
				for (const h of [high[0], high[2]])
					tube(
						out,
						[
							[tie(-0.014, h), 0.021],
							[tie(0.014, h), 0.021],
						],
						{ stuff: "rope", shade: 0.28, seed: j, sides: 6 },
					);
			}
		}
		all.push(out);
	}
	return all;
}

/** A path of trodden earth among bamboo. */
export const bambooPiece: Piece = function* (road, span, origin, seed) {
	const at = besideOf(road, origin);
	const long = span.to - span.from;
	const fence = fenceAlong(at, span, 3.6, long - 3.6);
	yield;
	const ground = yield* pathBanks(span, at);
	yield;
	// (They count from the land's own middle: they stay where they are when the scene's moves.)
	const own = besideOf(road);
	const all = canesOf(span, own, seed);
	yield;
	const on = placer(road, span, at);
	const side = seed % 2 ? 1 : -1;
	/** What stands among them: how far along, and to which side. None grows through it. */
	const [lantern, stone, other] = [
		[long * 0.42, side * 2.3],
		[long * 0.42 + 0.8, side * 2.6],
		[long * 0.78, -side * 2.3],
	] as const;
	const stand = [lantern, stone, other].map(([off, u]) =>
		own(span.from + off, u, 0),
	);
	const canes = all.filter(({ at: foot }) =>
		stand.every((one) => Math.hypot(foot[0] - one[0], foot[2] - one[2]) > 0.5),
	);
	return {
		origin,
		...ground,
		works: fence,
		things: [
			on("lantern-planted", ...lantern),
			on("stone-low-c", ...stone, {
				size: [0.55, 0.38, 0.4],
				turn: 1,
			}),
			on("lantern-planted", ...other),
		],
		canes,
	};
};

/** Gravel among old cedars, to the oldest: a rope of straw is tied round it. */
export const cedarsPiece: Piece = function* (road, span, origin, seed) {
	const at = besideOf(road, origin);
	const elder = add(elderAt(at, span), [0, -0.03, 0]);
	const old = elderOf(elder, seed);
	yield;
	const s = span.from + 9;
	const wide = halfAt(span, s) + 0.45;
	const gate = roped(at(s, -wide, -0.03), at(s, wide, -0.03), seed);
	yield;
	const ground = yield* pathBanks(span, at);
	yield;
	const random = randomOf(seed, 463);
	const on = placer(road, span, at);
	const boulder = (off: number, u: number, long: number) =>
		on(random() < 0.5 ? "stone-low-a" : "stone-low-b", off, u, {
			size: [long, long * 0.55, long * 0.7],
			turn: random() * 6,
			moss: 1,
		});
	const scenery = yield* sceneryOf(road, span, origin);
	cedarFeet(
		yardOf(
			road,
			span,
			origin,
			{
				seed,
				side: 1,
				high: (l, u) => bankHigh(span, span.from + l, u),
				clear: 2.6,
			},
			scenery,
		),
	);
	yield;
	const own: Wayside = {
		origin,
		...ground,
		works: [...old, ...gate],
		things: [
			...[-1, 1].map((k) => on("lantern-tall", 13.5, k * 2.7)),
			boulder(19, -3.6, 1.5),
			boulder(20.4, -4.4, 0.8),
			boulder(17.5, 5.1, 1.1),
			boulder(41, -span.turn * 3.6, 0.9),
		],
		// Its crown: the tops of two cedars grown into one, over where its bare trunk ends.
		trees: [0, 1].map((k) => ({
			at: add(elder, [
				0.25 * k,
				mix(ELDER.high * 0.3, ELDER.high * 0.42, k),
				-0.2 * k,
			]),
			turn: 2.1 * k + (seed % 6),
			model: CROWN + k,
			size: 2.1 - 0.25 * k,
		})),
	};
	return withScenery(own, scenery);
};
