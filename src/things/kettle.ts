import {
	curve,
	line,
	meshOf,
	post,
	rounds,
	solid,
	spun,
	swept,
	walled,
	type V,
} from "../algorithms/solid";
import { gently, mix, sub, unit } from "../algorithms/vector";
import { alike, thing, type Part } from "./kit/thing";

/** How thick the metal is, and the handle. */
const WALL = 0.0014;
const THICK = 0.009;

export const kettle = thing({
	means:
		"A kettle to boil water in and pour it from: a round body, a spout, a lid that comes off, and a handle over it",
	values: {
		high: {
			means: "how high to the top of its handle",
			usual: 0.24,
			least: 0.18,
			most: 0.34,
		},
		wide: {
			means: "how wide its body is, without the spout",
			usual: 0.19,
			least: 0.14,
			most: 0.26,
		},
		spout: {
			means: "how far its spout stands out from its body",
			usual: 0.055,
			least: 0.035,
			most: 0.09,
		},
		grip: {
			means: "what the hand holds: wood round the handle, or the bare metal",
			usual: "wood",
			of: ["wood", "bare"],
		},
		stuff: {
			means: "what metal it is of",
			usual: "tin",
			of: ["tin", "enamel", "iron", "brass"],
		},
	},
	make({ high, wide, spout, grip, stuff }) {
		const r = wide / 2 - WALL / 2;
		const body = high * 0.55;
		const mouth = r * 0.5;
		const pot = solid();
		// Its side, up the middle of the metal; the handle's ears are where it draws in to the mouth.
		const [far, ear] = [r * 0.83, body * 0.78];
		const middle = curve(
			[
				[0, WALL / 2],
				[r * 0.64, WALL / 2],
				[r * 0.91, body * 0.1],
				[r, body * 0.33],
				[r * 0.965, body * 0.56],
				[far, ear],
				[r * 0.66, body * 0.92],
				[mouth + 0.002, body - 0.001],
				[mouth, body + 0.003 - WALL / 2],
			],
			17,
			0.4,
		);
		spun(pot, walled(middle, WALL, 2));
		// The spout goes level into the body's wall, below its widest place, and ends a little over the mouth.
		const tip: V = [0, body * 1.03, r + spout];
		const beak = line([
			[0, body * 0.36, r * 0.91],
			[0, body * 0.36, r * 1.02],
			[0, body * 0.5, r + spout * 0.4],
			[0, body * 0.74, r + spout * 0.62],
			[0, body * 0.94, r + spout * 0.82],
			tip,
		]);
		const wider = (t: number) => 1 - gently(t / 0.8);
		swept(
			pot,
			beak,
			[
				(t) => mix(0.017, r * 0.42, wider(t)),
				(t) => mix(0.017, body * 0.4, wider(t)),
			],
			{ up: [1, 0, 0], rows: 11, sides: 12, open: { wall: WALL, deep: 0.3 } },
		);
		const up = ear + 0.022;
		for (const s of [-1, 1])
			post(
				pot,
				[0, ear - 0.004, s * (far - 0.004)],
				[0, up + 0.006, s * (far + 0.003)],
				[0.016, 0.013],
				{ sides: 10 },
			);
		const bow = (t: number): V => {
			const turn = Math.PI * (1 - t);
			const above = high - THICK / 2 - up;
			return [0, up + above * Math.sin(turn), Math.cos(turn) * (far + 0.002)];
		};
		const wood = grip === "wood";
		const handle = solid();
		swept(handle, bow, wood ? [0.007, 0.007] : [0.013, THICK], {
			up: [1, 0, 0],
			rows: 18,
		});
		// The lid lies on the mouth, and goes down into it a little.
		const lid = solid();
		const on = body + 0.003;
		const dome = on + 0.002 + high * 0.03;
		spun(lid, [
			...rounds([
				[0, on - 0.006],
				[mouth - 0.003, on - 0.006],
				[mouth - 0.003, on],
				[mouth + 0.005, on],
				[mouth + 0.005, on + 0.002],
			]),
			...curve(
				[
					[mouth + 0.005, on + 0.002],
					[mouth * 0.7, mix(on, dome, 0.68)],
					[mouth * 0.3, mix(on, dome, 0.95)],
					[0, dome],
				],
				5,
				0.8,
			),
		]);
		const knob = solid();
		const k = 0.75 + r * 2;
		spun(
			knob,
			rounds([
				[0.0055 * k, dome - 0.003],
				[0.0045 * k, dome + 0.005 * k, 0.003],
				[0.0115 * k, dome + 0.009 * k, 0.004],
				[0.0105 * k, dome + 0.017 * k, 0.006],
				[0, dome + 0.018 * k],
			]),
			16,
		);
		const held: Part[] = [];
		if (wood) {
			const round = solid();
			const swell = (t: number) =>
				Math.sqrt(Math.sin(Math.PI * mix(0.04, 0.96, t)));
			swept(
				round,
				(t) => bow(mix(0.33, 0.67, t)),
				[(t) => 0.012 + 0.008 * swell(t), (t) => THICK * mix(0.8, 1, swell(t))],
				{ up: [1, 0, 0], rows: 10, sides: 12 },
			);
			held.push({
				name: "grip",
				stuff: "beech",
				shape: meshOf(round),
				on: "handle",
			});
		}
		return {
			parts: [
				{ name: "body", stuff, shape: meshOf(pot) },
				{ name: "handle", stuff, shape: meshOf(handle), on: "handle" },
				...held,
				{ name: "lid", stuff, shape: meshOf(lid), on: "lid" },
				{
					name: "knob",
					stuff: wood ? "beech" : stuff,
					shape: meshOf(knob),
					on: "lid",
				},
			],
			joints: [
				{ name: "lid", at: [0, on, 0] },
				// It falls to either side.
				{
					name: "handle",
					at: [0, up, 0],
					turns: { about: [0, 0, 1], most: 1.1 },
				},
			],
			grips: {
				// (From above, its spout on the side of the thumb.)
				one: {
					palm: [0, high, 0],
					into: [0, -1, 0],
					along: [-1, 0, 0],
					about: 0.024,
				},
				both: alike({ palm: [wide / 2, body * 0.33, 0], into: [-1, 0, 0] }),
			},
			spots: {
				inside: {
					at: [0, WALL, 0],
					wide: r * 0.9,
					deep: r * 0.9,
					high: body - WALL,
				},
			},
			uses: { pour: { at: tip } },
			pours: { at: tip, way: unit(sub(tip, beak(0.97))) },
		};
	},
});
