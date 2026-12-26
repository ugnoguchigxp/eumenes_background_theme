/**
 * Words as a sign painter or a printer sets them: in one line or one column, every stroke as broad as the others, as flat
 * shapes without anything that has to be drawn on them. The letters are those that hands write (./letters.ts).
 */
import { laidOut, type Placed } from "./layout";
import type { Letters } from "./letters";
import { type Dot, eased } from "./ribbons";
import { spelt } from "./spelling";

type P = readonly [x: number, y: number];
type Type = {
	/** How broad a stroke is, in ems. */
	broad: number;
	/** How much more is seen of it where a brush was pressed: 0, for all of it as broad. */
	pressed: number;
	/** Its ends are round, or cut off. */
	round: boolean;
};
export const types = {
	brush: { broad: 0.115, pressed: 1.8, round: true },
	round: { broad: 0.1, pressed: 0, round: true },
	heavy: { broad: 0.122, pressed: 0, round: false },
	fine: { broad: 0.08, pressed: 0, round: false },
} as const satisfies Record<string, Type>;

/** What is shorter than so many ems is a dot in Latin letters, and those are narrower than this. */
const [DOT, LATIN] = [0.14, 0.95];
/** Beyond so many strokes they are thinner, or a letter would be a blot. */
const FULL = 9;
/** Long words are set narrower, down to this, before all of them are made smaller; and a few signs further apart, by so many ems. */
const [NARROW, WIDER] = [0.7, 0.45];
/** How far a line may be from what it was, in ems: nobody sees that. */
const OFF = 0.006;
/** Round ends and corners go in steps of so many radians. */
const ROUND = 0.7;
/** From here on signs are as wide as they are high, and stand under each other in a column. */
const isFull = (sign: string) => sign.codePointAt(0)! >= 0x2e80;

/** The same line with as few places as it can do with. */
function fewer(line: readonly Dot[], off: number): Dot[] {
	const [a, b] = [line[0]!, line.at(-1)!];
	if (line.length < 3) return [...line];
	const [x, y] = [b[0] - a[0], b[1] - a[1]];
	const long = Math.hypot(x, y);
	let [most, at] = [0, 0];
	for (let i = 1; i + 1 < line.length; i++) {
		const [u, v] = [line[i]![0] - a[0], line[i]![1] - a[1]];
		const far = long ? Math.abs(x * v - y * u) / long : Math.hypot(u, v);
		if (far > most) [most, at] = [far, i];
	}
	return most <= off
		? [a, b]
		: [
				...fewer(line.slice(0, at + 1), off).slice(0, -1),
				...fewer(line.slice(at), off),
			];
}

/** Corners, and triangles that go round to the left. */
export type Printed = { places: P[]; index: number[] };
/** One stroke, as broad at each of its places as it says there. */
function inked(
	{ places, index }: Printed,
	line: readonly Dot[],
	round: boolean,
) {
	const add = (x: number, y: number) => places.push([x, y]) - 1;
	/** Part of a disc about a place, from one direction to the left as far as another. */
	const fan = ([x, y, r]: Dot, from: number, by: number) => {
		const steps = Math.max(1, Math.ceil(by / ROUND));
		const middle = add(x, y);
		let last = add(x + Math.cos(from) * r, y + Math.sin(from) * r);
		for (let k = 1; k <= steps; k++) {
			const to = from + (by * k) / steps;
			const now = add(x + Math.cos(to) * r, y + Math.sin(to) * r);
			index.push(middle, last, now);
			last = now;
		}
	};
	const ways = line
		.slice(1)
		.map((b, i) => Math.atan2(b[1] - line[i]![1], b[0] - line[i]![0]));
	for (const [i, way] of ways.entries()) {
		const [a, b] = [line[i]!, line[i + 1]!];
		const [c, s] = [Math.cos(way), Math.sin(way)];
		// (Cut off a little beyond where a pen would be set down.)
		const [before, after] = [!i, i === ways.length - 1].map((end) =>
			end && !round ? 0.35 : 0,
		) as [number, number];
		const at = ([x, y, r]: Dot, side: number, on: number) =>
			add(x - s * r * side + c * r * on, y + c * r * side + s * r * on);
		const four = [
			at(a, -1, -before),
			at(b, -1, after),
			at(b, 1, after),
			at(a, 1, -before),
		] as const;
		index.push(four[0], four[1], four[2], four[0], four[2], four[3]);
		if (round && !i) fan(a, way + Math.PI / 2, Math.PI);
		const next = ways[i + 1];
		if (next === undefined) {
			if (round) fan(b, way - Math.PI / 2, Math.PI);
			continue;
		}
		const turn = Math.atan2(Math.sin(next - way), Math.cos(next - way));
		if (Math.abs(turn) > 0.12)
			fan(b, turn > 0 ? way - Math.PI / 2 : next + Math.PI / 2, Math.abs(turn));
	}
}

export type Setting = {
	words: string;
	type: keyof typeof types;
	/** How high a letter is, and how long all of it may be, in metres. */
	high: number;
	most: number;
	/** One under the other, from above. Words without any sign that is as wide as high lie on their side there. */
	down?: boolean;
};
/** The words about their middle, x to the right and y up. Nothing, for none. For signs that there are no letters for stands another one. */
export function printed(
	{ words: asked, type, high, most, down = false }: Setting,
	letters: Letters,
): Printed {
	const out: Printed = { places: [], index: [] };
	const words = spelt(asked.replace(/\s+/g, " ").trim(), letters)
		// (What marks words on a board is a sign like any other here.)
		.words.replace(/([[\]{}_])(?=\1)/g, "$1\u200b");
	if (!words) return out;
	const signs = [...words];
	const lies = down && !signs.some(isFull);
	const column = down && !lies;
	const { letters: placed } = laidOut(
		{
			words,
			// (There is room for all of it in one line, whatever that comes to.)
			wide: high * (column ? 4 : 400),
			high: high * (column ? 400 : 4),
			size: high,
			runs: column ? "columns" : "rows",
			from: "middle",
			climbs: 0,
		},
		letters,
	);
	if (!placed.length) return out;
	const k = column ? 1 : 0;
	const half = ({ letter }: Placed) => (column ? 0.5 : letter.wide / 2) * high;
	const ends = placed.flatMap((it) => [
		it.at[k] - half(it),
		it.at[k] + half(it),
	]);
	const [from, to] = [Math.min(...ends), Math.max(...ends)];
	/** Two or three signs alone are set apart, as far as there is room. */
	const gaps = placed.length - 1;
	const apart =
		signs.every(isFull) && gaps > 0 && gaps < 3
			? Math.min(WIDER * high, Math.max(0, most * 0.8 - (to - from)) / gaps)
			: 0;
	const long = to - from + apart * gaps;
	const narrow = Math.max(NARROW, Math.min(1, most / long));
	const all = Math.min(1, most / (long * narrow));
	const { broad, pressed, round } = types[type];
	for (const [i, { letter, at, em, turned }] of placed.entries()) {
		const spread = (i - gaps / 2) * apart * (column ? -1 : 1);
		const middle = [at[0], at[1]] as [number, number];
		middle[k] += spread - (from + to) / 2;
		const r =
			(em *
				all *
				broad *
				Math.min(1, Math.sqrt(FULL / letter.strokes.length))) /
			2;
		for (const stroke of letter.strokes) {
			const line = stroke.map(([x, y, much]): Dot => {
				const [u, v] = [(x - letter.wide / 2) * em, (0.5 - y) * em];
				const [a, b] = turned ? [v, -u] : [u, v];
				const own: P = [
					(middle[0] + a) * (column ? 1 : narrow) * all,
					(middle[1] + b) * (column ? narrow : 1) * all,
				];
				const thick =
					r * Math.min(1.5, Math.max(0.35, 1 + (much - 1) * pressed));
				return lies ? [own[1], -own[0], thick] : [...own, thick];
			});
			const path = fewer(
				eased({ places: line, broad: r * 2, em: em * all, marked: false }),
				em * all * OFF,
			);
			const [[x, y, thick], [u, v]] = [path[0]!, path.at(-1)!];
			// (The line of an o ends where it began, and is no dot.)
			const far = Math.max(
				...path.map((it) => Math.hypot(it[0] - x, it[1] - y)),
			);
			if (path.length < 2 || (letter.wide < LATIN && far < DOT * em * all)) {
				const middle = [(x + u) / 2, (y + v) / 2] as const;
				inked(
					out,
					[
						[middle[0] - thick * 0.05, middle[1], thick * 1.08],
						[middle[0] + thick * 0.05, middle[1], thick * 1.08],
					],
					true,
				);
			} else inked(out, path, round);
		}
	}
	return out;
}
