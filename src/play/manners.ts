/**
 * What those do of themselves who stand, who sit and who speak, where a scene leaves it to be made up (`seen: "by-rule"`):
 * how they bear their arms and on which foot they stand, how they hold themselves on a seat, and what their hands say
 * with their words. All of it is over or
 * let go of as soon as they have something to do, and nothing waits for it: it takes no time.
 *
 * It is made up beat by beat, as pictures are (./by-rule.ts), and of nothing that comes later.
 */
import { randomOf } from "../algorithms/random";
import { gently, mix } from "../algorithms/vector";
import type { Body, StagePlan } from "./registered";
import type { Mood } from "./script";
import type { Standing } from "./standing";
import type { Move, PersonTrack, Span, Timetable } from "./timetable";

/** How arms are borne that have nothing to do. */
export const bearings = [
	"hanging",
	"clasped",
	"hips",
	"folded",
	"behind",
] as const;
export type Bearing = (typeof bearings)[number];
/** How those hold themselves who sit. */
export const sittings = [
	"upright",
	"forward",
	"back",
	"folded",
	"crossed",
] as const;
export type Sitting = (typeof sittings)[number];
/** What hands, head and breast say with words. */
export const tellings = [
	"one",
	"both",
	"open",
	"head",
	"ask",
	"deny",
	"offer",
	"thank",
	"think",
	"strong",
] as const;
export type Telling = (typeof tellings)[number];

/** `to` is when they have come to stand so; they do until the next. */
export type Bears = Span & {
	arms: Bearing;
	/** On which foot their weight is: 1 the left, -1 the right, 0 both. */
	weight: number;
};
/** The same of whoever sits. */
export type Rests = Span & { how: Sitting };
export type Tells = Span & { how: Telling; much: number };
/** What somebody does of themselves in one scene. */
export type Manners = { bears: Bears[]; tells: Tells[]; rests?: Rests[] };
/** The same at a time: how far their arms are in each way, the rest hangs; and what they tell with, if they do. */
export type MannersNow = {
	arms: readonly { how: Bearing; much: number }[];
	weight: number;
	/** How far they are in each way to sit; the rest is upright. */
	rests?: readonly { how: Sitting; much: number }[];
	/** Seconds since it began, and seconds that it takes. */
	tells?: { how: Telling; much: number; since: number; long: number };
};

/** Seconds in which weight goes from one foot to the other, in which arms are let go of, and that anybody stands so. */
const SHIFTS = 1.9;
const LETS = 0.7;
const STANDS = [4, 10] as const;
/** Seconds after which the first of a scene does, at the latest; and how often their arms change with their weight. */
const FIRST = 3;
const ARMS = 0.6;
/** Seconds between two who change how they stand, and those before and after something is done in which they do not. */
const APART = 0.8;
const BEFORE = 1;
const AFTER = [0.3, 1.1] as const;
/** The same of those who sit, and where their draws begin: far from any of those who stand. */
const SITS = [6, 14] as const;
const SEATS = 1e6;
/** What everybody else keeps still for. */
const SEEN: readonly Move["act"][] = [
	"open",
	"reach",
	"give",
	"take",
	"startle",
	"cast",
];

/** How often somebody of that mood stands in each way. */
type Often = Readonly<Partial<Record<Bearing, number>>>;
const usual: Often = {
	hanging: 3,
	clasped: 2.5,
	behind: 1.5,
	hips: 1,
	folded: 1,
};
const cross: Often = { folded: 3, hips: 3, hanging: 1 };
const often: Readonly<Record<Mood, Often>> = {
	calm: usual,
	glad: { hanging: 2, clasped: 2, hips: 2, behind: 1 },
	laughing: { hips: 2, hanging: 2, clasped: 1 },
	surprised: { hanging: 2, clasped: 2 },
	angry: cross,
	blazing: cross,
	troubled: { clasped: 4, folded: 1, hanging: 1 },
	sad: { clasped: 4, hanging: 3 },
	relieved: { hanging: 3, clasped: 2, hips: 1 },
	smirk: { folded: 3, hips: 3, hanging: 2 },
	smitten: { clasped: 4, hanging: 2 },
};
/** How often somebody of that mood sits in each way. */
type Seated = Readonly<Partial<Record<Sitting, number>>>;
const eased: Seated = {
	upright: 3,
	forward: 2,
	back: 2,
	crossed: 2,
	folded: 1,
};
const tense: Seated = { folded: 3, forward: 2, upright: 1 };
const low: Seated = { forward: 4, upright: 1 };
const seated: Readonly<Record<Mood, Seated>> = {
	calm: eased,
	glad: { upright: 2, forward: 2, back: 2, crossed: 1 },
	laughing: { back: 2, forward: 2, upright: 1 },
	surprised: { forward: 2, upright: 2 },
	angry: tense,
	blazing: tense,
	troubled: low,
	sad: low,
	relieved: { back: 4, upright: 1 },
	smirk: { crossed: 3, back: 2, folded: 2 },
	smitten: { forward: 4, upright: 2 },
};
const strength: Readonly<Record<Mood, number>> = {
	calm: 0.9,
	glad: 1,
	laughing: 1,
	surprised: 1,
	angry: 1.12,
	blazing: 1.12,
	troubled: 0.75,
	sad: 0.65,
	relieved: 0.85,
	smirk: 0.8,
	smitten: 0.78,
};

/** What words are told with, the first that fits. */
const words: readonly (readonly [RegExp, Telling])[] = [
	[
		/ありがと|すみません|すまない|ごめん|お願い|申し訳|失礼|かたじけ|恐れ入り|thank|sorry|please/i,
		"thank",
	],
	[
		/いいえ|いやいや|^いや[、。…！]|違う|違い|ちがう|ちがい|だめ|駄目|できません|できない|ありません|いりません|まさか|^no\b/i,
		"deny",
	],
	[/ほら|見て|見ろ|ごらん|ご覧|あれ[は、。！]|あそこ|look at/i, "offer"],
	[/うーん|ううむ|ふむ|さて|ええと|なるほど|もしかして|そうか/, "think"],
	[/[？?]$|か。$|かね。$/, "ask"],
	[/[！!]$/, "strong"],
];
/** With what is said that nothing of that fits. */
const others: readonly Telling[] = ["one", "both", "open", "head"];
/** Seconds that hands speak for at the least and at the most, and how long a sentence is that they speak with twice. */
const TELLS = [0.9, 3.4] as const;
const THINKS = 2.4;
const LONG = 4.2;

const letters = (it: string) => [...it].map((one) => one.codePointAt(0)!);
const between = ([a, b]: readonly [number, number], part: number) =>
	mix(a, b, part);
/** How somebody feels at a time. */
export const moodAt = ({ moods }: PersonTrack, t: number): Mood =>
	moods.findLast(({ from }) => from <= t)?.mood ?? "calm";

/** What is said, sentence by sentence, and a long one at its commas: with the part of the whole that each begins and ends at. */
export function sentences(text: string, long: number) {
	const all = [...text];
	const cuts: number[] = [];
	const comma: number[] = [];
	for (const [i, it] of all.entries()) {
		if (
			/[。．.!?！？…]/.test(it) &&
			!/[。．.!?！？…」』]/.test(all[i + 1] ?? "")
		)
			cuts.push(i + 1);
		else if (/[、,]/.test(it)) comma.push(i + 1);
	}
	if (cuts.at(-1) !== all.length) cuts.push(all.length);
	const out: { text: string; from: number; to: number }[] = [];
	const put = (from: number, to: number) => {
		const own = all.slice(from, to).join("").trim();
		if (/[\p{L}\p{N}]/u.test(own))
			out.push({ text: own, from: from / all.length, to: to / all.length });
	};
	let from = 0;
	for (const to of cuts) {
		const middle = (from + to) / 2;
		const half = comma
			.filter((it) => it > from && it < to)
			.toSorted((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0];
		if (half !== undefined && ((to - from) / all.length) * long > LONG) {
			put(from, half);
			put(half, to);
		} else put(from, to);
		from = to;
	}
	return out;
}

const upright = (from: number): Rests => ({
	from,
	to: from + LETS,
	how: "upright",
});
const hangs = ({ arms, weight }: Bears) => arms === "hanging" && !weight;
const letGo = (from: number): Bears => ({
	from,
	to: from + LETS,
	arms: "hanging",
	weight: 0,
});
/** How somebody stands on who has stood in the scene before, which goes on in this one; `on`: whether that is made up too. */
export function onward(
	{ manners }: PersonTrack,
	from: number,
	on: boolean,
): Manners | undefined {
	const last = manners?.bears.at(-1);
	const sat = manners?.rests?.at(-1);
	if (!last && !sat) return undefined;
	const bears = manners!.bears.slice(-KEPT);
	const rests = manners!.rests?.slice(-KEPT) ?? [];
	return {
		bears: on || !last || hangs(last) ? bears : [...bears, letGo(from)],
		tells: [],
		...(sat && {
			rests: on || sat.how === "upright" ? rests : [...rests, upright(from)],
		}),
	};
}

type Beat = { before: Standing; now: Standing } & Span;
/** Makes up one scene: to be told of each of its beats as soon as all of that is in the table. */
export function mannering(
	table: Timetable,
	{ marks }: Pick<StagePlan, "marks">,
	{
		seed,
		bodies,
	}: { seed: number; bodies: Readonly<Record<string, Pick<Body, "bears">>> },
): (beat: Beat) => void {
	const { people, words } = table;
	for (const track of people.values())
		track.manners ??= { bears: [], tells: [] };
	/** When each is to stand in another way, at the earliest, and how often each has. */
	const next = new Map<string, number>();
	const times = new Map<string, number>();
	/** When anybody last did, and what each has told with last. */
	let last = -Infinity;
	const told = new Map<string, Telling>();

	const drawn = (who: string, what: number) =>
		randomOf(seed, ...letters(who), what);

	/** Has those stand who are there and up. */
	function standing({ before, now, from, to }: Beat) {
		const here = [...people].filter(
			([who, { until = Infinity }]) =>
				now.at.has(who) && !now.down.has(who) && until > to,
		);
		const own = (track: PersonTrack) =>
			track.moves.filter((it) => it.to > from && it.from < to);
		/** What somebody else does that all look at. */
		const watched = here.flatMap(([, track]) =>
			own(track).filter(({ act }) => SEEN.includes(act)),
		);
		// Whoever has something to do lets go of how they stood.
		for (const [who, track] of here)
			for (const move of own(track)) {
				const { bears } = track.manners!;
				const was = bears.at(-1);
				next.set(who, Math.max(next.get(who) ?? 0, move.to));
				if (was && !hangs(was))
					bears.push(letGo(Math.max(move.from, was.from)));
			}
		const waiting = new Map(
			here.map(([who, track]) => [
				who,
				{
					track,
					moves: own(track),
					t: Math.max(
						from,
						next.get(who) ?? table.from + 0.3 + drawn(who, 0)() * FIRST,
					),
				},
			]),
		);
		const full = (who: string) => before.holds.has(who) || now.holds.has(who);
		for (;;) {
			const [who, one] =
				[...waiting].toSorted(([, a], [, b]) => a.t - b.t)[0] ?? [];
			if (who === undefined || !one || one.t >= to) break;
			const { track, moves, t } = one;
			const count = times.get(who) ?? 0;
			const random = drawn(who, 1 + count);
			/** Until when they stand as they do, for what they do themselves, for what all look at, and for whoever has just moved. */
			const stays = Math.max(
				last + APART,
				...moves.flatMap((it) =>
					t > it.from - BEFORE ? it.to + between(AFTER, random()) : [],
				),
				...watched.flatMap((it) =>
					t > it.from - 0.3 ? it.to + between(AFTER, random()) : [],
				),
			);
			if (t < stays) {
				one.t = stays;
				continue;
			}
			const was = track.manners!.bears.at(-1);
			const suits = full(who)
				? (["hanging"] as const)
				: (bodies[who]?.bears ?? bearings);
			const arms =
				!was || random() < ARMS || !suits.includes(was.arms)
					? (pickedOf<Bearing>(
							often[moodAt(track, t)],
							suits,
							was?.arms,
							random(),
							goesTo,
						) ?? "hanging")
					: was.arms;
			const side = random() < 0.5 ? 1 : -1;
			// (From one foot to the other, or to both.)
			const weight = was?.weight
				? random() < 0.75
					? -was.weight
					: 0
				: side * mix(0.75, 1, random());
			track.manners!.bears.push({ from: t, to: t + SHIFTS, arms, weight });
			times.set(who, count + 1);
			last = t;
			one.t = t + SHIFTS + between(STANDS, random());
		}
		for (const [who, { t }] of waiting) next.set(who, t);
	}

	/** When each who sits is to sit in another way, at the earliest, and how often each has; and when anybody last did. */
	const rested = new Map<string, number>();
	const turns = new Map<string, number>();
	let settled = -Infinity;
	/** Has those sit in one way or another who do so all the while: those who stand know nothing of it. */
	function sitting({ before, now, from, to }: Beat) {
		for (const [who, track] of people) {
			if (!now.at.has(who) || (track.until ?? Infinity) <= to) continue;
			const rests = (track.manners!.rests ??= []);
			const moves = track.moves.filter((it) => it.to > from && it.from < to);
			const last = rests.at(-1);
			// (Whoever gets up sits upright as they next sit down.)
			const up = track.sits?.find(
				({ rises = -1 }) => rises >= from && rises < to,
			);
			const when = Math.min(moves[0]?.from ?? Infinity, up?.rises ?? Infinity);
			if (when < Infinity && last && last.how !== "upright")
				rests.push(upright(Math.max(when, last.from)));
			// (Whoever has a wheel before them has their hands on it.)
			if (track.sits?.at(-1)?.steers) continue;
			if (!before.sits.has(who) || !now.sits.has(who)) {
				rested.delete(who);
				continue;
			}
			const quiet = Math.max(from, ...moves.map((it) => it.to + AFTER[1]));
			const count = turns.get(who) ?? 0;
			const random = drawn(who, SEATS + count);
			const at = Math.max(
				quiet,
				rested.get(who) ?? from + FIRST * random(),
				settled + APART,
			);
			if (at >= to) {
				rested.set(who, at);
				continue;
			}
			const full = before.holds.has(who) || now.holds.has(who);
			// (Under a table there is no room for a leg over the other.)
			const under = !!marks[now.at.get(who)!]?.high;
			const suits = full
				? (["upright", "back"] as const)
				: under
					? sittings.filter((it) => it !== "crossed")
					: sittings;
			const was = rests.at(-1)?.how ?? "upright";
			const how =
				pickedOf<Sitting>(seated[moodAt(track, at)], suits, was, random()) ??
				was;
			rests.push({ from: at, to: at + SHIFTS, how });
			turns.set(who, count + 1);
			settled = at;
			rested.set(who, at + SHIFTS + between(SITS, random()));
		}
	}

	/** Has whoever speaks tell it with their hands as well, or their head. */
	function telling({ from, to }: Beat) {
		for (const { who, from: begins, to: ends, text } of words) {
			if (who === undefined || begins < from || begins >= to) continue;
			const track = people.get(who)!;
			const random = drawn(who, Math.round(begins * 1000));
			const long = ends - begins;
			for (const it of sentences(text, long)) {
				const room = (it.to - it.from) * long;
				if (room < TELLS[0]) continue;
				const late = Math.min(0.3, 0.12 * room) * (0.4 + random());
				const since = begins + it.from * long + late;
				const until = Math.min(
					since + TELLS[1],
					begins + it.to * long + 0.25,
					ends,
				);
				const draw = random();
				const does = track.moves.filter((m) => m.from < until && since < m.to);
				if (does.some(({ act }) => act === "gesture" || act === "together"))
					continue;
				const busy = does.length > 0;
				const said = wordsFit(it.text);
				const fits =
					said === "think" && until - since < THINKS ? undefined : said;
				const was = told.get(who);
				const left = others.filter((one) => one !== was);
				// (With what their hands do they tell no more than they can beside it.)
				const how = busy
					? "one"
					: fits && fits !== was
						? fits
						: left[Math.floor(draw * left.length)]!;
				told.set(who, how);
				track.manners!.tells.push({
					from: since,
					to: until,
					how,
					much: strength[moodAt(track, since)],
				});
			}
		}
	}
	return (beat) => {
		standing(beat);
		sitting(beat);
		telling(beat);
	};
}
export const wordsFit = (text: string) =>
	words.find(([fits]) => fits.test(text))?.[1];

/** Hands come from behind a back, and go there, only by way of where they hang: or they would go through what one wears. */
const goesTo = (was: Bearing | undefined, next: Bearing) =>
	was === "behind"
		? next === "hanging"
		: next !== "behind" || !was || was === "hanging";
/** One of those that suit them, by how often each is, and not the last once more. */
function pickedOf<How extends string>(
	often: Readonly<Partial<Record<How, number>>>,
	suits: readonly How[],
	was: How | undefined,
	draw: number,
	goes: (was: How | undefined, next: How) => boolean = () => true,
): How | undefined {
	const all = suits.flatMap((it) =>
		it !== was && often[it] && goes(was, it) ? [[it, often[it]!] as const] : [],
	);
	let left = draw * all.reduce((sum, [, much]) => sum + much, 0);
	for (const [it, much] of all) if ((left -= much) <= 0) return it;
	return was;
}

/** So many of how they stood before are not quite over yet, at the most. */
const KEPT = 6;
/** What they do at a time: whatever they were going over to goes on from where it was. */
export function mannersAt(
	{ bears, tells, rests }: Manners,
	t: number,
): MannersNow {
	const arms = new Map<Bearing, number>();
	let weight = 0;
	const last = bears.findLastIndex(({ from }) => from <= t);
	for (const it of bears.slice(Math.max(0, last + 1 - KEPT), last + 1)) {
		const part = gently(Math.min(1, (t - it.from) / (it.to - it.from)));
		for (const [how, much] of arms) arms.set(how, much * (1 - part));
		arms.set(it.arms, (arms.get(it.arms) ?? 0) + part);
		weight = mix(weight, it.weight, part);
	}
	const sat = new Map<Sitting, number>();
	for (const it of rests?.filter(({ from }) => from <= t).slice(-KEPT) ?? []) {
		const part = gently(Math.min(1, (t - it.from) / (it.to - it.from)));
		for (const [how, much] of sat) sat.set(how, much * (1 - part));
		sat.set(it.how, (sat.get(it.how) ?? 0) + part);
	}
	const sits = [...sat].flatMap(([how, much]) =>
		how === "upright" || much < 1e-4 ? [] : [{ how, much }],
	);
	const told = tells.findLast(({ from }) => from <= t);
	return {
		arms: [...arms].flatMap(([how, much]) =>
			how === "hanging" || much < 1e-4 ? [] : [{ how, much }],
		),
		weight,
		...(sits.length && { rests: sits }),
		...(told &&
			t < told.to && {
				tells: {
					how: told.how,
					much: told.much,
					since: t - told.from,
					long: told.to - told.from,
				},
			}),
	};
}
