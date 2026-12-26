/**
 * What signs say where somebody has said what: the station's name, how it is read, and the names of those before it and after
 * it along the line. Until then there are marks (./signs.ts). Where words go is known without any letters; those come later.
 */
import {
	type Built,
	built,
	corner,
	type Frame,
	type P,
	type Rgb,
} from "../house/pieces";
import { type Letters, printed, type types } from "../writing";
import type { StationAsked } from "./styles";

/** The values that are words. `before` is to the left of whoever looks over the rails at the platform, `after` to the right. */
export const texts = ["name", "reading", "before", "after"] as const;
export type Says = (typeof texts)[number];
/** One line of words: its middle, in the frame of the board that it is on. */
export type Worded = {
	in: Frame;
	at: P;
	words: string;
	type: keyof typeof types;
	high: number;
	most: number;
	down: boolean;
	ink: Rgb;
	/** The look of what it is painted with, as ./signs.ts has it. */
	seed: number;
};
/** What is said, and all lines of it on the signs so far. */
export type Said = Readonly<Record<Says, string>> & { lines: Worded[] };
export function saidIn(asked: StationAsked): Said | undefined {
	const own = texts.map((it) => asked[it].trim());
	if (!own.some(Boolean)) return undefined;
	const [name, reading, before, after] = own as [
		string,
		string,
		string,
		string,
	];
	return { name, reading, before, after, lines: [] };
}

/** The name alone, for what there is not more room on. */
export const nameOf = (said: Said): Said => ({
	...said,
	reading: "",
	before: "",
	after: "",
});

/** A line of a sign, of marks or of words. */
export type Line = {
	/** How far up its middle is, how high they are, and how many marks; `x`: to where its middle is moved. */
	y: number;
	high: number;
	many: number;
	x?: number;
	says?: Says;
	/** The words stand under each other. */
	down?: true;
	/** So long may the words be. */
	most?: number;
};
/** The same line, or where there is something else on the board than it was made for, one that makes use of the room. */
export function arranged(
	lines: readonly Line[],
	[w, h]: P,
	said: Said | undefined,
): readonly Line[] {
	if (!said) return lines;
	const find = (says: Says) => lines.find((it) => it.says === says);
	const [name, reading] = [find("name"), find("reading")];
	const sides = !!said.before || !!said.after;
	const [left, right] = [find("before"), find("after")];
	if (!name) return lines;
	if (left && right) {
		if (reading && !said.reading)
			return [
				{
					...name,
					y: name.y * 0.65 + reading.y * 0.35,
					high: name.high * 1.15,
				},
				left,
				right,
			];
		if (reading || !said.reading) return lines;
		// (There was none on the oldest of them.)
		return [
			{ ...name, y: 0.13 * h * 1.5, high: name.high * 0.82 },
			{ y: -0.15 * h, high: 0.13 * h, many: 4, says: "reading" },
			left,
			right,
		];
	}
	if (!sides && !said.reading) return [name];
	const low = { y: -0.31 * h, high: 0.19 * h, many: 4 };
	const third = sides && said.reading ? 0.3 * w : 0;
	return [
		{ ...name, y: 0.14 * h, high: Math.min(name.high, 0.48 * h) },
		...(said.reading
			? [{ ...low, says: "reading" as const, most: third || 0.92 * w }]
			: []),
		...(sides
			? ([
					{ ...low, says: "before", x: -(third ? 0.325 : 0.24) * w },
					{ ...low, says: "after", x: (third ? 0.325 : 0.24) * w },
				] as const)
			: []),
	];
}

const DARK: Rgb = [0.18, 0.18, 0.185];
/** What one writes with on such a ground: as ../../parts/grounds/built.ts has it for marks. */
function inkOn([r, g, b]: Rgb, lit: boolean): Rgb {
	const bright = 0.3 * r + 0.59 * g + 0.11 * b;
	if (bright > 0.42) return DARK;
	return lit && bright < 0.17 ? [0.74, 0.62, 0.4] : [0.72, 0.715, 0.69];
}
/** Has the words of a line said on a board, if there are any: whether there is no need of marks. */
export function worded(
	said: Said | undefined,
	line: Line,
	f: Frame,
	[w, h]: P,
	look: { ground: Rgb; type: Worded["type"]; lit: boolean; seed: number },
): boolean {
	const { says, x = 0, y, high, down = false } = line;
	if (!said || !says) return false;
	// (Whoever looks from the other side has the one before on their right.)
	const other = f.x[0] < -1e-6;
	const own =
		other && says === "before"
			? "after"
			: other && says === "after"
				? "before"
				: says;
	const words = said[own];
	if (!words) return says !== "name";
	const most =
		line.most ??
		(down
			? 2 * (h / 2 - Math.abs(y)) * 0.92
			: x
				? 2 * Math.min(w / 2 - Math.abs(x), Math.abs(x)) * 0.94
				: 0.92 * w);
	said.lines.push({
		in: f,
		at: [x, y],
		words,
		type: look.type,
		high,
		most,
		down,
		ink: inkOn(look.ground, look.lit),
		seed: look.seed,
	});
	return true;
}

/** How far the words are before their board. */
const BEFORE = 0.013;
/** All of them as one shape, drawn as all else that is built. */
export function wordsOn(lines: readonly Worded[], letters: Letters): Built {
	const out = built();
	for (const { in: f, at, ink, seed, ...setting } of lines) {
		const { places, index } = printed(setting, letters);
		const first = out.position.length / 3;
		const of = { stuff: "lettered", tint: ink, seed } as const;
		// (So far up the grain there are no marks.)
		for (const [x, y] of places)
			corner(out, f, [at[0] + x, at[1] + y, BEFORE], [0, 0, 1], of, [0, 50]);
		for (const i of index) out.index.push(first + i);
	}
	return out;
}
