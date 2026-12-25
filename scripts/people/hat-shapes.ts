/**
 * Hats that keep their own shape: a crown on the band round the head, and a brim or a peak below it. One
 * making for all of them; what a hat is like is one entry of the table.
 */
import { blend } from "./hair-art";
import { COLUMNS, sheet } from "./hair-dome";
import {
	add,
	dirOf,
	mix,
	type P,
	type Skull,
	smooth,
	sub,
	unit,
} from "./hair-head";
import type { Solids } from "./hair-mesh";
import type { Art } from "./piece";
import { lightness } from "./wear-paint";

/** Something that is so in front, so at the sides and so behind. */
export type Around = [front: number, side: number, back: number];
export const roundabout = ([front, side, back]: Around, round: number) => {
	const a = Math.abs(round);
	return a < 90
		? mix(front, side, smooth(20, 80, a))
		: mix(side, back, smooth(90, 160, a));
};
type Weave = "felt" | "straw" | "cap" | "uniform" | "pleats" | "shell" | "gold";
interface Shape {
	label: string;
	weave: Weave;
	/** How far down from the top of the head the band lies, in degrees. */
	sits: Around;
	/** From the band up: how high in metres, and how wide beside the band. */
	crown: [high: number, wide: number][];
	/** A ribbon round the band, so high. */
	ribbon?: number;
	brim?: {
		wide: Around;
		/** How far it falls for each metre out; below 0 it rises. */
		fall: Around;
		/** How far its edge turns up in the end. */
		curl?: Around;
		/** Waves of a soft one. */
		wave?: number;
	};
	peak?: {
		long: number;
		half: number;
		fall: number;
		/** How much darker than the crown. */
		shade?: number;
	};
	/** Pressed in along the top, from before to behind. */
	dent?: number;
	/** How far its top leans back. */
	lean?: number;
	/** Higher in front than behind by so much. */
	rise?: number;
	pleats?: number;
	/** Ribs over a hard shell. */
	ribs?: boolean;
	/** A sign, or a button on top. */
	sign?: boolean;
	button?: boolean;
	/** A stiff square on top, half as wide as this, with a tassel. */
	board?: number;
	/** Open above, with points: hair is seen within it. */
	points?: number;
}
export const shapes = {
	peakedCap: {
		label: "制帽",
		weave: "uniform",
		sits: [63, 77, 94],
		ribbon: 0.036,
		crown: [
			[0.036, 1.03],
			[0.058, 1.24],
			[0.069, 1.29],
			[0.078, 1.24],
			[0.09, 0.8],
			[0.094, 0.4],
			[0.094, 0],
		],
		rise: 0.026,
		peak: { long: 0.054, half: 62, fall: 0.62 },
		sign: true,
	},
	cap: {
		label: "つば付き帽子",
		weave: "cap",
		sits: [62, 79, 99],
		crown: [
			[0.028, 1.03],
			[0.054, 1.01],
			[0.076, 0.9],
			[0.092, 0.68],
			[0.101, 0.38],
			[0.103, 0],
		],
		peak: { long: 0.084, half: 66, fall: 0.42, shade: 0.28 },
		button: true,
	},
	strawHat: {
		label: "麦わら帽子",
		weave: "straw",
		sits: [62, 74, 90],
		ribbon: 0.026,
		crown: [
			[0.026, 1.0],
			[0.07, 0.95],
			[0.094, 0.86],
			[0.106, 0.66],
			[0.109, 0.35],
			[0.109, 0],
		],
		brim: { wide: [0.1, 0.105, 0.1], fall: [0.2, 0.12, 0.24], wave: 0.004 },
	},
	fedora: {
		label: "中折れ帽",
		weave: "felt",
		sits: [62, 74, 91],
		ribbon: 0.026,
		crown: [
			[0.026, 1.0],
			[0.07, 0.93],
			[0.105, 0.84],
			[0.122, 0.66],
			[0.126, 0.38],
			[0.124, 0],
		],
		dent: 0.03,
		rise: 0.012,
		brim: {
			wide: [0.058, 0.05, 0.052],
			fall: [0.34, 0.05, -0.12],
			curl: [0, 0.012, 0.014],
		},
	},
	bowler: {
		label: "山高帽",
		weave: "felt",
		sits: [61, 73, 89],
		ribbon: 0.022,
		crown: [
			[0.022, 1.02],
			[0.06, 0.99],
			[0.088, 0.85],
			[0.106, 0.6],
			[0.115, 0.3],
			[0.117, 0],
		],
		brim: {
			wide: [0.032, 0.036, 0.032],
			fall: [0.18, 0, 0.18],
			curl: [0.002, 0.018, 0.002],
		},
	},
	topHat: {
		label: "シルクハット",
		weave: "felt",
		sits: [60, 72, 88],
		ribbon: 0.03,
		crown: [
			[0.03, 0.98],
			[0.085, 0.95],
			[0.135, 0.99],
			[0.148, 1.02],
			[0.151, 0.96],
			[0.151, 0.5],
			[0.151, 0],
		],
		brim: {
			wide: [0.044, 0.04, 0.044],
			fall: [0.2, 0, 0.2],
			curl: [0, 0.016, 0],
		},
	},
	toque: {
		label: "コック帽",
		weave: "pleats",
		sits: [62, 75, 92],
		ribbon: 0.05,
		crown: [
			[0.05, 1.0],
			[0.07, 1.1],
			[0.115, 1.2],
			[0.158, 1.22],
			[0.186, 1.06],
			[0.196, 0.6],
			[0.192, 0],
		],
		pleats: 17,
	},
	hardHat: {
		label: "安全帽",
		weave: "shell",
		sits: [64, 80, 97],
		crown: [
			[0.02, 1.13],
			[0.05, 1.1],
			[0.08, 0.96],
			[0.102, 0.72],
			[0.114, 0.42],
			[0.118, 0],
		],
		ribs: true,
		brim: { wide: [0.034, 0.016, 0.018], fall: [0.42, 0.4, 0.4] },
	},
	crown: {
		label: "冠",
		weave: "gold",
		sits: [52, 62, 72],
		crown: [
			[0.024, 1.07],
			[0.074, 1.2],
		],
		points: 9,
	},
	kasa: {
		label: "すげ笠",
		weave: "straw",
		sits: [56, 68, 80],
		crown: [
			[0.03, 0.96],
			[0.062, 0.78],
			[0.088, 0.53],
			[0.105, 0.24],
			[0.11, 0],
		],
		brim: { wide: [0.115, 0.115, 0.115], fall: [0.46, 0.56, 0.62] },
	},
	mortarboard: {
		label: "式の角帽",
		weave: "felt",
		sits: [58, 72, 90],
		crown: [
			[0.02, 1.01],
			[0.05, 0.97],
			[0.072, 0.8],
			[0.078, 0],
		],
		board: 0.122,
	},
	pillbox: {
		label: "筒形の帽子",
		weave: "uniform",
		sits: [50, 60, 72],
		ribbon: 0.018,
		crown: [
			[0.018, 1.02],
			[0.05, 1.02],
			[0.056, 0.95],
			[0.058, 0.5],
			[0.058, 0],
		],
	},
	cloche: {
		label: "釣り鐘形の帽子",
		weave: "felt",
		sits: [68, 86, 104],
		ribbon: 0.03,
		crown: [
			[0.03, 0.99],
			[0.075, 0.98],
			[0.11, 0.86],
			[0.132, 0.62],
			[0.142, 0.32],
			[0.144, 0],
		],
		brim: { wide: [0.022, 0.03, 0.018], fall: [0.7, 0.9, 1.2] },
	},
	pointedHat: {
		label: "とんがり帽子",
		weave: "felt",
		sits: [62, 74, 90],
		ribbon: 0.026,
		crown: [
			[0.026, 0.99],
			[0.08, 0.82],
			[0.14, 0.58],
			[0.2, 0.36],
			[0.255, 0.17],
			[0.295, 0],
		],
		lean: 0.085,
		brim: { wide: [0.09, 0.1, 0.095], fall: [0.22, 0.14, 0.26], wave: 0.011 },
	},
} satisfies Record<string, Shape>;
export type Shaped = keyof typeof shapes;
export const isShaped = (hat: string): hat is Shaped => hat in shapes;

/** How wide its brim is that way, and how far it falls for each metre out. */
export function brimOf(hat: Shaped) {
	const { brim }: Shape = shapes[hat];
	return (round: number) => ({
		wide: brim ? roundabout(brim.wide, round) : 0,
		fall: brim ? roundabout(brim.fall, round) : 0,
	});
}

/** Heights in the picture: of the crown, the ribbon, the brim and its underside. */
const zones = {
	crown: [0.01, 0.44],
	ribbon: [0.47, 0.55],
	brim: [0.58, 0.77],
	under: [0.8, 0.98],
} as const;

/** The hat of that name on this head. */
export function shaped(all: Solids, skull: Skull, name: Shaped) {
	const hat: Shape = shapes[name];
	const { big } = skull;
	const [cx, , cz] = skull.c;
	const turns = Array.from(
		{ length: COLUMNS + 1 },
		(_, i) => (i / COLUMNS) * 360 - 180,
	);
	const band = turns.map((round) =>
		skull.at(
			dirOf(roundabout(hat.sits, round), round),
			hat.points ? 0.012 : 0.008,
		),
	);
	/** Kept outside the head, whatever the cut asks. */
	const over = (p: P): P => {
		const rel = sub(p, skull.c);
		const d = unit(rel);
		const need = skull.radius(d) + 0.009;
		return Math.hypot(...rel) < need ? add(skull.c, d, need) : p;
	};
	const top = hat.crown.at(-1)![0];
	const mean = band.reduce((sum, p) => sum + p[1], 0) / band.length;
	const ring = (high: number, wide: number) =>
		turns.map((round, i): P => {
			const a = (round * Math.PI) / 180;
			const [bx, by, bz] = band[i]!;
			const share = high / top;
			const pleat = hat.pleats
				? 1 + 0.035 * Math.sin(a * hat.pleats) * smooth(0.25, 0.45, share)
				: 1;
			const x = cx + (bx - cx) * wide * pleat;
			const z =
				cz + (bz - cz) * wide * pleat - (hat.lean ?? 0) * share ** 2.2 * big;
			const front = (z - cz) / 0.1;
			const dent =
				(hat.dent ?? 0) *
				smooth(0.55, 0.95, share) *
				Math.exp(-(((x - cx) / (0.03 * big)) ** 2)) *
				(0.72 + 0.28 * front);
			const rib = hat.ribs
				? 0.0035 *
					smooth(0.12, 0.5, share) *
					Math.max(
						...[-0.034, 0, 0.034].map((at) =>
							Math.exp(-(((x - cx - at * big) / 0.009) ** 2)),
						),
					)
				: 0;
			// The band leans with the head; the higher, the more level it is all round.
			const level = mix(by, mean, 0.6 * share);
			const p: P = [
				x,
				level +
					(high + (hat.rise ?? 0) * share * front * wide - dent + rib) * big,
				z,
			];
			return hat.points ? p : over(p);
		});
	const rows: P[][] = [];
	const heights: number[] = [];
	const lines: number[] = [];
	const row = (places: P[], v: number, line = 1) => {
		rows.push(places);
		heights.push(v);
		lines.push(line);
	};
	const [from, to] = zones.crown;
	if (hat.points) {
		// A wall with points, seen from without and within.
		const teeth = ring(...hat.crown[1]!).map((p, i) => {
			const tooth = Math.abs(((i / COLUMNS) * hat.points! + 0.5) % 1) * 2 - 1;
			return add(p, [0, 1, 0], -0.042 * big * Math.abs(tooth) ** 0.8);
		});
		const inner = (places: P[]) =>
			places.map((p): P => [
				cx + (p[0] - cx) * 0.965,
				p[1],
				cz + (p[2] - cz) * 0.965,
			]);
		row(teeth, 0.02);
		row(ring(...hat.crown[0]!), 0.24);
		row(band, 0.43);
		row(inner(band), zones.under[0], 0);
		row(inner(teeth), zones.under[1]);
	} else {
		const crown = hat.crown.toReversed();
		crown.forEach(([high, wide], j) =>
			row(
				ring(high, wide),
				mix(from, to, j / (crown.length - (hat.ribbon ? 1 : 0))),
				j ? 1 : 0,
			),
		);
		if (hat.ribbon) {
			row(ring(...crown.at(-1)!), zones.ribbon[0]);
			row(ring(0, 1.015), zones.ribbon[1]);
		} else row(ring(0, 1.01), to);
		const { brim } = hat;
		if (brim) {
			const edge = (share: number, low: number) =>
				turns.map((round, i): P => {
					const a = (round * Math.PI) / 180;
					const wide = roundabout(brim.wide, round) * share * big;
					const fall =
						roundabout(brim.fall, round) * wide -
						roundabout(brim.curl ?? [0, 0, 0], round) * share ** 2.4 * big -
						(brim.wave ?? 0) * Math.sin(a * 5 + 1) * share;
					return add(band[i]!, [
						Math.sin(a) * wide,
						-fall - low,
						Math.cos(a) * wide,
					]);
				});
			for (const [j, share] of [0, 0.35, 0.7, 1].entries())
				row(edge(share, 0), mix(...zones.brim, j / 3), j ? 1 : 0.6);
			for (const [j, share] of [0.99, 0.5, 0].entries())
				row(edge(share, 0.004), mix(...zones.under, 1 - j / 2), j ? 0 : 1);
		} else
			row(
				turns.map((round) =>
					skull.at(dirOf(roundabout(hat.sits, round) - 2, round), 0.002),
				),
				zones.under[0],
				0,
			);
	}
	sheet(
		all,
		rows,
		(j) => heights[j]!,
		(j) => lines[j]!,
	);
	if (hat.peak) peaked(all, skull, hat, hat.peak);
	const knob = (at: P, wide: number, thick: number, strip: number) =>
		all.lock(
			[-0.5, 0, 0.5].map((k) => add(at, [k * wide, 0, 0])),
			{ wide, thick, root: 0.85, full: 5, line: 1, strip },
		);
	if (hat.board) {
		const half = hat.board * big;
		const middle = ring(...hat.crown.at(-1)!)[0]!;
		const square = (much: number, up: number) =>
			turns.map((round): P => {
				// A corner points ahead no more than a side does: a little askew.
				const a = ((round + 45) * Math.PI) / 180;
				const far =
					(half * much) /
					Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)));
				const b = (round * Math.PI) / 180;
				const [x, z] = [Math.sin(b) * far, Math.cos(b) * far];
				return [middle[0] + x, middle[1] + up - 0.1 * z, middle[2] + z];
			});
		sheet(
			all,
			[
				square(0, 0.011),
				square(0.98, 0.011),
				square(1, 0.007),
				square(0.98, 0.003),
				square(0, 0.003),
			],
			(j) => mix(...zones.brim, j / 4),
			(j) => (j % 4 ? 1 : 0),
		);
		knob(add(middle, [0, 0.013, 0]), 0.016, 0.01, 1);
		const [x, y, z] = middle;
		const side = [
			[0, 0.014, 0],
			[half * 0.4, 0.013, half * 0.25],
			[half * 0.86, 0.01, half * 0.42],
			[half * 1.02, -0.012, half * 0.46],
			[half * 1.03, -0.05, half * 0.46],
			[half * 1.03, -0.085, half * 0.46],
		].map(([a, b, c]): P => [x + a!, y + b!, z + c!]);
		all.lock(side, {
			wide: 0.012,
			thick: 0.01,
			root: 0.5,
			full: 9,
			line: 0.8,
			strip: 1,
		});
	}
	if (hat.button) {
		const middle = ring(...hat.crown.at(-1)!)[0]!;
		knob(add(middle, [0, 0.002, 0]), 0.014, 0.011, 3);
	}
	if (hat.sign) {
		const at = ring(hat.ribbon! * 0.5, 1.03)[COLUMNS / 2]!;
		all.lock(
			[-0.5, 0, 0.5].map((k) => add(at, [0, k * 0.022, 0.002])),
			{ wide: 0.021, thick: 0.007, root: 0.8, full: 3, line: 1, strip: 1 },
		);
	}
}

/** A stiff peak from under the front of the band, a little bent round the brow. */
function peaked(
	all: Solids,
	skull: Skull,
	hat: Shape,
	{ long, half, fall }: NonNullable<Shape["peak"]>,
) {
	const across = 21;
	const reach = [0, 0.5, 1, 1, 0.5, 0];
	const { big } = skull;
	sheet(
		all,
		reach.map((share, j) =>
			Array.from({ length: across }, (_, i) => {
				const t = (i / (across - 1)) * 2 - 1;
				const round = t * half;
				const from = skull.at(
					dirOf(roundabout(hat.sits, round) - 2, round),
					0.012,
				);
				const out = long * Math.sqrt(1 - t ** 4) * share * big;
				const a = (round * Math.PI) / 180;
				const bend = 0.16 * t * t;
				return add(from, [
					Math.sin(a) * out * 0.55,
					-out * (fall + bend) + (j < 3 ? 0.003 : -0.002),
					Math.cos(a) * out,
				]);
			}),
		),
		(j) =>
			j < 3 ? mix(...zones.brim, j / 2) : mix(...zones.under, (5 - j) / 2),
		() => 1,
	);
}

const SIZE = 512;
const ink = "#15100e";
/** What a hat of a shape is made of: the crown, the ribbon, the brim and its underside, one below the other. */
export function hatStuff(colour: string, name: Shaped): Art {
	const { weave, peak }: Shape = shapes[name];
	return {
		key: `hat ${name} ${colour}`,
		width: SIZE,
		height: SIZE,
		draw(on) {
			const pale = lightness(colour) > 0.5;
			const line = blend(colour, ink, pale ? 0.42 : 0.6);
			const box = (from: number, to: number, fill: string) => {
				on.fillStyle = fill;
				on.fillRect(0, from * SIZE, SIZE, (to - from) * SIZE);
			};
			box(0, 1, colour);
			const ribbon =
				weave === "pleats"
					? colour
					: weave === "straw"
						? "#4a4048"
						: blend(colour, ink, pale ? 0.62 : 0.45);
			const dark =
				weave === "uniform" ? "#2b2a30" : blend(colour, ink, peak?.shade ?? 0);
			box(0.455, 0.565, ribbon);
			box(0.565, 0.785, peak ? dark : colour);
			box(0.785, 1, blend(peak ? dark : colour, ink, 0.3));
			// The first quarter is that of the bands: ribbon, metal, brim and the cloth.
			for (const [k, fill] of [ribbon, "#c3a062", dark, colour].entries()) {
				on.fillStyle = fill;
				on.fillRect((0.004 + k * 0.06) * SIZE, 0, 0.058 * SIZE, SIZE);
			}
			on.beginPath();
			on.rect(SIZE * 0.25, 0, SIZE * 0.75, SIZE);
			on.clip();
			on.strokeStyle = line;
			on.lineCap = "round";
			const stroke = (
				x: number,
				y: number,
				x2: number,
				y2: number,
				wide: number,
			) => {
				on.lineWidth = wide;
				on.beginPath();
				on.moveTo(x * SIZE, y * SIZE);
				on.lineTo(x2 * SIZE, y2 * SIZE);
				on.stroke();
			};
			const [low, high] = [0.25, 1];
			if (weave === "straw") {
				// Plaits laid round and round, each stitched aslant.
				on.strokeStyle = blend(colour, ink, 0.3);
				for (const [from, to, step] of [
					[0.01, 0.45, 0.032],
					[0.57, 0.785, 0.03],
				] as const)
					for (let y = from, j = 0; y < to; y += step, j++) {
						stroke(low, y, high, y, 2);
						for (let x = low + (j % 2) * 0.008; x < high; x += 0.017)
							stroke(x, y + 0.004, x + 0.006, y + step - 0.006, 0.9);
					}
			} else if (weave === "cap") {
				for (let k = 0; k < 6; k++) {
					const x = low + (0.75 * (k + 0.5)) / 6;
					stroke(x, 0, x, 0.45, 2.4);
				}
				for (const y of [0.62, 0.66, 0.7, 0.74]) stroke(low, y, high, y, 1.2);
			} else if (weave === "pleats") {
				for (let k = 0; k < 34; k++) {
					const x = low + (0.75 * k) / 34;
					stroke(x, 0.1 + (k % 3) * 0.05, x + 0.002, 0.45, k % 2 ? 1.5 : 3);
				}
				stroke(low, 0.462, high, 0.462, 3);
			} else if (weave === "shell") {
				on.strokeStyle = blend(colour, "#ffffff", 0.45);
				for (const x of [0.52, 0.575]) stroke(x, 0.16, x + 0.01, 0.36, 5);
			} else if (weave === "gold") {
				stroke(low, 0.28, high, 0.28, 3);
				stroke(low, 0.41, high, 0.41, 3);
				const stones = ["#7a353f", "#356c70", "#394367"];
				for (let k = 0; k < 10; k++) {
					on.fillStyle = stones[k % 3]!;
					on.beginPath();
					const x = (low + (0.75 * (k + 0.5)) / 10) * SIZE;
					on.ellipse(x, 0.345 * SIZE, 5.5, 9, 0, 0, 7);
					on.fill();
					on.lineWidth = 1.6;
					on.stroke();
				}
			} else {
				// Felt: a line along the edge of the brim, and of a cap's band.
				stroke(low, 0.745, high, 0.745, 1.4);
				if (weave === "uniform") stroke(low, 0.2, high, 0.2, 2);
			}
		},
	};
}
