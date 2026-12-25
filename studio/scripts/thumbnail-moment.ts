import type { Timetable, Work } from "../shared/play";

type Shots = Pick<Timetable, "to" | "shots" | "words">;

/** Choose the closest scripted shot of the lead, stopping between cuts and during a line if possible. */
export function thumbnailMoment(
	{ title, cast }: Pick<Work, "title" | "cast">,
	tables: readonly Shots[],
) {
	const lead = (
		cast.find(({ name }) => name && title.includes(name)) ?? cast[0]
	)?.id;
	const choices = tables.flatMap(({ shots, to, words }) =>
		shots.flatMap(({ from, of }, index) => {
			const until = shots[index + 1]?.from ?? to;
			const duration = until - from;
			if (duration <= 0) return [];
			const heads = new Set(of?.heads.map(({ who }) => who));
			const focused = lead !== undefined && heads.has(lead);
			const line =
				lead &&
				words.find((it) => it.who === lead && it.to > from && it.from < until);
			const start = line ? Math.max(from, line.from) : from;
			const end = line ? Math.min(until, line.to) : until;
			const framing = of ? 8 / Math.max(1, heads.size + of.low.length) : 0;
			const priority = focused
				? 100 + framing + (line ? 3 : 0)
				: line
					? 20
					: framing;
			const score = priority + Math.min(duration, 4) / 4;
			return [{ second: (start + end) / 2, focused, score }];
		}),
	);
	return choices.sort((a, b) => b.score - a.score)[0];
}
