/**
 * What whoever watches a work gets to know of it, in the order in which they do: what is said, what is done, and what is
 * written on a board. The titles of its scenes, and how it is seen, are not in it: nobody who watches is told of those.
 */
import type { Work } from "../../src/play";
import { namesIn, nameOf, times, told, weathers } from "../play/japanese";

const unsaid = new Set(["look", "shot", "wait"]);

export function wordsOf(work: Work): string {
	const named = namesIn(work);
	return work.scenes
		.map(({ stage, time, weather, begins, beats }) => {
			const there = begins === "as-left" ? [] : Object.keys(begins.at);
			const people = work.cast.filter(({ id }) => there.includes(id));
			// (What is only there, as a giant behind a wall, is seen as they are.)
			const things = work.props.filter(({ id }) => there.includes(id));
			const written = work.props.flatMap(({ id, values }) =>
				there.includes(id) && typeof values?.words === "string"
					? [values.words.replace(/[[\]{}_]{2}/g, "").replace(/\s+/g, " ")]
					: [],
			);
			// (What a stage is called in the work may say more than is to be seen of it.)
			const place = nameOf(work.stages?.[stage]?.like ?? stage);
			const sky = weather && weather !== "clear" ? [weathers[weather]] : [];
			return [
				`\n―― ${[place, times[time], ...sky].join("、")}`,
				...(people.length
					? [`（いる人：${people.map(({ name }) => name).join("、")}）`]
					: []),
				...(things.length
					? [`（ある物：${things.map(({ name }) => name).join("、")}）`]
					: []),
				...written.map((it) => `（黒板：${it.trim()}）`),
				...beats.flatMap(({ events }) => {
					const [voices, deeds] = [
						events.filter((it) => it.do === "narrate" || it.do === "say"),
						events.filter(
							(it) =>
								it.do !== "narrate" && it.do !== "say" && !unsaid.has(it.do),
						),
					].map((some) => some.map((it) => told(it, named)));
					return [
						...(deeds!.length ? [`（${deeds!.join("。")}）`] : []),
						...voices!,
					];
				}),
			].join("\n");
		})
		.join("\n")
		.trim();
}
