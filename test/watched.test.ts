/** A work that is written on while somebody watches it: what the writer is told, and what it may answer. */
import { expect, test } from "bun:test";
import { registered as everything } from "../scripts/play/registered";
import { round } from "../scripts/write/round";
import { check, type Work } from "../src/play";
import { canned } from "./canned";
import { houseWork, registered } from "./house.fixture";

const work = houseWork() as unknown as Work;
const she = "grandmother";
const answered = (edits: unknown[], more: object = {}) => ({
	edits,
	says: "はい。",
	without: [],
	...more,
});
const says = (text: string, place: unknown) => ({
	op: "addBeat",
	to: "home",
	beat: { events: [{ do: "say", who: she, text }] },
	place,
});
const asked = (played: { scene: string; beat?: string } | undefined) => ({
	text: "おばあさんにもう一言言わせて",
	work,
	watched: { played, shot: "medium" },
});

test("the writer is told how far the work has been played, and how all stands then", async () => {
	const { ask, prompts } = canned(
		...Array.from({ length: 6 }, () => answered([])),
	);
	const told = async (played: Parameters<typeof asked>[0]) => {
		await round(asked(played), registered, ask);
		return prompts.at(-1)!.user;
	};
	const first = await told({ scene: "home", beat: "b1" });
	expect(first).toContain("It is at the beat b1 of the scene home.");
	expect(first).toContain("seen in the shot medium");
	expect(first).toContain("- baby: in peach, which is shut");
	expect(first).toContain("- peach: at table");
	const later = await told({ scene: "home", beat: "b4" });
	expect(later).toContain("- grandmother: at table, holds baby");
	expect(later).toContain("- grandfather: at beside, looks surprised");
	expect(later).toContain("- peach: at table, is open");
	expect(later).toContain("- baby: in the arms of grandmother");
	expect(await told({ scene: "home" })).toContain("only its beginning");
	// What has been taken out is where it was laid, in the last scene that there may be too, whatever that is called.
	const long = `home${"-again".repeat(6)}`;
	const [home] = houseWork().scenes;
	const last = {
		...home!,
		id: long,
		beats: [
			["n1", { do: "open", what: "peach" }],
			["n2", { do: "pickUp", what: "baby" }],
			["n3", { do: "walk", to: "door" }],
			["n4", { do: "putDown", what: "baby" }],
		].map(([id, does]) => ({
			id,
			events: [{ id: `${id}-e`, who: she, ...(does as object) }],
		})),
	};
	const many = {
		...houseWork(),
		scenes: [
			...Array.from({ length: 19 }, (_, i) => ({
				...home!,
				id: `s${i}`,
				beats: [],
			})),
			last,
		],
	} as unknown as Work;
	await round(
		{ ...asked({ scene: long, beat: "n4" }), work: many },
		registered,
		ask,
	);
	expect(prompts.at(-1)!.user).toContain("- baby: at door");
	expect(prompts.at(-1)!.user).toContain("- peach: at table, is open");
	expect(await told(undefined)).toContain("nothing of it has been played yet");
	expect(prompts[0]!.system).toContain("# While it is watched");
	expect(JSON.stringify(prompts[0]!.schema)).toContain('"leave"');
	// Whoever does not watch is told nothing of all this.
	await round({ text: "直して", work }, registered, ask);
	expect(prompts.at(-1)!.system).not.toContain("watched");
	expect(JSON.stringify(prompts.at(-1)!.schema)).not.toContain('"leave"');
	expect(prompts.at(-1)!.user).not.toContain("played");
});

test("what would change what has been seen goes back once, and what comes later is written", async () => {
	const [early, late] = [
		says("おや。", "first"),
		says("おや。", { after: "b3" }),
	];
	const { ask, prompts } = canned(answered([early]), answered([late]));
	const { written, tries } = await round(
		asked({ scene: "home", beat: "b3" }),
		registered,
		ask,
	);
	expect(tries.map(({ faults }) => faults.map(({ kind }) => kind))).toEqual([
		["played"],
		[],
	]);
	expect(prompts[1]!.user).toContain("has been played, and stays as it is");
	const { beats } = written!.work.scenes[0]!;
	expect(beats).toHaveLength(7);
	expect(beats.slice(0, 3)).toEqual(work.scenes[0]!.beats.slice(0, 3));
	// If nothing has been played, the same may come first.
	const { ask: other } = canned(answered([early]));
	const free = await round(asked(undefined), registered, other);
	expect(free.tries).toHaveLength(1);
});

test("an answer may be an order alone, a word alone, or an order beside edits, but none that cannot be done", async () => {
	const answer = async (...answers: unknown[]) => {
		const { ask } = canned(...answers);
		return round(asked({ scene: "home", beat: "b3" }), registered, ask);
	};
	const above = { do: "view", shot: "above" };
	const only = await answer(answered([], { order: above }));
	expect(only.written).toMatchObject({ edits: [], work, order: above });
	expect((await answer(answered([]))).written).toMatchObject({
		says: "はい。",
	});
	const both = await answer(
		answered([says("おや。", { after: "b3" })], {
			order: { do: "again", of: "b2" },
		}),
	);
	expect(both.written!.order).toEqual({ do: "again", of: "b2" });
	const kinds = async (order: unknown, edits: unknown[] = []) => {
		const wrong = answered(edits, { order });
		return (await answer(wrong, wrong)).tries[1]!.faults;
	};
	expect(await kinds({ do: "view", shot: "moon" })).toMatchObject([
		{ step: 2, why: "no such shot: moon", may: ["wide", "medium", "above"] },
	]);
	expect(
		await kinds({ do: "again", of: "b99" }, [says("おや。", "last")]),
	).toMatchObject([{ step: 2, why: "no such part of the work: b99" }]);
	expect(await kinds({ do: "sing" })).toMatchObject([{ step: 1 }]);
	// Where nobody watches there is nothing to order.
	const { ask } = canned(
		answered([], { order: above }),
		answered([], { order: above }),
	);
	const unseen = await round({ text: "上から", work }, registered, ask);
	expect(unseen.written).toBeUndefined();
});

test("the writer is told what somebody has on, and who lies on the ground", async () => {
	const { ask, prompts } = canned(answered([]), answered([]));
	const events = [
		{ do: "use", who: "king", what: "veil", how: "lift" },
		{ do: "startle", who: "king", how: "flat" },
	];
	const wedding = {
		format: 2,
		title: "花嫁",
		seed: 3,
		cast: [
			{ id: "bride", name: "花嫁", person: {} },
			{ id: "king", name: "王", person: {} },
		],
		props: [{ id: "veil", name: "ベール", prop: "veil" }],
		scenes: [
			{
				id: "hall",
				title: "広場",
				stage: "stone-square",
				time: "night",
				begins: {
					at: { bride: "square", king: "square-beside", veil: "bride" },
				},
				beats: events.map((event, i) => ({
					id: `b${i}`,
					events: [{ id: `e${i}`, ...event }],
				})),
			},
		],
	} as unknown as Work;
	expect(check(wedding, everything).faults).toEqual([]);
	const told = async (beat: string) => {
		const played = { scene: "hall", beat };
		await round({ ...asked(played), work: wedding }, everything, ask);
		return prompts.at(-1)!.user;
	};
	expect(await told("b0")).toContain("- veil: worn by bride, is raised");
	expect(await told("b1")).toContain("lies flat on the ground");
});
