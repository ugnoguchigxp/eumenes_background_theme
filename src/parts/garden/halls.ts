import { type V } from "../vector";
import { works, type Works } from "../works/shape";
import { joiner } from "./joiner";
import { hipEnds, hippedEnd } from "./hall-ends";
import { type Place, veranda } from "./kinds";
import type { Thing } from "./models";
import {
	boardIn,
	HALL_END,
	HIPPED,
	hall,
	ridgeEnd,
	ridgeOf,
	tiledFace,
	topOf,
} from "./roofs";

/** Which of a hall's ends one comes to over a path, that at its left and that at its right: there its roof is hipped. */
export type Hipped = readonly [left: boolean, right: boolean];

/**
 * All of a hall but its veranda (./built.ts): its end walls of plaster between dark posts, under which one comes onto
 * the veranda and leaves it, and the great roof. `place`: the court's.
 */
export function hallOf(place: Place, hipped: Hipped = [false, false]): Works {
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
		const hips = hipped[side < 0 ? 0 : 1];
		if (hips) hippedEnd(out, place, side);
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
		const foot = hips ? HIPPED.away - 0.04 : hall.eaves - 0.06;
		for (const [low, high] of [
			[foot, ridge + 0.02],
			[2 * ridge - foot, ridge - 0.02],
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
/** The tiles that close its ridge, and its hips. */
export const hallEnds = (
	place: Place,
	hipped: Hipped = [false, false],
): Thing[] =>
	[-1, 1].flatMap((side) => [
		...(hipped[side < 0 ? 0 : 1] ? hipEnds(place, side) : []),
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
	]);
