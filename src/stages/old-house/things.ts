/**
 * What stands, lies and hangs in the house: the long table on the earth, the stove, jars, wood and rice, what hangs
 * from the beams and on the walls, and what belongs to the hearth. Which of the small things are where hangs on the
 * work's seed.
 */
import { rope, tube, turned, type V as At } from "../../algorithms/works";
import { type Building, log, solid } from "./house";
import { FLOOR, HEARTH, ROOM, STOVE, TABLE, type V } from "./layout";
import type { Stuff } from "./stuffs";

/** What is turned round an upright line: each place of its outline a radius and a height. */
function round(
	{ things }: Building,
	stuff: Stuff,
	foot: V,
	outline: readonly (readonly [number, number])[],
	sides = 20,
) {
	things.work(stuff, (out) =>
		turned(out, foot, outline, { stuff: "polished", sides }),
	);
}
/** A round thing along a line, its radius at each place. */
function bent(
	{ things }: Building,
	stuff: Stuff,
	line: readonly (readonly [At, number])[],
	sides = 7,
	lump = 0,
) {
	things.work(stuff, (out) =>
		tube(out, line, { stuff: "polished", sides, lump }),
	);
}
const cord = (
	{ things }: Building,
	a: V,
	b: V,
	radius: number,
	sag = 0,
	stuff: Stuff = "rope",
) =>
	things.work(stuff, (out) => rope(out, a, b, sag, radius, { stuff: "rope" }));
/** A ring of cord round a line along x or z. */
function band(
	building: Building,
	[x, y, z]: V,
	radius: number,
	along: "x" | "z",
	stuff: Stuff = "rope",
) {
	bent(
		building,
		stuff,
		Array.from({ length: 17 }, (_, i) => {
			const a = (i / 16) * 2 * Math.PI;
			const [c, s] = [Math.cos(a) * radius, Math.sin(a) * radius];
			return [
				along === "x" ? [x, y + c, z + s] : [x + s, y + c, z],
				0.011,
			] as const;
		}),
		4,
	);
}

function table(building: Building) {
	const { left, right, back, front, top, thick } = TABLE;
	solid(building, "planed", [left, top - thick, back], [right, top, front], {
		edge: 0.008,
	});
	for (const x of [left + 0.09, 0.48, right - 0.09])
		for (const z of [back + 0.08, front - 0.08])
			solid(
				building,
				"timber",
				[x - 0.045, 0, z - 0.045],
				[x + 0.045, top - thick, z + 0.045],
			);
	for (const x of [left + 0.09, right - 0.09])
		building.things.board(
			"timber",
			[x - 0.02, 0.12, back + 0.1],
			[x + 0.02, 0.18, front - 0.1],
		);
}

/** The stove of earth with its two iron pots and their wooden lids, and the mouths where the fire is laid. */
function stove(building: Building) {
	const { low, high } = STOVE;
	const [w, h, d] = [high[0] - low[0], high[1], high[2] - low[2]];
	solid(building, "stove", low, high, { edge: 0.11 });
	building.things.board(
		"stove",
		[low[0] - 0.05, 0, low[2]],
		[high[0] + 0.05, 0.1, high[2] + 0.06],
		{
			edge: 0.035,
		},
	);
	const z = low[2] + d / 2;
	for (const [at, size] of [
		[0.28, 0.23],
		[0.74, 0.18],
	] as const) {
		const x = low[0] + w * at;
		// The mouth: a dark arch in the front.
		building.things.board(
			"soot",
			[x - size * 0.6, 0.1, high[2] - 0.02],
			[x + size * 0.6, 0.38, high[2] + 0.004],
			{
				edge: 0.006,
			},
		);
		building.things.board(
			"stove",
			[x - size * 0.75, 0.38, high[2] - 0.02],
			[x + size * 0.75, 0.46, high[2] + 0.03],
			{
				edge: 0.015,
			},
		);
		round(
			building,
			"iron",
			[x, h - 0.06, z],
			[
				[size * 0.9, 0],
				[size, 0.09],
				[size * 1.25, 0.1],
				[size * 1.25, 0.125],
				[size * 0.98, 0.14],
				[size * 0.98, 0.2],
			],
		);
		round(
			building,
			"planed",
			[x, h + 0.14, z],
			[
				[size * 1.04, 0],
				[size * 1.04, 0.045],
				[size * 0.98, 0.055],
				[0, 0.06],
			],
		);
		for (const dz of [-0.06, 0.04])
			building.things.board(
				"timber",
				[x - size * 0.7, h + 0.2, z + dz],
				[x + size * 0.7, h + 0.245, z + dz + 0.03],
			);
	}
}

/** The water jar with its lid and dipper, and the wood that is stacked for the stove. */
function stores(building: Building) {
	const { chance, things, solids } = building;
	const [jx, jz] = [-3.34, -2.72];
	round(
		building,
		"jar",
		[jx, 0, jz],
		[
			[0.19, 0],
			[0.29, 0.22],
			[0.31, 0.4],
			[0.27, 0.56],
			[0.22, 0.62],
			[0.25, 0.66],
			[0.23, 0.68],
		],
		26,
	);
	round(
		building,
		"planed",
		[jx, 0.68, jz],
		[
			[0.26, 0],
			[0.26, 0.035],
			[0, 0.04],
		],
	);
	round(
		building,
		"bamboo",
		[jx - 0.04, 0.72, jz],
		[
			[0.065, 0],
			[0.075, 0.09],
			[0.065, 0.09],
			[0.055, 0.02],
			[0, 0.015],
		],
		14,
	);
	cord(
		building,
		[jx + 0.02, 0.77, jz],
		[jx + 0.3, 0.8, jz + 0.06],
		0.012,
		0,
		"bamboo",
	);
	solids.push({
		low: [jx - 0.28, 0, jz - 0.28],
		high: [jx + 0.28, 0.68, jz + 0.28],
	});
	// Split wood beside the stove, in rows.
	for (let row = 0; row < 5; row++)
		for (let i = 0; i < 6 - (row > 2 ? row - 2 : 0); i++) {
			const x =
				-3.66 + i * 0.125 + (row % 2) * 0.05 + (row > 2 ? (row - 2) * 0.06 : 0);
			const y = 0.055 + row * 0.105;
			const [a, b] = [-4.36 + chance() * 0.07, -3.8 + chance() * 0.09];
			const r = 0.048 + chance() * 0.016;
			bent(
				building,
				"smoked",
				[
					[[x, y, a], r],
					[[x, y, b], r * 0.95],
				],
				6,
				0.15,
			);
			things.work("cut", (out) =>
				tube(
					out,
					[
						[[x, y, b - 0.002], r * 0.86],
						[[x, y, b + 0.004], r * 0.86],
					],
					{
						stuff: "polished",
						sides: 6,
					},
				),
			);
		}
	solids.push({ low: [-3.72, 0, -4.4], high: [-2.95, 0.55, -3.72] });
}

/** Sacks of rice in straw, the mortar with its pestle, and a great basket. */
function harvest(building: Building) {
	const { chance, solids } = building;
	const radius = 0.2;
	const bales: V[] = [
		[3.5, radius, -0.45],
		[3.09, radius, -0.45],
		[3.3, radius * 2.72, -0.45],
	];
	for (const [x, y, z] of bales) {
		const end = z + 0.34 + (chance() - 0.5) * 0.05;
		bent(
			building,
			"straw",
			[
				[[x, y, z - 0.34], radius * 0.82],
				[[x, y, z - 0.26], radius * 0.96],
				[[x, y, z], radius],
				[[x, y, end - 0.08], radius * 0.96],
				[[x, y, end], radius * 0.82],
			],
			14,
			0.04,
		);
		for (const at of [-0.24, -0.02, 0.2])
			band(building, [x, y, z + at], radius * (at ? 0.985 : 1.02), "z");
	}
	solids.push({ low: [2.88, 0, -0.8], high: [3.72, 0.74, -0.08] });

	const [mx, mz] = [-3.3, 0.55];
	round(
		building,
		"timber",
		[mx, 0, mz],
		[
			[0.23, 0],
			[0.24, 0.05],
			[0.19, 0.22],
			[0.27, 0.48],
			[0.28, 0.52],
			[0.21, 0.52],
			[0.13, 0.36],
			[0, 0.33],
		],
	);
	// Its pestle stands in it and leans on its rim.
	bent(
		building,
		"planed",
		[
			[[mx - 0.08, 0.36, mz], 0.062],
			[[mx + 0.01, 0.43, mz], 0.055],
			[[mx + 0.36, 0.95, mz - 0.02], 0.032],
			[[mx + 0.54, 1.22, mz - 0.03], 0.032],
		],
		10,
	);
	solids.push({
		low: [mx - 0.27, 0, mz - 0.27],
		high: [mx + 0.27, 0.52, mz + 0.27],
	});

	const [bx, bz] = [3.3, 0.85];
	round(
		building,
		"mat",
		[bx, 0, bz],
		[
			[0.2, 0],
			[0.27, 0.16],
			[0.3, 0.36],
			[0.27, 0.36],
			[0.18, 0.05],
			[0, 0.045],
		],
	);
	round(
		building,
		"bamboo",
		[bx, 0.34, bz],
		[
			[0.3, 0],
			[0.315, 0.025],
			[0.295, 0.045],
			[0.27, 0.025],
		],
		24,
	);
	solids.push({
		low: [bx - 0.3, 0, bz - 0.3],
		high: [bx + 0.3, 0.38, bz + 0.3],
	});
}

/** The hearth: its frame, the ash and the burnt wood, the hook from the beam with the kettle, and mats round it. */
function hearth(building: Building) {
	const { x, z, half } = HEARTH;
	const { top } = FLOOR;
	const { things, chance } = building;
	const out = half + 0.085;
	for (const [a, b, c, d] of [
		[-out, out, -out, -half],
		[-out, out, half, out],
		[-out, -half, -half, half],
		[half, out, -half, half],
	] as const)
		things.board(
			"smoked",
			[x + a, top - 0.05, z + c],
			[x + b, top + 0.045, z + d],
			{
				edge: 0.012,
			},
		);
	things.board(
		"ash",
		[x - half, top - 0.08, z - half],
		[x + half, top - 0.012, z + half],
		{
			edge: 0,
		},
	);
	for (let i = 0; i < 4; i++) {
		const a = (i / 4) * 2 * Math.PI + 0.6 + chance() * 0.4;
		bent(
			building,
			"soot",
			[
				[[x + Math.cos(a) * 0.3, top + 0.022, z + Math.sin(a) * 0.3], 0.033],
				[[x + Math.cos(a) * 0.04, top + 0.03, z + Math.sin(a) * 0.04], 0.026],
			],
			7,
			0.2,
		);
	}
	// The hook hangs from a pole that lies across the beams.
	log(building, [-0.66, 3.52, z], [2.46, 3.5, z], 0.05, 0);
	cord(building, [x, 3.5, z], [x, 2.35, z], 0.012);
	cord(building, [x, 2.36, z], [x, 1.45, z], 0.033, 0, "bamboo");
	cord(building, [x, 1.46, z], [x, 0.9, z], 0.011, 0, "iron");
	bent(
		building,
		"timber",
		[
			[[x - 0.2, 1.5, z], 0.012],
			[[x - 0.14, 1.52, z], 0.04],
			[[x, 1.54, z], 0.06],
			[[x + 0.13, 1.53, z], 0.035],
			[[x + 0.17, 1.52, z], 0.015],
			[[x + 0.23, 1.55, z], 0.045],
		],
		8,
	);
	round(
		building,
		"iron",
		[x, 0.6, z],
		[
			[0.09, 0],
			[0.14, 0.04],
			[0.15, 0.1],
			[0.12, 0.165],
			[0.06, 0.18],
			[0.06, 0.2],
			[0, 0.215],
		],
	);
	bent(
		building,
		"iron",
		Array.from({ length: 13 }, (_, i) => {
			const a = (i / 12) * Math.PI;
			return [
				[x + Math.cos(a) * 0.125, 0.73 + Math.sin(a) * 0.17, z],
				0.007,
			] as const;
		}),
		5,
	);
	bent(building, "iron", [
		[[x - 0.12, 0.68, z], 0.028],
		[[x - 0.2, 0.75, z], 0.018],
		[[x - 0.23, 0.8, z], 0.012],
	]);
	for (const [dx, dz] of [
		[-0.92, 0.05],
		[0.95, -0.05],
		[0.05, 0.88],
	] as const)
		round(
			building,
			"straw",
			[x + dx, top, z + dz],
			[
				[0.24, 0],
				[0.25, 0.025],
				[0.22, 0.048],
				[0.1, 0.042],
				[0, 0.048],
			],
			24,
		);
}

/** A bowl, a jar, a stack of plates or a bottle, standing at `at`. */
function crock(building: Building, at: V, kind: number) {
	const stuff = (["pottery", "glazed", "jar", "paper"] as const)[kind % 4]!;
	if (kind % 4 === 0)
		for (let i = 0; i < 3; i++)
			round(
				building,
				i % 2 ? "glazed" : stuff,
				[at[0], at[1] + i * 0.028, at[2]],
				[
					[0.045, 0],
					[0.09, 0.05],
					[0.084, 0.052],
					[0.04, 0.012],
					[0, 0.01],
				],
				16,
			);
	else if (kind % 4 === 1)
		round(
			building,
			stuff,
			at,
			[
				[0.065, 0],
				[0.1, 0.09],
				[0.085, 0.17],
				[0.05, 0.2],
				[0.06, 0.225],
				[0, 0.22],
			],
			16,
		);
	else if (kind % 4 === 2)
		round(
			building,
			stuff,
			at,
			[
				[0.055, 0],
				[0.065, 0.14],
				[0.025, 0.2],
				[0.022, 0.26],
				[0.03, 0.27],
				[0, 0.27],
			],
			14,
		);
	else
		solid(
			building,
			"timber",
			[at[0] - 0.09, at[1], at[2] - 0.08],
			[at[0] + 0.09, at[1] + 0.12, at[2] + 0.08],
		);
}

/** A shelf on brackets with crockery, the paper doors behind the raised floor, and the chest. */
function upon(building: Building) {
	const { things, chance } = building;
	const { back } = ROOM;
	for (const [y, from, to] of [
		[1.56, -0.98, 0.64],
		[2.02, -0.98, 0.1],
	] as const) {
		things.board("timber", [from, y - 0.035, back], [to, y, back + 0.27]);
		for (const x of [from + 0.1, to - 0.1]) {
			things.board(
				"smoked",
				[x - 0.02, y - 0.2, back],
				[x + 0.02, y - 0.035, back + 0.04],
			);
			things.board(
				"smoked",
				[x - 0.02, y - 0.075, back],
				[x + 0.02, y - 0.035, back + 0.23],
			);
		}
		const first = Math.floor(chance() * 4);
		for (let x = from + 0.14, i = 0; x < to - 0.1; i++) {
			crock(building, [x, y, back + 0.13], first + i);
			x += 0.24 + chance() * 0.1;
		}
	}
	// Two sliding doors of paper, one before the other.
	const { top } = FLOOR;
	for (const [from, to, deep] of [
		[0.86, 1.68, 0.035],
		[1.62, 2.36, 0.065],
	] as const) {
		things.board("paper", [from, top, back], [to, 2.34, back + deep], {
			edge: 0,
		});
		for (const x of [from, to - 0.04])
			things.board(
				"smoked",
				[x, top, back],
				[x + 0.04, 2.36, back + deep + 0.012],
			);
		for (const y of [top, 2.32])
			things.board(
				"smoked",
				[from, y, back],
				[to, y + 0.05, back + deep + 0.012],
			);
		things.board(
			"soot",
			[to - 0.14, 1.24, back + deep],
			[to - 0.1, 1.34, back + deep + 0.004],
		);
	}
	solid(
		building,
		"timber",
		[2.68, top, back + 0.05],
		[3.58, top + 0.56, back + 0.55],
		{
			edge: 0.02,
		},
	);
	for (const x of [2.86, 3.36])
		things.board(
			"iron",
			[x, top, back + 0.04],
			[x + 0.045, top + 0.566, back + 0.562],
			{
				edge: 0,
			},
		);
}

/** Persimmons and radishes strung up to dry, and on the wall a cape of straw and a hat. */
function hung(building: Building) {
	const { chance } = building;
	const strings = 3 + Math.floor(chance() * 3);
	for (let i = 0; i < strings; i++) {
		const x = -2.75 + i * 0.3 + chance() * 0.08;
		const many = 6 + Math.floor(chance() * 4);
		const top = 2.9;
		cord(building, [x, 3.05, -1.86], [x, top - many * 0.085, -1.86], 0.004);
		for (let k = 0; k < many; k++)
			round(
				building,
				"persimmon",
				[x + (k % 2 ? 0.02 : -0.02), top - 0.08 - k * 0.085, -1.86],
				[
					[0, 0],
					[0.03, 0.012],
					[0.036, 0.035],
					[0.02, 0.062],
					[0, 0.066],
				],
				9,
			);
	}
	const radishes = 4 + Math.floor(chance() * 3);
	cord(building, [-0.3, 2.95, -1.85], [0.7, 2.96, -1.85], 0.008, 0.09);
	for (let i = 0; i < radishes; i++) {
		const t = (i + 0.5) / radishes;
		const x = -0.3 + t;
		const y = 2.95 - 0.36 * t * (1 - t);
		const long = 0.28 + chance() * 0.12;
		bent(
			building,
			"radish",
			[
				[[x, y - 0.07, -1.85], 0.016],
				[[x + 0.008, y - 0.12, -1.85], 0.046],
				[[x + 0.012, y - long * 0.7, -1.85], 0.04],
				[[x + 0.02, y - long, -1.85], 0.008],
			],
			9,
			0.12,
		);
		for (const side of [-1, 0, 1])
			bent(
				building,
				"bush",
				[
					[[x, y - 0.08, -1.85], 0.009],
					[[x + side * 0.035, y - 0.01, -1.85], 0.011],
					[[x + side * 0.07, y - 0.06 - chance() * 0.04, -1.85], 0.003],
				],
				4,
			);
	}
	// The cape: straw bound at the neck and spreading downwards.
	const [wx, wz] = [ROOM.left + 0.04, -0.28];
	for (const [from, to, wide, deep, count] of [
		[1.66, 0.86, 0.34, 0.17, 80],
		[1.68, 1.28, 0.28, 0.2, 56],
	] as const)
		for (let i = 0; i < count; i++) {
			const t = i / (count - 1) - 0.5;
			const bulge = deep * (1 - 3.2 * t * t);
			bent(
				building,
				"straw",
				[
					[[wx, from, wz + t * 0.14], 0.012],
					[[wx + bulge * 0.7, (from + to) / 2, wz + t * wide * 1.6], 0.014],
					[
						[
							wx + bulge + chance() * 0.03,
							to - chance() * 0.09,
							wz + t * wide * 2.2,
						],
						0.004,
					],
				],
				3,
			);
		}
	band(building, [wx + 0.04, 1.66, wz], 0.04, "x");
	building.things.board(
		"smoked",
		[wx - 0.05, 1.98, wz - 0.02],
		[wx + 0.1, 2.02, wz + 0.02],
	);
	cord(building, [wx + 0.06, 2, wz], [wx + 0.04, 1.66, wz], 0.006);
	// The hat, hung by its brim from another peg.
	const [hx, hy, hz] = [ROOM.left + 0.05, 1.9, 0.16];
	building.things.work("straw", (out) => {
		turned(
			out,
			[0, 0, 0],
			[
				[0.28, 0],
				[0.29, 0.012],
				[0.14, 0.09],
				[0, 0.14],
			],
			{
				stuff: "polished",
				sides: 24,
			},
		);
		// (Turned about the peg, so that its crown looks into the room.)
		for (const list of [out.position, out.normal])
			for (let i = 0; i < list.length; i += 3) {
				const [x, y] = [list[i]!, list[i + 1]!];
				list[i] = y;
				list[i + 1] = -x;
			}
		for (let i = 0; i < out.position.length; i += 3) {
			out.position[i]! += hx;
			out.position[i + 1]! += hy - 0.2;
			out.position[i + 2]! += hz;
		}
	});
	building.things.board(
		"smoked",
		[hx - 0.06, 1.97, hz - 0.015],
		[hx + 0.09, 2, hz + 0.015],
	);
}

/** What is seen of the yard through the doorway: a fence of bamboo, and bushes before and behind it. */
function yard(building: Building) {
	const { chance, things } = building;
	const x = ROOM.left - 2.6;
	for (let z = -9; z < 1.5; z += 0.17)
		cord(
			building,
			[x, 0, z],
			[x + (chance() - 0.5) * 0.04, 0.95 + chance() * 0.08, z],
			0.022,
			0,
			"bamboo",
		);
	for (const y of [0.3, 0.75])
		things.board("timber", [x - 0.05, y, -9], [x - 0.02, y + 0.06, 1.5]);
	for (let i = 0; i < 16; i++) {
		const behind = i % 3 === 0;
		const r = 0.25 + chance() * 0.3 + (behind ? 0.5 : 0);
		const z = -10 + i * 0.75 + chance() * 0.4;
		round(
			building,
			"bush",
			[x + (behind ? -0.9 : 0.45), -0.05, z],
			[
				[r * 0.8, 0],
				[r, r * 0.6],
				[r * 0.85, r * 1.2],
				[r * 0.45, r * 1.6],
				[0, r * 1.72],
			],
			11,
		);
	}
}

export function furnish(building: Building) {
	yard(building);
	table(building);
	stove(building);
	stores(building);
	harvest(building);
	hearth(building);
	upon(building);
	hung(building);
}
