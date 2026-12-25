import { block, meshOf, post, solid } from "../algorithms/solid";
import { thing } from "./kit/thing";

/** How thick its walls and its door are, and how high it stands over the floor. */
const WALL = 0.035;
const DOOR = 0.05;
const FOOT = 0.03;
/** How far the handle stands out from the door, how thick it is, and how far it is from the door's edge. */
const OUT = 0.045;
const BAR = 0.02;
const EDGE = 0.045;

export const fridge = thing({
	means:
		"A fridge as high as somebody, with food on its shelves: its large door is drawn open by a handle, and under that is a drawer that stays shut",
	values: {
		high: { means: "how high", usual: 1.62, least: 1.2, most: 1.9 },
		wide: { means: "how wide", usual: 0.58, least: 0.48, most: 0.75 },
		deep: {
			means: "how deep, with its door and without the handle",
			usual: 0.62,
			least: 0.5,
			most: 0.72,
		},
		hinge: {
			means:
				"on which side its door hangs, for whoever stands before it: the handle is on the other",
			usual: "right",
			of: ["right", "left"],
		},
		holds: {
			means: "what there is to be seen in it",
			usual: "food",
			of: ["food", "nothing"],
		},
		stuff: {
			means: "what it is of outside",
			usual: "white-body",
			of: ["white-body", "grey-body", "paint-green", "paint-blue"],
		},
	},
	make({ high, wide, deep, hinge, holds, stuff }) {
		/** On which side of the middle the door hangs: whoever stands before it has their right at +x. */
		const s = hinge === "right" ? 1 : -1;
		const x = wide / 2;
		const [back, face] = [-deep / 2, deep / 2 - DOOR];
		const seam = FOOT + (high - FOOT) * 0.34;
		const [shell, feet, inner, shelves] = [solid(), solid(), solid(), solid()];
		const [drawer, door, lining, handle] = [solid(), solid(), solid(), solid()];
		for (const a of [-1, 1])
			for (const z of [back + 0.05, face - 0.05])
				post(
					feet,
					[a * (x - 0.05), 0, z],
					[a * (x - 0.05), FOOT + 0.002, z],
					[0.035, 0.035],
					{ sides: 10 },
				);
		// The case, open to the front above the drawer.
		block(shell, [-x, FOOT, back], [x, seam, face - 0.001], 0.004);
		for (const a of [-1, 1])
			block(
				shell,
				[a * x, seam - 0.002, back],
				[a * (x - WALL), high, face - 0.001],
				0.003,
			);
		block(
			shell,
			[WALL - x - 0.002, high - WALL, back],
			[x - WALL + 0.002, high, face - 0.001],
			0.003,
		);
		block(
			shell,
			[WALL - x - 0.002, seam - 0.002, back],
			[x - WALL + 0.002, high - WALL + 0.002, back + WALL],
			0.002,
		);
		const [left, right] = [WALL - x, x - WALL];
		const [floor, roof] = [seam, high - WALL];
		// (A lining, a hair's breadth before the walls.)
		block(
			inner,
			[left, floor, back + WALL],
			[right, roof, back + WALL + 0.004],
			0.001,
		);
		for (const [from, to] of [
			[left, left + 0.004],
			[right - 0.004, right],
		] as const)
			block(
				inner,
				[from, floor, back + WALL + 0.003],
				[to, roof, face - 0.004],
				0.001,
			);
		const many = 3;
		const step = (roof - floor) / many;
		const ups = Array.from({ length: many }, (_, i) => floor + step * i);
		for (const up of ups)
			block(
				shelves,
				[left + 0.004, up, back + WALL + 0.004],
				[right - 0.004, up + 0.008, face - 0.03],
				0.002,
			);
		const [white, red, green, brown] = [solid(), solid(), solid(), solid()];
		const deepIn = back + WALL + 0.16;
		if (holds === "food") {
			const on = (i: number) => ups[i]! + 0.008;
			const room = right - left;
			const at = (part: number) => left + room * part;
			for (const [part, i, tall] of [
				[0.2, 0, 0.2],
				[0.36, 0, 0.17],
				[0.72, 1, 0.11],
			] as const)
				block(
					white,
					[at(part) - 0.032, on(i), deepIn - 0.032],
					[
						at(part) + 0.032,
						on(i) + Math.min(tall, step * 0.8),
						deepIn + 0.032,
					],
					0.004,
				);
			for (const [part, i] of [
				[0.62, 0],
				[0.8, 0],
			] as const)
				post(
					red,
					[at(part), on(i), deepIn],
					[at(part), on(i) + 0.07, deepIn],
					[0.062, 0.066],
					{ sides: 14, bevel: 0.006 },
				);
			block(
				green,
				[at(0.12), on(1), deepIn - 0.06],
				[at(0.48), on(1) + 0.075, deepIn + 0.06],
				0.008,
			);
			for (const part of [0.22, 0.4])
				post(
					brown,
					[at(part), on(2), deepIn],
					[at(part), on(2) + Math.min(0.13, step * 0.7), deepIn],
					[0.074, 0.07],
					{ sides: 14, bevel: 0.004 },
				);
			block(
				white,
				[at(0.58), on(2), deepIn - 0.05],
				[at(0.88), on(2) + 0.06, deepIn + 0.05],
				0.005,
			);
		}
		block(
			drawer,
			[-x, FOOT + 0.004, face + 0.002],
			[x, seam - 0.004, face + DOOR],
			0.006,
		);
		block(
			door,
			[-x, seam + 0.004, face + 0.006],
			[x, high, face + DOOR],
			0.006,
		);
		block(
			lining,
			[0.02 - x, seam + 0.024, face - 0.004],
			[x - 0.02, high - 0.02, face + 0.007],
			0.002,
		);
		const bar = -s * (x - EDGE);
		const front = face + DOOR;
		const middle = Math.min((seam + high) / 2, 1.12);
		const [low, top] = [middle - 0.16, middle + 0.16];
		const out = front + OUT;
		post(handle, [bar, low, out], [bar, top, out], [BAR, BAR], {
			bevel: 0.003,
		});
		for (const up of [low + 0.025, top - 0.025])
			post(handle, [bar, up, front - 0.002], [bar, up, out], [0.014, 0.014], {
				sides: 10,
			});
		return {
			parts: [
				{ name: "case", stuff, shape: meshOf(shell) },
				{ name: "feet", stuff: "foot", shape: meshOf(feet) },
				{ name: "lining", stuff: "white-plastic", shape: meshOf(inner) },
				{ name: "shelves", stuff: "gasket", shape: meshOf(shelves) },
				...(holds === "food"
					? ([
							{ name: "cartons", stuff: "paper", shape: meshOf(white) },
							{ name: "tins", stuff: "print-orange", shape: meshOf(red) },
							{ name: "greens", stuff: "leaf", shape: meshOf(green) },
							{ name: "jars", stuff: "amber", shape: meshOf(brown) },
						] as const)
					: []),
				{ name: "drawer", stuff, shape: meshOf(drawer) },
				{ name: "door", stuff, shape: meshOf(door), on: "door" },
				{
					name: "door-lining",
					stuff: "white-plastic",
					shape: meshOf(lining),
					on: "door",
				},
				{ name: "handle", stuff: "steel", shape: meshOf(handle), on: "door" },
			],
			joints: [
				{
					name: "door",
					at: [s * x, 0, face],
					turns: { about: [0, s, 0], most: 1.3 },
				},
			],
			// (The right hand has it from the right, and pulls.)
			works: {
				palm: [bar + BAR / 2, middle, out],
				into: [-1, 0, 0],
				along: [0, 0, -1],
				about: BAR,
				on: "door",
				// (Open, its handle is on the other side of it: it is shut from within, near the edge.)
				shuts: {
					palm: [-s * (x - 0.07), middle, face - 0.004],
					into: [0, 0, 1],
					along: [s * 0.96, 0, -0.28],
				},
			},
		};
	},
});
