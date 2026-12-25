import {
	line,
	meshOf,
	post,
	solid,
	spun,
	swept,
	type Row,
	type Solid,
	type V,
} from "../algorithms/solid";
import { gently, mix } from "../algorithms/vector";
import { alike, thing, type Part } from "./kit/thing";

/** How high one coil of its side is, and how far it stands out; how thick the side is, and the rim. */
const COIL = 0.017;
const BUMP = 0.0035;
const WALL = 0.01;
const RIM = 0.01;
/** How wide its foot is, as a share of its brim. */
const FOOT = 0.78;

export const basket = thing({
	means: "A round basket of wicker, open above, to carry food or a harvest in",
	values: {
		wide: {
			means: "how wide it is at its brim",
			usual: 0.36,
			least: 0.24,
			most: 0.6,
		},
		side: {
			means: "how high its side is, without the handle",
			usual: 0.16,
			least: 0.1,
			most: 0.3,
		},
		handle: {
			means: "whether a handle goes over it from side to side",
			usual: "over",
			of: ["over", "none"],
		},
		holds: {
			means:
				"what lies in it: loaves, round fruit, or dry spaghetti in bundles",
			usual: "nothing",
			of: ["nothing", "bread", "fruit", "pasta"],
		},
		stuff: {
			means: "what it is woven of",
			usual: "wicker",
			of: ["wicker", "wicker-dark", "straw"],
		},
	},
	make({ wide, side, handle, holds, stuff }, chance) {
		const brim = wide / 2 - RIM / 2;
		const far = (up: number) =>
			brim * mix(FOOT, 1, Math.sin((Math.PI / 2) * Math.min(1, up / side)));
		const many = Math.round((side - RIM) / COIL);
		const each = (side - RIM) / many;
		const middle = (k: number) => (k + 0.5) * each;
		const coils = Array.from({ length: many }, (_, k) =>
			[-1.2, -0.45, 0.45, 1.2].map((turn): Row => {
				const [c, s] = [Math.cos(turn), Math.sin(turn)];
				const up = middle(k) + (each / 2) * (s / Math.sin(1.2));
				return [far(up) - BUMP + BUMP * c, up, c, s];
			}),
		).flat();
		const woven = solid();
		spun(woven, [
			[0, 0, 0, -1],
			[far(0) - BUMP, 0, 0, -1],
			...coils,
			[brim - BUMP, side - RIM / 2, 1, 0],
			[brim - WALL, side - RIM / 2, -1, 0],
			...[0.7, 0.4, 0.15].map((t): Row => [
				far(side * t) - WALL,
				side * t,
				-1,
				0.2,
			]),
			[far(0) - WALL * 2, WALL, 0, 1],
			[0, WALL, 0, 1],
		]);
		const edge = solid();
		spun(
			edge,
			Array.from({ length: 9 }, (_, k): Row => {
				const turn = (k / 8) * Math.PI * 2;
				const [c, s] = [Math.cos(turn), Math.sin(turn)];
				return [brim - RIM / 2 + RIM * c, side - RIM + RIM * s, c, s];
			}),
		);
		const over = Math.min(0.2, wide * 0.5);
		if (handle === "over") {
			const root = brim - WALL - 0.007;
			// (From inside the one side, round over the middle, down inside the other.)
			const foot = far(side * 0.5) - WALL - 0.004;
			const rise = side * 0.1 + over;
			swept(
				edge,
				line([
					[foot, side * 0.5, 0],
					...Array.from({ length: 13 }, (_, k): V => {
						const turn = (k / 12) * Math.PI;
						return [
							root * Math.cos(turn),
							side * 0.9 + rise * Math.sin(turn),
							0,
						];
					}),
					[-foot, side * 0.5, 0],
				]),
				[0.011, 0.019],
				{ rows: 34, sides: 8, up: [0, 0, 1] },
			);
		}
		const parts: Part[] = [
			{ name: "side", stuff, shape: meshOf(woven) },
			{
				name: "rim",
				stuff: stuff === "wicker-dark" ? "wicker" : "wicker-dark",
				shape: meshOf(edge),
			},
		];
		if (holds !== "nothing") {
			// (What it holds lies on a cloth: in a deep one it would not be seen on the floor of it.)
			const bed = side * 0.62;
			const room = far(bed) - WALL;
			const cloth = solid();
			spun(cloth, [
				[0, bed, 0, 1],
				[room * 0.7, bed - 0.002, 0.1, 1],
				[room + 0.002, bed + 0.012, -0.4, 1],
			]);
			parts.push({ name: "cloth", stuff: "sheet", shape: meshOf(cloth) });
			parts.push(...heaps[holds]({ bed, room: room - 0.014, side, chance }));
		}
		const held = middle(Math.round(many * 0.62));
		return {
			parts,
			grips: { both: alike({ palm: [far(held), held, 0], into: [-1, 0, 0] }) },
		};
	},
});

type Heap = (asked: {
	/** How high the cloth lies, how far it is from the middle to the side there, and how high that is. */
	bed: number;
	room: number;
	side: number;
	chance: () => number;
}) => Part[];
const heaps: Record<"bread" | "fruit" | "pasta", Heap> = {
	bread({ bed, room, chance }) {
		const thick = Math.min(0.085, room * 0.6);
		const many = Math.max(2, Math.floor((room * 1.9) / thick));
		const loaves = solid();
		const lay = (off: number, up: number, turn: number, far: number) => {
			const half = Math.max(
				thick * 0.7,
				Math.min(0.12, Math.sqrt(Math.max(0, far ** 2 - off ** 2))),
			);
			const [c, s] = [Math.cos(turn), Math.sin(turn)];
			const at = (along: number): V => [
				c * along - s * off,
				up,
				s * along + c * off,
			];
			// (Rounded all over, and flatter than it is wide.)
			lump(loaves, at(-half), at(half), [thick * 0.76, thick], (t) =>
				Math.max(0.12, gently(Math.min(t, 1 - t) * 3.4) ** 0.5),
			);
		};
		for (let k = 0; k < many; k++)
			lay(
				(k - (many - 1) / 2) * thick * 0.98,
				bed + thick * 0.38,
				0.5,
				room * 0.98,
			);
		for (const s of [-1, 1])
			lay(
				s * thick * 0.52,
				bed + thick * 1.06,
				2 + (chance() - 0.5) * 0.3,
				room * 0.8,
			);
		return [{ name: "bread", stuff: "crust", shape: meshOf(loaves) }];
	},
	fruit({ bed, room, chance }) {
		const r = Math.min(0.042, room / 3.1);
		const [red, yellow] = [solid(), solid()];
		const lay = (x: number, up: number, z: number) =>
			lump(
				chance() < 0.72 ? red : yellow,
				[x - r, up, z],
				[x + r, up, z],
				[r * 2, r * 2],
				(t) => Math.max(0.1, Math.sqrt(1 - (t * 2 - 1) ** 2)),
			);
		// (Side by side as closely as balls lie, and three more in the hollows between them.)
		const step = r * 2.02;
		for (let i = -3; i <= 3; i++)
			for (let k = -3; k <= 3; k++) {
				const [x, z] = [(i + k / 2) * step, (k * step * Math.sqrt(3)) / 2];
				if (Math.hypot(x, z) + r <= room + 1e-3) lay(x, bed + r * 0.96, z);
			}
		for (let k = 0; k < 3; k++) {
			const turn = Math.PI / 6 + (k * Math.PI * 2) / 3;
			const out = step / Math.sqrt(3);
			lay(Math.cos(turn) * out, bed + r * 2.6, Math.sin(turn) * out);
		}
		// (By chance all of it may be of one colour.)
		return (
			[
				["fruit", "apple", red],
				["fruit-yellow", "lemon", yellow],
			] as const
		).flatMap(([name, stuff, box]) =>
			box.index.length ? [{ name, stuff, shape: meshOf(box) }] : [],
		);
	},
	pasta({ bed, room, side, chance }) {
		const [sticks, bands] = [solid(), solid()];
		const thick = Math.min(0.038, room * 0.3);
		// (An odd number, from the front on: so none stands where the handle does.)
		const many = 5 + 2 * Math.min(3, Math.floor(room / thick / 1.7) - 1);
		for (let k = 0; k < many; k++) {
			const turn = Math.PI / 2 + (k * Math.PI * 2) / many;
			// They stand on the cloth and lean on the side.
			const [low, high] = [room * 0.35, room - thick * 0.6];
			const rise = side - bed + 0.01;
			const long = 0.25 + (chance() - 0.5) * 0.012;
			const way = [high - low, rise];
			const whole = Math.hypot(...way);
			// (No flatter than so, or they would lie over the hands.)
			const lean = Math.min(way[0]! / whole, 0.42);
			const up = Math.sqrt(1 - lean ** 2);
			const at = (t: number): V => {
				const out = high - lean * (rise / up) + lean * long * t;
				return [
					Math.cos(turn) * out,
					bed + 0.004 + up * long * t,
					Math.sin(turn) * out,
				];
			};
			post(sticks, at(0), at(1), [thick, thick], { sides: 10, bevel: 0.002 });
			post(bands, at(0.5), at(0.6), [thick + 0.003, thick + 0.003], {
				sides: 10,
				bevel: 0.0005,
			});
		}
		return [
			{ name: "pasta", stuff: "pasta", shape: meshOf(sticks) },
			{ name: "bands", stuff: "print-blue", shape: meshOf(bands) },
		];
	},
};

/** Something round from one end to the other, as high and as wide as told; `full` is how much of that it has on the way. */
function lump(
	out: Solid,
	from: V,
	to: V,
	[high, wide]: readonly [number, number],
	full: (t: number) => number,
) {
	swept(out, line([from, to]), [(t) => high * full(t), (t) => wide * full(t)], {
		rows: 10,
		sides: 11,
		even: 1,
	});
}
