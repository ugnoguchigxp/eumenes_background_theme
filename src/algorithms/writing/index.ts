/**
 * Writing by hand on something flat, as the ribbons that each stroke is drawn on: a place on a ribbon knows how far along
 * the stroke it is and how far from its middle, so chalk and ink can be drawn there as finely as they are looked at.
 */
import { seeded, within } from "../limits";
import type { Mesh } from "../mesh";
import { randomOf } from "../random";
import { mix } from "../vector";
import { laidOut, type Placed, type Rule, runs, starts } from "./layout";
import type { Letters } from "./letters";
import { ribbons, type Stroke } from "./ribbons";

export { runs, starts } from "./layout";
export { type Letters, packLetters, readLetters } from "./letters";
export type { Mesh } from "../mesh";

type Style = {
	/** The letters that it writes. */
	letters: "neat" | "quick";
	/** How far each letter is from upright, from as large as the others, from the line, and from its own shape. */
	turns: number;
	grows: number;
	strays: number;
	bends: number;
	/** How far its letters lean to the right, and how many radians its lines climb of themselves. */
	leans: number;
	climbs: number;
	/** It has no time for corners, and does not lift the chalk between strokes that lie so near each other, in ems. */
	hurries?: { joins: number };
};
const styles = {
	neat: {
		letters: "neat",
		turns: 0.022,
		grows: 0.035,
		strays: 0.02,
		bends: 0.012,
		leans: 0,
		climbs: 0,
	},
	quick: {
		letters: "quick",
		turns: 0.04,
		grows: 0.06,
		strays: 0.04,
		bends: 0.022,
		leans: 0.04,
		climbs: 0.008,
	},
	scrawl: {
		letters: "quick",
		turns: 0.09,
		grows: 0.12,
		strays: 0.07,
		bends: 0.05,
		leans: 0.26,
		climbs: 0.07,
		hurries: { joins: 0.42 },
	},
} as const satisfies Record<string, Style>;
export type Hand = keyof typeof styles;
export const hands = Object.keys(styles) as Hand[];
/** Which letters a hand writes: those have to be there first. */
export const lettersOf = (hand: Hand) => styles[hand].letters;

/** What stands for a sign that nobody here can write, as printers have it. */
const NONE = "〓";
const isSeen = (sign: string) => sign.trim() !== "";
/** The same sign as most have it, as those of half its width. */
const plainer = (sign: string) => sign.normalize("NFKC");
/** All signs that may come to be written for these words: of those one has to have the letters, if there are any. */
export const signsIn = (words: string): string[] => {
	const all = [...words.normalize("NFC")];
	// (Marks that follow a letter are one with it.)
	const other = [...all.map(plainer).join("").normalize("NFC")];
	return [...new Set([...all, ...other, NONE])].filter(isSeen);
};
/** The words in signs that there are letters for, and those that there are none for in any form. */
function spelt(words: string, letters: Letters) {
	const missing = new Set<string>();
	const near = [...words.normalize("NFC")]
		.map((it) => (!isSeen(it) || letters.has(it) ? it : plainer(it)))
		.join("")
		.normalize("NFC");
	const signs = [...near].flatMap((it) => {
		if (!isSeen(it) || letters.has(it)) return [it];
		// (What only changes the sign before it is not seen itself.)
		if (/[\p{M}\p{Cf}]/u.test(it)) return [];
		missing.add(it);
		return [NONE];
	});
	return { words: signs.join(""), missing: [...missing] };
}

export type Written = {
	words: string;
	/** What there is to write on, and how high a letter is, in metres. */
	wide: number;
	high: number;
	size: number;
	hand: Hand;
	runs: (typeof runs)[number];
	from: (typeof starts)[number];
	/** How many degrees the lines climb, beyond what the hand does of itself. */
	slant: number;
	/** How broad a stroke is of a letter that is a decimetre high. */
	broad: number;
};
/** What is shorter than so many ems is a dot: it stays one, however fast one writes. */
const DOT = 0.12;
/** A stroke is no broader than this, in ems: or nobody could read it. */
const BROADEST = 0.1;
const TENTH = 0.1;

type P = readonly [x: number, y: number];
type P3 = readonly [...P, much: number];
type Chance = () => number;

/** The strokes of one letter as this hand writes it this time. */
function written(
	{ letter, at, em, marked, turned }: Placed,
	style: Style,
	climbs: number,
	broad: number,
	chance: Chance,
): Stroke[] {
	const stray = (much: number) => (chance() * 2 - 1) * much;
	const { turns, grows, strays, bends, leans, hurries } = style;
	const turn = climbs + stray(turns) - (turned ? Math.PI / 2 : 0);
	const [c, s] = [Math.cos(turn), Math.sin(turn)];
	const grown = em * (1 + stray(grows));
	const [dx, dy] = [stray(strays * 0.5), stray(strays)];
	const [bx, by, wave] = [stray(bends), stray(bends), chance() * 6.3];
	const place = ([x, y]: P, [ox, oy]: P): P => {
		const u = x - letter.wide / 2 + ox + bx * Math.sin(y * 5 + wave);
		const v = 0.5 - y - oy - by * Math.sin(x * 5 + wave * 1.7);
		const a = u + v * leans + dx;
		const b = v + dy;
		return [at[0] + (a * c - b * s) * grown, at[1] + (a * s + b * c) * grown];
	};
	const own = letter.strokes.map((stroke) => {
		const off: P = [stray(bends * 0.7), stray(bends * 0.7)];
		const press = 1 + stray(0.12);
		return stroke.map(
			([x, y, much]) =>
				[...place([x, y], off), Math.min(1.3, much) * press] as const,
		);
	});
	const isDot = (places: readonly P3[]) => {
		const [[a, b], [c, d]] = [places[0]!, places.at(-1)!];
		return places.length < 4 && Math.hypot(c - a, d - b) < DOT * em;
	};
	const all: Stroke[] = [];
	for (const places of own) {
		const last = all.at(-1);
		const [[x, y]] = [places[0]!];
		const end = last?.places.at(-1);
		const near =
			hurries &&
			end &&
			Math.hypot(x - end[0], y - end[1]) < hurries.joins * em &&
			!isDot(places) &&
			!isDot(last!.places);
		// (Hardly lifted from the one to the next.)
		if (near && chance() < 0.7)
			last!.places.push(
				[mix(end[0], x, 0.5), mix(end[1], y, 0.5), 0.45],
				...places,
			);
		else
			all.push({
				places: [...places],
				broad,
				marked,
				em,
				...(hurries && { round: true as const }),
			});
	}
	return all;
}

/** A line drawn under letters without a ruler. */
function ruled(
	{ from, to, em, marked }: Rule,
	broad: number,
	chance: Chance,
): Stroke {
	const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
	const steps = Math.max(2, Math.ceil(long / (em * 1.2)));
	return {
		places: Array.from({ length: steps + 1 }, (_, i) => {
			const stray = () => (chance() * 2 - 1) * 0.03 * em;
			return [
				mix(from[0], to[0], i / steps) + stray(),
				mix(from[1], to[1], i / steps) + stray(),
				1,
			] as const;
		}),
		broad,
		marked,
		em,
	};
}

/**
 * Words as one shape that lies on what they are written on: its middle is the middle of that, and it looks along +z.
 * What each corner of it knows is told of in ./ribbons.ts. `size` is how high its letters came to be. For signs that
 * the letters do not have there is another one, that shows it, and `missing` has them.
 */
export function writing(asked: Written, letters: Letters, seed = 0) {
	seeded(seed);
	const { hand, slant, broad } = asked;
	if (!hands.includes(hand))
		throw new RangeError(`hand is one of ${hands.join(", ")}, not ${hand}`);
	within("wide", asked.wide, 0.05, 20);
	within("high", asked.high, 0.05, 20);
	within("size", asked.size, 0.005, 5);
	within("slant", slant, -30, 30);
	within("broad", broad, 0.0005, 0.1);
	const style: Style = styles[hand];
	const climbs = style.climbs + (slant * Math.PI) / 180;
	const chance = randomOf(seed, 41);
	const { words, missing } = spelt(asked.words, letters);
	const laid = laidOut({ ...asked, words, climbs }, letters);
	/** A larger letter is written with more of the chalk, but not as much more as it is larger. */
	const broadOf = (em: number) =>
		Math.min(BROADEST * em, broad * Math.sqrt(em / TENTH));
	const strokes = [
		...laid.letters.flatMap((it) =>
			written(it, style, climbs, broadOf(it.em), chance),
		),
		...laid.rules.map((it) => ruled(it, broadOf(it.em), chance)),
	];
	return {
		shape: strokes.length ? ribbons(strokes) : undefined,
		size: laid.size,
		missing,
	} satisfies { shape: Mesh | undefined; size: number; missing: string[] };
}
