import { check, edited, registered, type Work } from "@shared/play";
import { expect, test } from "bun:test";
import { draftsOf, seenAs, thereIs } from "./choices";

test("a scene that is no more a film keeps its pictures of whoever is alive, and no other has any of a thing", () => {
	const work = {
		format: 2,
		title: "馬",
		seed: 1,
		cast: [{ id: "ann", name: "アン", person: {} }],
		props: [
			{ id: "horse", name: "馬", prop: "horse" },
			{ id: "hammer", name: "槌", prop: "hammer" },
		],
		scenes: [
			{
				id: "s",
				title: "場面",
				stage: "log-yard",
				time: "day",
				seen: "as-film",
				begins: { at: { ann: "centre", horse: "left", hammer: "right" } },
				beats: ["horse", "hammer"].map((on) => ({
					id: `b-${on}`,
					events: [
						{ id: `shot-${on}`, do: "shot", on },
						{ id: `say-${on}`, do: "say", who: "ann", text: "おや。" },
					],
				})),
			},
		],
	} as unknown as Work;
	const { work: after } = edited(
		work,
		seenAs(work, work.scenes[0]!, "by-rule"),
		registered,
	) as { work: Work };
	const shots = after.scenes[0]!.beats.flatMap(({ events }) =>
		events.filter((it) => it.do === "shot"),
	);
	expect(shots).toEqual([
		{ id: "shot-horse", do: "shot", on: "horse", how: "push-in" },
	]);
});

test("what is alive and no person can be asked for a number, and every such event that is proposed can be played", () => {
	const work = {
		format: 2,
		title: "馬",
		seed: 1,
		cast: [{ id: "ann", name: "アン", person: {} }],
		props: [{ id: "horse", name: "馬", prop: "horse" }],
		scenes: [
			{
				id: "s",
				title: "場面",
				stage: "apartment-court",
				time: "day",
				begins: { at: { ann: "by-the-horse", horse: "ring" } },
				beats: [{ id: "b", events: [{ id: "e", do: "wait", long: "short" }] }],
			},
		],
	} as unknown as Work;
	const judged = check(work, registered);
	const there = thereIs(judged as never, work.scenes[0]!);
	expect(there.beasts).toEqual(["horse"]);
	const drafts = draftsOf("act", there);
	expect(drafts.map((it) => "how" in it && it.how)).toEqual(["tap", "nod"]);
	for (const event of drafts) {
		const { work: after } = edited(
			work,
			[{ op: "addEvent", to: "b", event, place: "last" }],
			registered,
		);
		expect(check(after, registered).faults).toEqual([]);
	}
	expect(draftsOf("act", { ...there, beasts: [] })).toEqual([]);
});
