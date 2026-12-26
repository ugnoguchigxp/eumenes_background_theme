/** A veil: thin cloth, folded as long as nobody has it on. Whoever has draws it over themselves, by its `sheet`. */
import type { Mesh } from "../../algorithms/mesh";
import { mended, understood } from "../../algorithms/values";
import type { PropDrawn } from "../../player/drawn";
import { celled } from "../cel";
import { asks, BACK, FOLDED, FORE, LOW, WIDE } from "./plan";

type Rgb = readonly [number, number, number];
const rgb = (r: number, g: number, b: number): Rgb => [
	r / 255,
	g / 255,
	b / 255,
];
/** The cloth, and its hem. */
const colours: Readonly<
	Record<(typeof asks.colour.of)[number], readonly [Rgb, Rgb]>
> = {
	white: [rgb(236, 238, 240), rgb(178, 172, 158)],
	cream: [rgb(228, 216, 192), rgb(176, 150, 108)],
	grey: [rgb(176, 178, 184), rgb(132, 134, 142)],
	red: [rgb(168, 92, 86), rgb(196, 170, 118)],
};
/** How much of what is behind it one does not see: before a face it is one layer of thin cloth, and behind it hides the hair. */
const COVERS = { fore: 0.62, back: 0.95 } as const;
/** How far its folds go to the colour of its hem, and how many there are to a metre. */
const PLEATS = { much: 0.6, often: 13 };
/** Metres that its hem is wide. */
const HEM = 0.014;
const COLUMNS = 44;
/** Metres of cloth from one row to the next. */
const ROW = 0.017;

/** One half of it: rows of corners from its hem to on top of the head, and where each is on the flat cloth. */
function cloth(half: keyof typeof COVERS): Mesh {
	const [fore, back] = [Math.round(FORE / ROW), Math.round(BACK / ROW)];
	const [wide, high, deep] = FOLDED;
	const rows =
		half === "fore"
			? Array.from({ length: fore + 1 }, (_, i) => (FORE * (fore - i)) / fore)
			: Array.from({ length: back + 1 }, (_, i) => (-BACK * i) / back);
	const [position, sheet, much]: number[][] = [[], [], []];
	/** There and back between its two edges, from the middle on, one layer over the other. */
	const laid = (along: number) => {
		const t = along / deep + 0.5;
		const layer = Math.floor(t);
		const over = t - layer;
		return { z: (layer % 2 ? 0.5 - over : over - 0.5) * deep, layer: t };
	};
	const layers = laid(Math.max(FORE, BACK)).layer;
	for (const s of rows)
		for (let i = 0; i <= COLUMNS; i++) {
			const u = (i / COLUMNS - 0.5) * WIDE;
			const { z, layer } = laid(Math.abs(s));
			// (The cloth behind lies between that before: then either is as high.)
			const up = (layer / layers) * (half === "back" ? 0.92 : 1);
			// It sags between two hands, and is not quite even.
			const x = u / WIDE;
			const sags = -0.018 * (1 - (2 * x) ** 2);
			const waves = 0.0025 * Math.sin(x * 21 + layer * 1.3);
			position!.push(
				x * wide,
				(up - 0.5) * high + sags + waves,
				half === "back" ? -z : z,
			);
			sheet!.push(u, s);
			const edge = Math.min(FORE - s, s + BACK, WIDE / 2 - Math.abs(u));
			const pleat = Math.sin(Math.PI * PLEATS.often * u) ** 4;
			much!.push(edge < HEM ? 1 : PLEATS.much * pleat);
		}
	const index: number[] = [];
	const across = COLUMNS + 1;
	for (let j = 0; j + 1 < rows.length; j++)
		for (let i = 0; i < COLUMNS; i++) {
			const a = j * across + i;
			index.push(a, a + 1, a + across, a + 1, a + across + 1, a + across);
		}
	const normal = new Float32Array(position!.length);
	for (let v = 1; v < normal.length; v += 3) normal[v] = 1;
	return {
		position: Float32Array.from(position!),
		normal,
		index: Uint32Array.from(index),
		extra: {
			much: { size: 1, data: Float32Array.from(much!) },
			sheet: { size: 2, data: Float32Array.from(sheet!) },
		},
	};
}

export function createVeil(
	asked: Readonly<Record<string, unknown>> = {},
): PropDrawn {
	const { long, colour } = understood(asks, mended(asks, asked));
	const [from, to] = colours[colour];
	const { object, dispose } = celled(
		(["back", "fore"] as const).map((half) => [
			cloth(half),
			{
				from,
				to,
				shade: [0.74, 0.72, 0.8],
				thin: true,
				covers: COVERS[half],
			},
		]),
	);
	const [wide, high, deep] = FOLDED;
	const round = deep / 2;
	const x = wide / 2 - round;
	return {
		object,
		grips: {
			left: { palm: [wide / 2 - 0.02, -high / 2 - 0.004, 0], into: [0, 1, 0] },
			right: { palm: [0.02 - wide / 2, -high / 2 - 0.004, 0], into: [0, 1, 0] },
			thick: round,
		},
		lies: high / 2 + 0.02,
		floats: 0,
		wears: { on: "face", alike: true, low: LOW[long] },
		bulks: () => [{ from: [-x, 0, 0], to: [x, 0, 0], round: high }],
		dispose,
	};
}
