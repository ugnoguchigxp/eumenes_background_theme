/** A lift for passengers, in a tower of steel and glass: the car goes between two floors by the second alone. */
import { seeded } from "../limits";
import {
	board,
	type Built,
	built,
	frame,
	type Of,
	type P,
	quad,
	toned,
} from "../house/pieces";
import { type Asked, understood, type Values } from "../values";
import { gently, type V } from "../vector";
import type { Climb, Moving, Paint } from "./kind";

export const liftValues = {
	rise: { means: "how high it goes up", usual: 5.4, least: 2.6, most: 14 },
	wide: {
		means: "how wide its car is inside; 1.4 lets a wheelchair turn",
		usual: 1.4,
		least: 1.4,
		most: 2.4,
	},
	deep: {
		means: "how deep its car is inside",
		usual: 1.35,
		least: 1.35,
		most: 2.4,
	},
	door: { means: "how wide its door is", usual: 0.9, least: 0.8, most: 1.2 },
	through: {
		means:
			"whether one leaves it above on its other side, 0 or 1: then nobody has to turn round in it",
		usual: 1,
		least: 0,
		most: 1,
		whole: true,
	},
	glazed: {
		means: "whether one can see into it, 0 or 1",
		usual: 1,
		least: 0,
		most: 1,
		whole: true,
	},
} as const satisfies Values;
export type LiftAsked = Asked<typeof liftValues>;

/** From the car to the outside of its tower, at the sides and at a door. */
const [SIDE, DOOR] = [0.36, 0.3] as const;
/** The car's height inside, the doors', and what the tower has over the upper floor. */
const [CAR, HIGH, OVER] = [2.3, 2.05, 3.5] as const;
/** Metres in a second at the most; how long its doors take, and stay open; and it waits before it goes. */
const [SPEED, SLIDES, OPEN, WAITS] = [0.75, 2.2, 7, 1.2] as const;

/** Where the car is, from 0 to 1, and how far its doors are open below and above, 0 to 1. */
export function liftAt(rise: number, seed: number, second: number) {
	const goes = rise / SPEED + 2;
	const stays = SLIDES * 2 + OPEN + WAITS * 2;
	const all = 2 * (goes + stays);
	const t = (((second + ((seed * 7.31) % all)) % all) + all) % all;
	const doors = (at: number) => {
		const u = at - WAITS;
		if (u < 0 || u > stays - 2 * WAITS) return 0;
		return Math.min(
			gently(u / SLIDES),
			gently((stays - 2 * WAITS - u) / SLIDES),
		);
	};
	if (t < stays) return { up: 0, below: doors(t), above: 0 };
	if (t < stays + goes)
		return { up: gently((t - stays) / goes), below: 0, above: 0 };
	if (t < 2 * stays + goes)
		return { up: 1, below: 0, above: doors(t - stays - goes) };
	return { up: 1 - gently((t - 2 * stays - goes) / goes), below: 0, above: 0 };
}

const PANE: Of = { stuff: "pane", tint: [0.62, 0.67, 0.67], seed: 0 };
export function lift(
	asked: Readonly<Record<string, unknown>>,
	seed: number,
	paint: Paint = [0.6, 0.61, 0.61],
): Climb {
	seeded(seed);
	const { rise, wide, deep, door, through, glazed } = understood(
		liftValues,
		asked,
	);
	const [shape, panes] = [built(), built()];
	const f = frame([0, 0, 0]);
	const [half, back] = [wide / 2 + SIDE, -(deep + 2 * DOOR)];
	const top = rise + OVER;
	const steel: Of = { stuff: "iron", tint: paint, seed: 50 };
	const wall: Of = { stuff: "paint", tint: toned(paint, 1.04), seed: 51 };
	const gap = door / 2 + 0.06;
	const post = 0.12;
	for (const x of [-half, half - post])
		for (const z of [back, -post])
			board(shape, f, [x, 0, z], [x + post, top, z + post], steel, {
				but: "d",
			});
	/** A door's place on a side: at the front below, and above at the back or at the front too. */
	const doors = [
		{ y: 0, front: true },
		{ y: rise, front: !through },
	];
	const levels = [
		0.35,
		...Array.from(
			{ length: Math.ceil((top - 0.6) / 1.9) },
			(_, k) => 0.35 + 1.9 * (k + 1),
		).filter((y) => y < top - 0.7),
		top - 0.25,
	];
	const holed = (front: boolean) => doors.filter((it) => it.front === front);
	/** A pane or a sheet on one side, looking out of the tower. */
	const filled = (four: readonly [V, V, V, V]) => {
		if (glazed) return quad(panes, f, four, PANE);
		quad(shape, f, four, wall);
		quad(shape, f, [four[1], four[0], four[3], four[2]], wall);
	};
	for (const front of [true, false]) {
		const z = front ? -0.05 : back + 0.05;
		const own = holed(front);
		const clear = (y0: number, y1: number) =>
			own.every(({ y }) => y1 <= y || y0 >= y + HIGH + 0.1);
		const face = ([x0, x1]: P, y0: number, y1: number) => {
			if (x1 - x0 < 0.02 || y1 - y0 < 0.02) return;
			const four: readonly [V, V, V, V] = [
				[x0, y0, z],
				[x1, y0, z],
				[x1, y1, z],
				[x0, y1, z],
			];
			filled(front ? four : [four[1], four[0], four[3], four[2]]);
		};
		const cuts = [
			0,
			...own.flatMap(({ y }) => [y, y + HIGH + 0.1]),
			top,
		].toSorted((a, b) => a - b);
		for (let i = 1; i < cuts.length; i++) {
			const [y0, y1] = [cuts[i - 1]!, cuts[i]!];
			if (y1 - y0 < 0.02) continue;
			if (clear(y0, y1)) face([-half + post, half - post], y0, y1);
			else {
				face([-half + post, -gap], y0, y1);
				face([gap, half - post], y0, y1);
			}
		}
		for (const { y } of own) {
			const [z0, z1] = front ? [-0.12, 0.03] : [back - 0.03, back + 0.12];
			for (const x of [-gap - 0.09, gap])
				board(shape, f, [x, y, z0], [x + 0.09, y + HIGH + 0.1, z1], wall, {
					but: "d",
				});
			board(shape, f, [-gap, y + HIGH, z0], [gap, y + HIGH + 0.1, z1], wall, {
				but: "lr",
			});
			board(
				shape,
				f,
				[-gap, y - 0.02, z0],
				[gap, y + 0.006, z1],
				{ stuff: "iron", tint: [0.5, 0.505, 0.51], seed: 52 },
				{ but: "d" },
			);
			// Two buttons, low enough for whoever sits; and over the door a light.
			const plate = [gap + 0.16, gap + 0.26] as const;
			board(
				shape,
				f,
				[plate[0], y + 0.86, front ? -0.04 : back - 0.02],
				[plate[1], y + 1.12, front ? 0.02 : back + 0.04],
				steel,
			);
			board(
				shape,
				f,
				[-0.16, y + HIGH + 0.13, front ? 0 : back - 0.05],
				[0.16, y + HIGH + 0.2, front ? 0.05 : back],
				{ stuff: "lamp", tint: [0.6, 0.6, 0.56], seed: 252 },
			);
		}
		for (const y of levels)
			if (own.every((it) => y + 0.1 < it.y || y > it.y + HIGH + 0.1))
				board(
					shape,
					f,
					[-half + post, y, front ? -0.1 : back + 0.02],
					[half - post, y + 0.08, front ? -0.02 : back + 0.1],
					steel,
					{ but: "lr" },
				);
	}
	for (const s of [-1, 1] as const) {
		const x = s * (half - 0.05);
		const four: readonly [V, V, V, V] = [
			[x, 0, -post],
			[x, 0, back + post],
			[x, top, back + post],
			[x, top, -post],
		];
		filled(s > 0 ? four : [four[1], four[0], four[3], four[2]]);
		for (const y of levels)
			board(
				shape,
				f,
				[Math.min(s * (half - 0.02), s * (half - 0.1)), y, back + post],
				[Math.max(s * (half - 0.02), s * (half - 0.1)), y + 0.08, -post],
				steel,
				{ but: "fb" },
			);
	}
	board(
		shape,
		f,
		[-half - 0.14, top, back - 0.14],
		[half + 0.14, top + 0.14, 0.14],
		{ ...wall, seed: 54 },
		{ laid: true },
	);
	// (Inside it is dark behind the car: a plate at the back carries the rails that it goes on.)
	for (const s of [-1, 1])
		board(
			shape,
			f,
			[s * (half - 0.2) - 0.03, 0, (back - 0.06) / 2],
			[s * (half - 0.2) + 0.03, top - 0.05, (back + 0.06) / 2],
			{ ...steel, tint: [0.4, 0.405, 0.41] },
			{ but: "td" },
		);

	// The car.
	const car = built();
	const [w, z0, z1] = [wide / 2, -DOOR - deep, -DOOR];
	const inside: Of = { stuff: "iron", tint: [0.62, 0.625, 0.62], seed: 55 };
	board(car, f, [-w - 0.05, -0.14, z0], [w + 0.05, 0, z1], {
		stuff: "paving",
		tint: [0.42, 0.42, 0.41],
		seed: 56,
	});
	board(car, f, [-w - 0.05, CAR, z0], [w + 0.05, CAR + 0.18, z1], inside);
	board(
		car,
		f,
		[-w * 0.6, CAR - 0.02, z0 + 0.3],
		[w * 0.6, CAR, z1 - 0.3],
		{ stuff: "lamp", tint: [0.7, 0.7, 0.66], seed: 252 },
		{ but: "t" },
	);
	for (const s of [-1, 1]) {
		const [a, b] = [
			Math.min(s * w, s * (w + 0.05)),
			Math.max(s * w, s * (w + 0.05)),
		];
		board(car, f, [a, 0, z0], [b, 0.95, z1], inside);
		for (const z of [z0, z1 - 0.05])
			board(car, f, [a, 0.95, z], [b, CAR, z + 0.05], inside, { but: "td" });
		board(
			car,
			f,
			[Math.min(s * (w - 0.07), s * (w - 0.035)), 0.78, z0 + 0.15],
			[Math.max(s * (w - 0.07), s * (w - 0.035)), 0.82, z1 - 0.15],
			steel,
		);
	}
	const leaf = (z: number): Built => {
		const own = built();
		const [a, b] = [0, door / 2];
		for (const [x0, x1, y0, y1] of [
			[a, b, 0.01, 0.55],
			[a, b, HIGH - 0.2, HIGH],
			[a, a + 0.12, 0.55, HIGH - 0.2],
			[b - 0.12, b, 0.55, HIGH - 0.2],
		] as const)
			board(own, f, [x0 + 0.002, y0, z - 0.018], [x1 - 0.002, y1, z + 0.018], {
				...inside,
				seed: 58,
			});
		board(
			own,
			f,
			[a + 0.12, 0.55, z - 0.006],
			[b - 0.12, HIGH - 0.2, z + 0.006],
			{ stuff: "glass", tint: [1, 1, 1], seed: 0 },
			{ but: "lrtd" },
		);
		return own;
	};
	const now = (second: number) => liftAt(rise, seed, second);
	const moves: Moving[] = [
		{ shape: car, at: (second) => [0, now(second).up * rise, 0] },
	];
	for (const [k, { y, front }] of doors.entries()) {
		const [outer, inner] = front ? [-0.05, -0.21] : [back + 0.05, back + 0.21];
		const part = (second: number) =>
			(k ? now(second).above : now(second).below) * (door / 2 - 0.02);
		for (const side of [-1, 1]) {
			const from = side < 0 ? -door / 2 : 0;
			moves.push({
				shape: leaf(outer),
				at: (second) => [from + side * part(second), y, 0],
			});
			moves.push({
				shape: leaf(inner),
				at: (second) => [from + side * part(second), now(second).up * rise, 0],
			});
		}
	}
	return {
		shape,
		panes,
		moves,
		wide: 2 * half,
		long: -back,
		rise,
		stands: () => undefined,
	};
}
