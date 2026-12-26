/** Words set in a typeface, as the drawings that solid letters are cut from. All in parts of how high a capital letter is. */
import {
	drawn,
	type Drawn,
	type Flat,
	grown,
	merged,
} from "../../algorithms/solid";
import { type Glyph, readTypeface, type Typeface } from "./typeface";
import { typefaces } from "./typefaces";

export type FontName = keyof typeof typefaces;
export const fontNames = Object.keys(typefaces) as FontName[];
export const aligns = ["left", "middle", "right"] as const;

/** It has signs that others have not: what one lacks comes from here. */
const OTHER: FontName = "round";
/** What stands for a sign that nobody here has, as printers have it. */
const NONE: Glyph = {
	wide: 1000,
	path: "M80 120H920V400H80zM80 580H920V860H80z",
	apart: new Map(),
};
/** How far off a curve may be, in thousandths of an em: about a pixel, if a letter is as high as a screen. */
const FINE = 0.7;
/** How far each edge of a line goes out if it is as bold as it gets. */
const BOLD = 0.045;
/** From one row of words to the next. */
const ROW = 1.45;

const read = new Map<FontName, Typeface>();
function faceOf(name: FontName) {
	const own = read.get(name) ?? readTypeface(typefaces[name]);
	read.set(name, own);
	return own;
}

/** The words in signs that there is a letter for: as they are, in a plainer form, or as one that says that it is missing. */
function spelt(words: string, has: (sign: string) => boolean): string[] {
	const plain = (sign: string): string[] => {
		if (!sign.trim() || has(sign)) return [sign];
		const near = [...sign.normalize("NFKC")];
		if (near.length > 1 || near[0] !== sign) return near.flatMap(plain);
		const [bare] = sign.normalize("NFD");
		if (bare !== sign && has(bare!)) return [bare!];
		// (What only changes the sign before it is not seen itself.)
		return /[\p{M}\p{Cf}]/u.test(sign) ? [] : ["〓"];
	};
	return [...words.normalize("NFC")].flatMap(plain);
}

export type Words = {
	words: string;
	font: FontName;
	/** -1 to 1: slimmer or bolder than it is drawn. */
	weight: number;
	/** How many degrees it leans to the right, and how wide it is drawn out. */
	slant: number;
	stretch: number;
	/** What is added between two signs, and how far rows are apart, 1 being usual. */
	spacing: number;
	rows: number;
	align: (typeof aligns)[number];
	/** So many degrees of a circle the words go along, over it or, if it is less than 0, under it. */
	curve: number;
};

/** A row of words: a place on it, `t` from 0 to 1 along it and so far over the line that it stands on. */
type Row = (t: number, up: number) => Flat;

/** `drawings`: all that hangs together is one of them. */
export function typeset(asked: Words): { drawings: Drawn[]; rows: Row[] } {
	const { words, font, weight, slant, stretch, spacing, align, curve } = asked;
	const faces = [faceOf(font), faceOf(OTHER)];
	const has = (sign: string) => faces.some(({ glyphs }) => glyphs.has(sign));
	const bold = weight * BOLD;
	const lean = Math.tan((slant * Math.PI) / 180);
	const shapes = new Map<string, Drawn[]>();
	/** The letter of a sign: what it looks like, and how much room it takes. */
	const letterOf = (sign: string) => {
		const face = faces.find(({ glyphs }) => glyphs.has(sign));
		const { wide, path } = face?.glyphs.get(sign) ?? NONE;
		const cap = face?.cap ?? NONE.wide;
		const own =
			shapes.get(sign) ??
			drawn(path, FINE).map((drawing) =>
				grown(
					drawing.map((ring) => ring.map(([x, y]): Flat => [x / cap, y / cap])),
					bold,
				),
			);
		shapes.set(sign, own);
		return { own, wide: (wide / cap + 2 * bold) * stretch };
	};

	// (Rows without a letter at either end, and signs without any, are nothing to stand on.)
	const texts = words.replace(/^\s+|\s+$/g, "").split(/\r?\n/);
	const lines = texts.map((text) => {
		let [far, last] = [0, ""];
		const letters = spelt(text.trim(), has).flatMap((sign) => {
			const [{ cap, space, glyphs }] = faces as [Typeface, Typeface];
			if (!sign.trim()) {
				far += (space / cap) * stretch + spacing;
				last = "";
				return [];
			}
			far += ((glyphs.get(last)?.apart.get(sign) ?? 0) / cap) * stretch;
			last = sign;
			const { own, wide } = letterOf(sign);
			const middle = far + wide / 2;
			far += wide + spacing;
			return [{ own, wide, middle }];
		});
		return { letters, wide: Math.max(0.1, far - spacing) };
	});
	if (!lines.some(({ letters }) => letters.length)) {
		const { own, wide } = letterOf("〓");
		lines[0] = { letters: [{ own, wide, middle: wide / 2 }], wide };
	}

	const widest = Math.max(...lines.map(({ wide }) => wide));
	const upOf = (nth: number) => -nth * ROW * asked.rows;
	const way = Math.sign(curve);
	/** So high over their line letters have the room between them that they need: under a circle that is near their tops. */
	const waist = way < 0 ? 0.8 : 0.1;
	/** From the line of the first row to the middle of the circle: so far at the least that no row goes all round it. */
	const round = Math.max(
		widest / ((Math.max(1, Math.abs(curve)) * Math.PI) / 180) - way * waist,
		...lines.map(({ wide }, nth) => Math.max(1.6, wide / 5) - way * upOf(nth)),
	);
	const isStraight = Math.abs(curve) < 1;
	/** Where a place of something goes that stands so far along its row, and turns with it. */
	const placed = (nth: number, at: number, [x, y]: Flat): Flat => {
		const up = upOf(nth);
		const room = widest - lines[nth]!.wide;
		const far =
			at - widest / 2 + room * { left: 0, middle: 0.5, right: 1 }[align];
		if (isStraight) return [far + x, up + y];
		const turn = (way * far) / (round + way * (up + waist));
		const [c, s] = [Math.cos(turn), Math.sin(turn)];
		const out = way * round + up + y;
		return [x * c + out * s, out * c - x * s - way * round];
	};
	const drawings = lines.flatMap(({ letters }, nth) =>
		letters.flatMap(({ own, wide, middle }) =>
			own.map((drawing) =>
				drawing.map((ring) =>
					ring.map(([x, y]) =>
						placed(nth, middle, [
							(x + bold) * stretch - wide / 2 + y * lean,
							y,
						]),
					),
				),
			),
		),
	);
	return {
		drawings: merged(drawings),
		rows: lines.flatMap(({ letters, wide }, nth) =>
			letters.length
				? [(t: number, up: number) => placed(nth, t * wide, [up * lean, up])]
				: [],
		),
	};
}
