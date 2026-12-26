/** Where a work is still for too long: what is to be told of it before anybody watches it. */
import type { Work } from "./script";
import type { Span, Timetable } from "./timetable";

/**
 * Where nobody is heard for longer than `longest` seconds, whatever is done meanwhile, and the beats that go on then.
 * A pause that is written is meant, and no silence.
 */
export function silences(
	tables: readonly Timetable[],
	{ scenes }: Work,
	longest = 5,
): (Span & { beats: string[] })[] {
	const waits = new Set(
		scenes.flatMap(({ beats }) =>
			beats.flatMap(({ events }) =>
				events.flatMap((it) => (it.do === "wait" ? [it.id] : [])),
			),
		),
	);
	const events = tables.flatMap((table) => table.events);
	const heard = tables.map((table) => ({
		...table,
		people: new Map(),
		words: [
			...table.words,
			...table.events
				.filter(({ id }) => waits.has(id))
				.map((it) => ({ ...it, event: it.id, text: "" })),
		],
	}));
	return lulls(heard, longest).map(({ from, to }) => ({
		from,
		to,
		beats: [
			...new Set(
				events.flatMap((it) =>
					it.from < to - 0.01 && from + 0.01 < it.to ? [it.beat] : [],
				),
			),
		],
	}));
}

/** What an animal strikes on the ground is what it answers, and is heard as a word is: from its first stroke to its last. */
const answers = ({ lives }: Timetable): Span[] =>
	[...lives.values()].flatMap(({ acts }) =>
		acts.flatMap(({ strikes = [] }) =>
			strikes.length ? [{ from: strikes[0]!, to: strikes.at(-1)! }] : [],
		),
	);
/** Where for longer than `longest` seconds nobody says anything, answers, walks or lifts: a work may stand it, but seldom should. */
export function lulls(tables: readonly Timetable[], longest = 5): Span[] {
	const busy = tables
		.flatMap((table) => [
			...table.words,
			...answers(table),
			...[...table.lives.values()].flatMap(({ goes }) => goes),
			...[...table.people.values()].flatMap(({ moves }) => moves),
		])
		.map(({ from, to }) => ({ from, to }))
		.toSorted((a, b) => a.from - b.from);
	const end = tables.at(-1)?.to ?? 0;
	const out: Span[] = [];
	let from = 0;
	for (const span of [...busy, { from: end, to: end }]) {
		if (span.from - from > longest) out.push({ from, to: span.from });
		from = Math.max(from, span.to);
	}
	return out;
}
