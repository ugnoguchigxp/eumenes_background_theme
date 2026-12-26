/** Where each letter of a text comes to stand on a board: in lines or in columns, as large as is asked if there is room for it. */
import { FOOT, type Letter, type Letters } from "./letters";

export const runs = ["rows", "columns"] as const;
export const starts = ["corner", "middle"] as const;
export type Text = {
	/** `\n` begins a new line. What stands in `[[ ]]` is of the other colour, in `{{ }}` larger, and in `__ __` has a line under it. */
	words: string;
	/** What there is to write on, in metres. */
	wide: number;
	high: number;
	/** How high a letter is, in metres: less, where all of it would not fit. */
	size: number;
	/** In lines from left to right, or in columns from right to left. */
	runs: (typeof runs)[number];
	/** From the upper corner on, or in the middle. */
	from: (typeof starts)[number];
	/** How many radians the lines climb. */
	climbs: number;
};

/** One letter: its middle, from the middle of the board, +x to the right and +y up; and how large an em of it is. */
export type Placed = {
	letter: Letter;
	at: readonly [x: number, y: number];
	em: number;
	/** It is of the other colour. */
	marked: boolean;
	/** It is turned a quarter to the right, as a dash is in a column. */
	turned: boolean;
};
/** A line under letters, or beside them in a column, from its beginning to its end. */
export type Rule = {
	from: readonly [x: number, y: number];
	to: readonly [x: number, y: number];
	em: number;
	marked: boolean;
};

/** How much smaller all of it may be so that no line has to go on in the next. */
const WHOLE = 0.6;
/** How much larger letters are that are to be large. */
const LARGE = 1.7;
/** From one line to the next, and from one letter to the next in a column, in ems; what is left free round all of it. */
const [LINE, STEP, RIM] = [1.4, 1.06, 0.55];
/** Between letters of a line, beyond the room that they keep. */
const APART = 0.03;
/** What does not begin a line: it hangs on to the one before. */
const HANGS =
	"、。，．・：；？！）」』】〉》〕］｝ー～〜…‥ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ々ゝゞ!?,.:;)]}%";
/** What does not end one: it goes on to the next. */
const LEADS = "（「『【〈《〔［｛([{";
/** What lies on its side in a column; and what stands in the upper right of its place there, by so many ems. */
const LIES =
	"ー～〜…‥―—–-−＝=→←（）「」『』【】〈〉《》〔〕［］｛｝()[]{}<>|：；:;~";
const SMALL = "ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ";
const asideOf = (sign: string): readonly [number, number] =>
	"、。，．".includes(sign)
		? [0.56, 0.56]
		: SMALL.includes(sign)
			? [0.1, 0.1]
			: [0, 0];

type Sign = {
	sign: string;
	letter: Letter | undefined;
	marked: boolean;
	large: boolean;
	ruled: boolean;
};
/** What is to be written, sign by sign, line by line. */
function read(words: string, letters: Letters): Sign[][] {
	const now = { marked: false, large: false, ruled: false };
	const lines: Sign[][] = [[]];
	for (const piece of words.match(/\[\[|\]\]|\{\{|\}\}|__|[^]/gu) ?? []) {
		if (piece === "[[" || piece === "]]") now.marked = piece === "[[";
		else if (piece === "{{" || piece === "}}") now.large = piece === "{{";
		else if (piece === "__") now.ruled = !now.ruled;
		else if (piece === "\n") lines.push([]);
		else {
			const sign = piece === "\t" ? "　" : piece;
			lines.at(-1)!.push({ sign, letter: letters.get(sign), ...now });
		}
	}
	return lines;
}

const isSpace = ({ sign }: Sign) => !sign.trim();
/** Whether a line may end between these two: never within a word in Latin letters or a number. */
function parts(a: Sign, b: Sign) {
	if (HANGS.includes(b.sign) || LEADS.includes(a.sign)) return false;
	const inWord = (it: Sign) =>
		!isSpace(it) && it.sign.charCodeAt(0) < 0x250 && !"-/".includes(it.sign);
	return !(inWord(a) && inWord(b));
}

type Line = { signs: Sign[]; long: number; em: number };
/** All of it in lines no longer than `most`, letters `size` high; nothing, if a word is longer. `whole` words are cut then. */
function broken(
	all: readonly Sign[][],
	size: number,
	most: number,
	down: boolean,
	cut: boolean,
): Line[] | undefined {
	const emOf = ({ large }: Sign) => size * (large ? LARGE : 1);
	const longOf = (it: Sign) =>
		emOf(it) *
		(down
			? isSpace(it)
				? 0.6
				: STEP
			: (it.letter?.wide ?? (it.sign === "　" ? 1 : 0.4)) + APART);
	const lines: Line[] = [];
	for (const signs of all) {
		let now: Sign[] = [];
		let long = 0;
		const end = () => {
			while (now.length && isSpace(now.at(-1)!)) long -= longOf(now.pop()!);
			lines.push({ signs: now, long, em: Math.max(size, ...now.map(emOf)) });
			[now, long] = [[], 0];
		};
		for (const it of signs) {
			// (Room at the end of a line is not written.)
			if (long + longOf(it) > most && !isSpace(it)) {
				if (!now.length) return undefined;
				let from = now.length;
				while (from > 0 && !parts(now[from - 1]!, now[from] ?? it)) from--;
				if (!from && !cut) return undefined;
				const over = from ? now.splice(from) : [];
				long -= over.reduce((sum, one) => sum + longOf(one), 0);
				end();
				now = over;
				long = over.reduce((sum, one) => sum + longOf(one), 0);
				if (long + longOf(it) > most) return undefined;
			}
			now.push(it);
			long += longOf(it);
		}
		end();
	}
	return lines;
}

/** How much the lines take up from the first to the last, without the room after that. */
const deepOf = (lines: readonly Line[]) =>
	lines.reduce((sum, { em }) => sum + em * LINE, 0) -
	(lines.at(-1)?.em ?? 0) * (LINE - 1);

/** Everything that is to be written, where it goes, one after the other. */
export function laidOut(
	{ words, wide, high, size: asked, runs: way, from, climbs }: Text,
	letters: Letters,
): { letters: Placed[]; rules: Rule[]; size: number } {
	const down = way === "columns";
	const all = read(words, letters);
	const [along, over] = down ? [high, wide] : [wide, high];
	const rise = Math.tan(climbs);
	/** What the longest of them needs beside itself, for it climbs. */
	const more = (lines: readonly Line[]) =>
		Math.max(0, ...lines.map(({ long }) => long)) * Math.abs(rise);
	let size = Math.min(asked, along / 1.3, over / 1.3);
	let lines: Line[] | undefined;
	const fits = (it: readonly Line[], size: number) =>
		deepOf(it) + more(it) + 2 * RIM * size <= over;
	// Rather than break a line that is broken nowhere by whoever asks, one writes a little smaller.
	for (let less = 1; less > WHOLE && !lines; less *= 0.97) {
		const own = broken(all, size * less, Infinity, down, false)!;
		const long = Math.max(...own.map(({ long }) => long));
		if (long + 2 * RIM * size * less > along || !fits(own, size * less))
			continue;
		[lines, size] = [own, size * less];
	}
	for (let least = 1; !lines; size *= 0.95) {
		const room = 2 * RIM * size;
		// (A little under what is asked, words are rather cut than all of it made smaller still.)
		const own = broken(all, size, along - room, down, least < 0.8);
		least *= 0.95;
		if (!own || !fits(own, size)) continue;
		lines = own;
		break;
	}
	/** How far down from the upper edge, or in from the right one, the first line begins. */
	let across =
		(from === "middle"
			? (over - deepOf(lines!) - more(lines!)) / 2
			: RIM * size) + (rise > 0 ? more(lines!) : 0);
	const placed: Placed[] = [];
	const rules: Rule[] = [];
	for (const { signs, long, em: most } of lines!) {
		const begins = from === "middle" ? (along - long) / 2 : RIM * size;
		const at = (on: number, level: number): readonly [number, number] => {
			const off = level - (on - begins) * rise;
			return down
				? [wide / 2 - off, high / 2 - on]
				: [on - wide / 2, high / 2 - off];
		};
		let on = begins;
		let ruled: { from: number; marked: boolean; em: number } | undefined;
		const rule = () => {
			if (!ruled || on <= ruled.from) return;
			// (Under the letters; in a column, to the right of them.)
			const off = across + (down ? -0.1 * ruled.em : most * (FOOT + 0.24));
			rules.push({
				from: at(ruled.from, off),
				to: at(on, off),
				em: ruled.em,
				marked: ruled.marked,
			});
			ruled = undefined;
		};
		for (const it of signs) {
			const em = size * (it.large ? LARGE : 1);
			const { letter } = it;
			const step = down
				? isSpace(it)
					? 0.6
					: STEP
				: (letter?.wide ?? (it.sign === "　" ? 1 : 0.4)) + APART;
			if (it.ruled && ruled?.marked !== it.marked) rule();
			if (!it.ruled) rule();
			else ruled ??= { from: on, marked: it.marked, em };
			if (letter && !isSpace(it)) {
				const [right, up] = down ? asideOf(it.sign) : [0, 0];
				const [x, y] = at(
					on + (step * em) / 2,
					// (All stand on one line, or have their middles over each other.)
					across + (down ? most / 2 : most * FOOT - em * (FOOT - 0.5)),
				);
				placed.push({
					letter,
					at: [x + right * em, y + up * em],
					em,
					marked: it.marked,
					turned: down && LIES.includes(it.sign),
				});
			}
			on += step * em;
		}
		rule();
		across += most * LINE;
	}
	return { letters: placed, rules, size };
}
