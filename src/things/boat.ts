import {
	type BoatName,
	type BoatKind,
	boatNames,
	boats,
} from "../algorithms/boat";
import { floorOf, hull, rimAt, roomAt } from "../algorithms/boat/hull";
import {
	block,
	line,
	meshOf,
	plate,
	post,
	type Solid,
	solid,
	swept,
	type V,
} from "../algorithms/solid";
import type { StuffName } from "../parts/household/kinds";
import { type Part, thing } from "./kit/thing";

/** What stands on it and is painted as its sides are: this, on one that is not painted. */
const PAINTED = "oak-in";
/** How wide its rim is. */
const WIDE = 0.06;
const paints = {
	bare: undefined,
	white: "white-paint",
	green: "paint-green",
	blue: "paint-blue",
	red: "clay-red",
	dark: "black-steel",
} as const satisfies Record<string, StuffName | undefined>;
/** What the sides of each are painted with if nobody says: one of these. */
const usual: Record<BoatName, readonly (keyof typeof paints)[]> = {
	rowing: ["bare", "white", "green", "blue"],
	wasen: ["bare"],
	sampan: ["dark"],
	yakata: ["bare"],
	narrowboat: ["green", "dark", "red", "blue"],
	sail: ["white", "blue"],
	motor: ["white"],
};
/** What is left of a kind's height to what stands on it. */
type Fitting = {
	own: BoatKind;
	/** From its keel to its highest place, to its rim amidships, and to its floor. */
	top: number;
	rim: number;
	floor: number;
	/** Where `t` along it is. */
	z(t: number): number;
	add(stuff: StuffName): Solid;
};

/** A board across it to sit on. */
function thwart({ own, rim, z, add }: Fitting, t: number, deep = 0.24) {
	const high = rim - 0.1;
	const wide = roomAt(own, t, high - 0.03) + 0.01;
	block(
		add("oak"),
		[-wide, high - 0.035, z(t) - deep / 2],
		[wide, high, z(t) + deep / 2],
		0.004,
	);
}
/** A long pole or an oar that lies along it, `aside` of its middle. */
function lying(
	{ z, rim, add }: Fitting,
	aside: number,
	[from, to]: readonly [number, number],
	thick: number,
	blade = 0,
) {
	const high = rim - 0.1 + thick / 2;
	const out = add("beech");
	post(out, [aside, high, z(from)], [aside, high, z(to)], [thick, thick], {
		sides: 8,
	});
	if (blade)
		block(
			out,
			[aside - 0.06, high - 0.012, z(to) - 0.02],
			[aside + 0.06, high + 0.012, z(to) + blade],
			0.004,
		);
}
/** Half a barrel of matting over it from one place to another. */
function awning(
	{ z, add }: Fitting,
	stuff: StuffName,
	half: number,
	foot: number,
	top: number,
	[from, to]: readonly [number, number],
) {
	const arc = (less: number) =>
		Array.from({ length: 13 }, (_, k): readonly [number, number] => {
			const turn = (k / 12) * Math.PI;
			return [
				(half - less) * Math.cos(turn),
				foot + (top - foot - less) * Math.sin(turn) ** 0.8,
			];
		});
	plate(
		add(stuff),
		[...arc(0), ...arc(0.03).toReversed()],
		"z",
		[z(from), z(to)],
		40,
	);
	// Bows of bamboo over it hold it down.
	for (const t of [0.03, 0.35, 0.65, 0.97]) {
		const at = z(from) + t * (z(to) - z(from));
		plate(
			add("bamboo"),
			[...arc(-0.014), ...arc(0.002).toReversed()],
			"z",
			[at - 0.02, at + 0.02],
			40,
		);
	}
}
const fitted: Record<BoatName, (it: Fitting) => void> = {
	rowing(it) {
		for (const t of [0.13, 0.42, 0.68]) thwart(it, t);
		for (const side of [-1, 1]) {
			lying(it, side * 0.17, [0.72, 0.16], 0.04, -0.34);
			const at = rimAt(it.own, 0.5, side);
			post(
				it.add("iron"),
				[at[0], at[1], at[2]],
				[at[0], at[1] + 0.09, at[2]],
				[0.022, 0.022],
				{ sides: 6 },
			);
		}
	},
	wasen(it) {
		for (const t of [0.16, 0.4, 0.64, 0.84]) thwart(it, t, 0.12);
		lying(it, 0.14, [0.1, 0.86], 0.045);
		// The one oar that it is moved with, over its stern.
		const { z, rim, add } = it;
		post(
			add("beech"),
			[-0.12, rim + 0.02, z(0.36)],
			[-0.2, rim + 0.18, z(0.015)],
			[0.045, 0.05],
			{ sides: 8 },
		);
	},
	sampan(it) {
		const { own, rim, top } = it;
		const half = own.wide / 2 - 0.06;
		awning(it, "straw-dark", half, rim - 0.05, top - 0.014, [0.32, 0.62]);
		for (const t of [0.14, 0.86]) thwart(it, t, 0.3);
		lying(it, 0.3, [0.05, 0.3], 0.045);
	},
	yakata({ own, rim, top, z, add }) {
		const [half, from, to] = [own.wide / 2 - 0.13, z(0.2), z(0.68)];
		const eaves = top - 0.24;
		const posts = 6;
		for (const side of [-1, 1]) {
			for (let k = 0; k < posts; k++) {
				const at = from + ((to - from) * k) / (posts - 1);
				block(
					add("oak"),
					[side * half - 0.03, rim - 0.06, at - 0.03],
					[side * half + 0.03, eaves, at + 0.03],
					0.003,
				);
				if (k)
					// Paper on laths, half drawn over the next.
					block(
						add("paper"),
						[side * half - 0.008, rim + 0.14, at - (to - from) / (posts - 1)],
						[side * half + 0.008, eaves - 0.07, at],
						0.002,
					);
			}
			block(
				add("oak"),
				[side * half - 0.035, rim + 0.1, from],
				[side * half + 0.035, rim + 0.15, to],
				0.003,
			);
			block(
				add("oak"),
				[side * half - 0.035, eaves - 0.08, from],
				[side * half + 0.035, eaves, to],
				0.003,
			);
			// A row of lanterns under the eaves.
			for (let k = 0; k < 7; k++) {
				const at = from + 0.1 + ((to - from - 0.2) * k) / 6;
				const x = side * (half + 0.14);
				swept(
					add("glow"),
					line([
						[x, eaves - 0.24, at],
						[x, eaves - 0.04, at],
					]),
					[
						(t) => 0.05 + 0.07 * Math.sin(Math.PI * t),
						(t) => 0.05 + 0.07 * Math.sin(Math.PI * t),
					],
					{ rows: 6, sides: 8 },
				);
			}
		}
		const over = half + 0.24;
		const roof = Array.from(
			{ length: 9 },
			(_, k): readonly [number, number] => {
				const x = (k / 4 - 1) * over;
				return [x, eaves + 0.05 + 0.19 * (1 - Math.abs(k / 4 - 1) ** 1.6)];
			},
		);
		plate(
			add("cedar"),
			[...roof, ...roof.map(([x, y]) => [x, y - 0.05] as const).toReversed()],
			"z",
			[from - 0.28, to + 0.28],
		);
		block(
			add("oak"),
			[-0.05, eaves + 0.2, from - 0.3],
			[0.05, top, to + 0.3],
			0.004,
		);
	},
	narrowboat({ own, rim, top, z, add }) {
		const [half, from, to] = [own.wide / 2 - 0.16, z(0.15), z(0.7)];
		// Its cabin: the sides lean in, and the roof is a little round.
		const wall = [
			[half, rim - 0.08],
			[half - 0.1, top - 0.09],
			[half * 0.5, top - 0.055],
			[0, top - 0.045],
		] as const;
		plate(
			add(PAINTED),
			[
				...wall,
				...wall
					.map(([x, y]) => [-x, y] as const)
					.toReversed()
					.slice(1),
			],
			"z",
			[from, to],
			20,
		);
		const lean = (y: number) =>
			half - (0.1 * (y - rim + 0.08)) / (top - rim - 0.01);
		for (const side of [-1, 1]) {
			for (let k = 0; k < 6; k++) {
				const at = from + ((to - from) * (k + 0.5)) / 6;
				const [low, high] = [rim + 0.14, top - 0.2];
				if (high - low < 0.1) continue;
				const x = side * lean((low + high) / 2);
				// Round windows in rings of brass.
				post(
					add("brass"),
					[x - side * 0.02, (low + high) / 2, at],
					[x + side * 0.018, (low + high) / 2 + 0.002, at],
					[high - low, high - low],
					{ sides: 18, bevel: 0.004 },
				);
				post(
					add("black-glass"),
					[x, (low + high) / 2, at],
					[x + side * 0.021, (low + high) / 2 + 0.002, at],
					[(high - low) * 0.8, (high - low) * 0.8],
					{ sides: 18 },
				);
			}
			block(
				add("white-paint"),
				[side * lean(top - 0.13) - 0.012, top - 0.15, from + 0.02],
				[side * lean(top - 0.13) + 0.012, top - 0.12, to - 0.02],
				0.002,
			);
		}
		for (const t of [0.3, 0.55])
			post(
				add("iron"),
				[0.12, top - 0.06, z(t)],
				[0.12, top, z(t)],
				[0.13, 0.13],
				{ sides: 12 },
			);
		// What it is steered with.
		swept(
			add("iron"),
			line([
				[0, rim - 0.12, z(0.02)],
				[0, rim + 0.16, z(0.03)],
				[0.06, rim + 0.2, z(0.13)],
			]),
			[0.035, 0.035],
			{ rows: 10, sides: 8 },
		);
	},
	sail(it) {
		const { own, rim, top, z, add } = it;
		thwart(it, 0.16);
		thwart(it, 0.4);
		// Decked over its bow.
		const deck = [0.66, 0.74, 0.82, 0.9, 0.96].map((t) => rimAt(own, t, 1));
		for (const [k, b] of deck.entries()) {
			const a = deck[k - 1];
			if (!a) continue;
			plate(
				add("beech"),
				[
					[a[0], a[2]],
					[b[0], b[2]],
					[-b[0], b[2]],
					[-a[0], a[2]],
				],
				"y",
				[rim - 0.02, rim + 0.012],
			);
		}
		const foot = z(0.62);
		post(add("beech"), [0, it.floor, foot], [0, top, foot], [0.09, 0.05]);
		const boom = rim + 0.72;
		post(
			add("beech"),
			[0, boom, foot - 0.05],
			[0, boom + 0.06, z(0.1)],
			[0.06, 0.05],
		);
		swept(
			add("canvas"),
			line([
				[0, boom + 0.12, foot - 0.12],
				[0, boom + 0.15, z(0.36)],
				[0, boom + 0.13, z(0.13)],
			]),
			[(t) => 0.19 - 0.09 * t, (t) => 0.15 - 0.07 * t],
			{ rows: 14, sides: 10 },
		);
		const stay = (to: V) =>
			post(add("dark-plastic"), [0, top - 0.12, foot], to, [0.012, 0.012], {
				sides: 4,
				bevel: 0,
			});
		stay(rimAt(own, 0.985, 1));
		stay([0, rim + 0.02, z(0.01)]);
		for (const side of [-1, 1]) stay(rimAt(own, 0.56, side));
	},
	motor(it) {
		const { own, rim, floor, top, z, add } = it;
		const deck = [0.6, 0.7, 0.8, 0.88, 0.94].map((t) => rimAt(own, t, 1));
		for (const [k, b] of deck.entries()) {
			const a = deck[k - 1];
			if (!a) continue;
			plate(
				add("white-paint"),
				[
					[a[0], a[2]],
					[b[0], b[2]],
					[-b[0], b[2]],
					[-a[0], a[2]],
				],
				"y",
				[rim - 0.02, rim + 0.02 + 0.012 * k],
			);
		}
		const wide = own.wide / 2 - 0.16;
		const front = z(0.62);
		// The pane before the wheel, leaning back.
		plate(
			add("pane"),
			[
				[front + 0.02, rim + 0.02],
				[front + 0.045, rim + 0.02],
				[front - 0.215, top - 0.03],
				[front - 0.24, top - 0.03],
			],
			"x",
			[-wide, wide],
		);
		block(
			add("iron"),
			[-wide, top - 0.035, front - 0.25],
			[wide, top, front - 0.2],
			0.004,
		);
		for (const side of [-1, 1])
			post(
				add("iron"),
				[side * wide, rim, front + 0.03],
				[side * wide, top - 0.01, front - 0.225],
				[0.03, 0.03],
				{ sides: 6 },
			);
		block(
			add("white-paint"),
			[-wide, floor + 0.14, front - 0.16],
			[wide, rim + 0.02, front + 0.02],
			0.01,
		);
		for (const [low, high] of [
			[z(0.36), z(0.44)],
			[z(0.12), z(0.2)],
		] as const) {
			block(
				add("sheet"),
				[-wide, floor + 0.14, low - 0.1],
				[wide, floor + 0.36, high],
				0.02,
			);
			block(
				add("sheet"),
				[-wide, floor + 0.35, low - 0.12],
				[wide, rim + 0.12, low],
				0.02,
			);
		}
		// The engine, over its stern.
		block(
			add("dark-plastic"),
			[-0.15, rim - 0.06, z(0) - 0.3],
			[0.15, rim + 0.34, z(0) + 0.02],
			0.03,
		);
		block(
			add("dark-plastic"),
			[-0.04, 0.04, z(0) - 0.22],
			[0.04, rim, z(0) - 0.08],
			0.01,
		);
	},
};

export const boat = thing({
	means:
		"A small boat for a river, a canal or a pond; it goes the way that its front looks",
	values: {
		kind: {
			means:
				"what boat it is: a rowing boat, a long flat one of old Japan (wasen), a black one under a mat from the Chinese water towns (sampan), a Japanese one with a roof and lanterns (yakata), a canal boat with a cabin, a small sailing boat, or a motor boat",
			usual: "rowing",
			of: boatNames,
		},
		paint: {
			means:
				"the colour of its sides: as such boats have it (own), bare wood, white, green, blue, red or dark",
			usual: "own",
			of: ["own", ...(Object.keys(paints) as (keyof typeof paints)[])],
		},
	},
	make({ kind, paint }, chance) {
		const own = boats[kind];
		const may = usual[kind];
		const colour =
			paints[paint === "own" ? may[Math.floor(chance() * may.length)]! : paint];
		const all = new Map<StuffName, Solid>();
		const add = (stuff: StuffName) => {
			const it = stuff === PAINTED ? (colour ?? stuff) : stuff;
			const known = all.get(it) ?? solid();
			all.set(it, known);
			return known;
		};
		const [outer, inner, rims] = [solid(), solid(), solid()];
		hull(own, outer, inner);
		for (const side of [-1, 1])
			swept(
				rims,
				line(
					Array.from({ length: 15 }, (_, k) =>
						rimAt(own, 0.004 + (0.992 * k) / 14, side),
					),
				),
				[0.05, WIDE],
				{ rows: 26, sides: 6 },
			);
		// Its rim goes round its ends too.
		for (const [t, from, to] of [
			[0.004, -0.02, 0.05],
			[0.996, -0.07, 0.02],
		] as const) {
			const [x, y, z] = rimAt(own, t, 1);
			block(
				rims,
				[-x - 0.02, y - 0.025, z + from],
				[x + 0.02, y + 0.025, z + to],
				0.004,
			);
		}
		fitted[kind]({
			own,
			top: own.draught + own.high,
			rim: own.draught + own.side,
			floor: floorOf(own),
			z: (t) => (t - 0.5) * own.long,
			add,
		});
		const parts: Part[] = [
			{ name: "hull", stuff: colour ?? "walnut", shape: meshOf(outer) },
			{ name: "inside", stuff: "oak", shape: meshOf(inner) },
			{
				name: "rim",
				stuff: colour === "black-steel" ? "black-steel" : "oak",
				shape: meshOf(rims),
			},
			...[...all].map(([stuff, own]): Part => ({
				name: `fitted-${stuff}`,
				stuff,
				shape: meshOf(own),
			})),
		];
		return { parts, draught: own.draught };
	},
});
