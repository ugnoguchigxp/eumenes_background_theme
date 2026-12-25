import {
	BEND,
	HEAD,
	PLANE,
	railsOf,
	type P,
	trackOf,
} from "../algorithms/rooms";
import {
	bent,
	block,
	meshOf,
	plate,
	post,
	type Solid,
	solid,
} from "../algorithms/solid";
import { add, cross, scale, sub, unit, type V } from "../algorithms/vector";
import { type Part, thing } from "./kit/thing";

/** How wide what guides it is at either side, and how deep. */
const GUIDE = 0.07;
const DEEP = 0.12;
/** How high a slat of a shutter is, how far it stands out, and how high the bar at the foot is. */
const SLAT = 0.085;
const OUT = 0.014;
const BAR = 0.075;
/** How high a panel is, about, and how thick; and how far its frame stands out. */
const PANEL = 0.52;
const THICK = 0.045;
const RIM = 0.014;

export const gate = thing({
	means:
		"A wide door that goes up, as of a garage or a warehouse, to be set into a wall, seen from in the room: a shutter of slats that rolls up into a box, or panels on rails that run back under the ceiling",
	values: {
		kind: {
			means:
				"what it is like: shutter (steel slats that roll up into a box above) or sectional (wide panels with a row of small panes, which run back under the ceiling on rails)",
			usual: "shutter",
			of: ["shutter", "sectional"],
		},
		wide: { means: "how wide it is", usual: 2.7, least: 1.8, most: 5 },
		high: {
			means: "how high it is, with what it goes up into",
			usual: 2.5,
			least: 1.8,
			most: 4,
		},
		open: {
			means: "how far it is up: 0 shut, 1 all the way",
			usual: 0,
			least: 0,
			most: 1,
		},
		rails: {
			means:
				"how far into the room the rails of one in panels may go at the most",
			usual: 4,
			least: 0.05,
			most: 4,
		},
		stuff: {
			means: "what it is of",
			usual: "grey-body",
			of: [
				"grey-body",
				"white-paint",
				"alu",
				"zinc",
				"black-steel",
				"paint-green",
				"paint-blue",
			],
		},
	},
	make({ kind, wide, high, open, rails, stuff }) {
		const box = {
			leaf: solid(),
			over: solid(),
			frame: solid(),
			metal: solid(),
			dark: solid(),
			glass: solid(),
			"glass-over": solid(),
		};
		const half = wide / 2;
		const top = high - HEAD;
		for (const s of [-1, 1])
			block(
				box.frame,
				[s * half, 0, -DEEP],
				[s * (half - GUIDE), kind === "shutter" ? top : high, PLANE - 0.022],
				0.003,
			);
		if (kind === "shutter") rolled(box, half, high, top * (1 - open));
		else {
			const { long, up } = railsOf(high, rails);
			run(box, half, high, Math.min(top * open, up), long);
		}
		const parts: Part[] = [];
		const part = (name: string, of: Part["stuff"], from: Solid) => {
			if (from.index.length)
				parts.push({ name, stuff: of, shape: meshOf(from) });
		};
		part("leaf", stuff, box.leaf);
		part("leaf-over", stuff, box.over);
		part("frame", kind === "shutter" ? stuff : "white-paint", box.frame);
		part("rails", "zinc", box.metal);
		part("iron", "black-steel", box.dark);
		part("pane", "pane", box.glass);
		part("pane-over", "pane", box["glass-over"]);
		return { parts };
	},
});

type Boxes = Record<"leaf" | "over" | "frame" | "metal" | "dark", Solid> &
	Record<"glass" | "glass-over", Solid>;

/** A shutter of which `down` metres hang out of its box. */
function rolled(box: Boxes, half: number, high: number, down: number) {
	const top = high - HEAD;
	const foot = top - down;
	block(box.frame, [-half, top, -DEEP], [half, high, 0.17], 0.008);
	// (The lids at its ends stand out a little, with what turns it on one of them.)
	for (const s of [-1, 1])
		block(
			box.metal,
			[s * half, top + 0.006, 0.166],
			[s * (half - 0.05), high - 0.006, 0.176],
			0.003,
		);
	// What it runs in at either side: a lip before it, and one behind.
	for (const s of [-1, 1]) {
		block(
			box.frame,
			[s * half, 0, PLANE + 0.02],
			[s * (half - GUIDE), top, 0.004],
			0.003,
		);
		block(
			box.dark,
			[s * (half - 0.004), 0.002, PLANE - 0.021],
			[s * (half - GUIDE + 0.012), top, PLANE + 0.019],
			0,
		);
	}
	const inner = half - GUIDE + 0.008;
	// (Rolled up, its bar still shows.)
	const bar = Math.min(foot, top - 0.03);
	block(
		box.metal,
		[-inner, bar, PLANE - 0.018],
		[inner, Math.min(top + 0.01, bar + BAR), PLANE + 0.018],
		0.004,
	);
	// Somebody pulls it down by these.
	for (const x of [-0.32, 0.32])
		block(
			box.dark,
			[x * half - 0.07, bar + 0.012, PLANE + 0.016],
			[x * half + 0.07, bar + 0.03, PLANE + 0.034],
			0.003,
		);
	const low = bar + BAR - 0.004;
	if (top - low < 0.02) return;
	// (The slats are the same however far down it is: the uppermost goes up into the box.)
	const many = Math.ceil((top - low) / SLAT);
	const before: [number, number][] = [];
	for (let k = 0; k < many; k++)
		for (const [t, out] of [
			[0, 0],
			[0.1, 0.1],
			[0.34, 0.92],
			[0.6, 1],
			[0.9, 0.24],
		] as const) {
			const y = low + (k + t) * SLAT;
			if (y < top + 0.02) before.push([PLANE - 0.004 + out * OUT, y]);
		}
	const last = Math.max(before.at(-1)![1] + 0.004, top + 0.004);
	plate(
		box.leaf,
		[
			[PLANE - 0.008, low],
			...before,
			[PLANE - 0.004, last],
			[PLANE - 0.008, last],
		],
		"x",
		[-inner, inner],
		50,
	);
}

/** Panels on rails, all of them `up` metres further than when it is shut. */
function run(box: Boxes, half: number, high: number, up: number, long: number) {
	const top = high - HEAD;
	const way = trackOf(high);
	const track = (s: number): V => {
		const { y, z } = way(s);
		return [0, y, z];
	};
	// The board over it, which it is hung before.
	block(
		box.frame,
		[-half + GUIDE, top - 0.02, -DEEP],
		[half - GUIDE, high, PLANE - 0.022],
		0.003,
	);
	const inner = half - GUIDE - 0.012;
	const many = Math.max(3, Math.round(top / PANEL));
	const each = top / many;
	/** Its frame parts it into fields as wide as they are to look at. */
	const fields = Math.max(2, Math.round((inner * 2) / 0.95));
	for (let i = 0; i < many; i++) {
		const [from, to] = [track(up + i * each), track(up + (i + 1) * each)];
		const rise = unit(sub(to, from));
		const look = cross([1, 0, 0], rise);
		const flat = look[1] < -0.98;
		const place = ([x, y, z]: V): V =>
			add(add([x, from[1], from[2]], scale(rise, y)), scale(look, z));
		const panel = solid();
		const glass = solid();
		const metal = solid();
		const tall = each - 0.005;
		const back = -THICK + RIM;
		const lit = i === many - 2;
		const rim = 0.055;
		const [low, over] = [rim + 0.02, tall - rim - 0.02];
		const step = (inner * 2) / fields;
		for (let k = 0; k < fields; k++) {
			const [a, b] = [-inner + k * step, -inner + (k + 1) * step];
			const [l, r] = [
				a + (k ? rim / 2 : rim),
				b - (k < fields - 1 ? rim / 2 : rim),
			];
			if (!lit) {
				block(panel, [a, 0, -THICK], [b, tall, back], 0);
				// (A field that is raised a little within its frame.)
				block(
					panel,
					[l + 0.05, low + 0.03, back - 0.001],
					[r - 0.05, over - 0.03, back + 0.006],
					0.003,
					["-z"],
				);
				continue;
			}
			const [gl, gr] = [l + 0.05, r - 0.05];
			for (const [p, q] of [
				[
					[a, 0],
					[b, low],
				],
				[
					[a, over],
					[b, tall],
				],
				[
					[a, low],
					[gl, over],
				],
				[
					[gr, low],
					[b, over],
				],
			] as const)
				block(panel, [...p, -THICK], [...q, back], 0);
			block(glass, [gl, low, -THICK + 0.012], [gr, over, -THICK + 0.016], 0);
		}
		// Its frame: a rail below and above, and a stile between any two fields.
		for (const [y0, y1] of [
			[0, rim],
			[tall - rim, tall],
		] as const)
			block(panel, [-inner, y0, back - 0.001], [inner, y1, 0], 0.003, ["-z"]);
		for (let k = 0; k <= fields; k++) {
			const x = Math.min(
				inner - rim / 2,
				Math.max(-inner + rim / 2, -inner + k * step),
			);
			block(
				panel,
				[x - rim / 2, rim - 0.002, back - 0.001],
				[x + rim / 2, tall - rim + 0.002, -0.0006],
				0.003,
				["-z"],
			);
			// (A hinge holds it to the next.)
			if (i < many - 1)
				block(
					metal,
					[x - 0.03, tall - 0.045, -0.001],
					[x + 0.03, tall + 0.03, 0.006],
					0.002,
				);
		}
		for (const own of [panel, glass, metal]) bent(own, place);
		pour(panel, flat ? box.over : box.leaf);
		pour(glass, flat ? box["glass-over"] : box.glass);
		pour(metal, box.metal);
	}
	// The rails: up, round the bend and back, one at each side; and what holds their ends apart.
	const end = top + (BEND * Math.PI) / 2 + long;
	const stops = [
		0.02,
		top,
		...[1, 2, 3, 4, 5].map((k) => top + (k * BEND * Math.PI) / 12),
		top + (BEND * Math.PI) / 2,
		end,
	];
	const band = (off: number) =>
		stops.map((s): P => {
			const { y, z } = way(s);
			const a = Math.min(1, Math.max(0, (s - top) / BEND / (Math.PI / 2)));
			const turn = (a * Math.PI) / 2;
			return [z + Math.cos(turn) * off, y - Math.sin(turn) * off];
		});
	for (const s of [-1, 1]) {
		const x = [s * (half - GUIDE + 0.004), s * (half - GUIDE - 0.008)];
		const across = [Math.min(...x), Math.max(...x)] as const;
		plate(
			box.metal,
			[...band(-0.036), ...band(0.03).toReversed()],
			"x",
			across,
		);
	}
	const { y, z } = way(end);
	block(
		box.metal,
		[-half + GUIDE - 0.004, y + 0.037, z - 0.045],
		[half - GUIDE + 0.004, y + 0.043, z],
		0.001,
	);
	// What bears its weight: a shaft with a spring round it at both sides of the middle, and a drum for the cable at each end.
	const at = [high - 0.05, PLANE + 0.03] as const;
	const shaft = (from: number, to: number, thick: number, into: Solid) =>
		post(into, [from, ...at], [to, ...at], [thick, thick], {
			sides: 12,
			bevel: 0.002,
		});
	shaft(-inner, inner, 0.024, box.metal);
	for (const s of [-1, 1]) {
		const [from, to] = [0.09, Math.min(0.95, inner * 0.72)];
		shaft(
			Math.min(s * from, s * to),
			Math.max(s * from, s * to),
			0.05,
			box.dark,
		);
		const drum = s * (inner - 0.03);
		shaft(drum - 0.022, drum + 0.022, 0.088, box.metal);
	}
	block(
		box.metal,
		[-0.035, high - 0.1, PLANE - 0.024],
		[0.035, high - 0.004, PLANE + 0.036],
		0.003,
	);
	// One lifts it by this.
	if (up < 0.02)
		block(
			box.dark,
			[-0.09, 0.09, PLANE - 0.002],
			[0.09, 0.115, PLANE + 0.03],
			0.004,
		);
}

/** Puts all of one box into another. */
function pour(from: Solid, into: Solid) {
	const first = into.position.length / 3;
	for (const v of from.position) into.position.push(v);
	for (const v of from.normal) into.normal.push(v);
	for (const i of from.index) into.index.push(first + i);
}
