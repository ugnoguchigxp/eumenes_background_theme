import { describe, expect, test } from "bun:test";
import { registered } from "../scripts/play/registered";
import { check, sceneAt, timetables, type Event, type Work } from "../src/play";
import { COOL, lightAt, SHOCK_LONG, type LightCue } from "../src/play/lighting";

const body = {
	walks: 1.2,
	lifting: 1.2,
	grasp: 0.45,
	handing: 1.2,
	turns: 3,
	reach: 0.6,
};

function workWith(
	beats: { id: string; events: Event[] }[],
	seen?: "by-rule",
): Work {
	return {
		format: 2,
		title: "Lighting test",
		seed: 1,
		cast: [
			{ id: "a", name: "太郎", person: {} },
			{ id: "b", name: "花子", person: {} },
		],
		props: [],
		scenes: [
			{
				id: "s1",
				title: "Scene 1",
				stage: "river-bank",
				time: "day",
				...(seen && { seen }),
				begins: { at: { a: "bank", b: "bank-beside" } },
				beats,
			},
		],
	};
}

function tableOf(work: Work) {
	const checked = check(work, registered);
	expect(checked.work).toBeDefined();
	expect(checked.faults).toEqual([]);
	if (!checked.work) throw new Error("invalid work");
	const tables = timetables(checked, registered, {
		bodies: { a: body, b: body },
	});
	expect(tables.length).toBeGreaterThan(0);
	return tables[0]!;
}

describe("light event validation", () => {
	test("allows light events with valid targets and rejects invalid combinations", () => {
		const valid = workWith([
			{
				id: "b1",
				events: [{ id: "e1", do: "light", how: "spotlight", on: "a" }],
			},
			{ id: "b2", events: [{ id: "e2", do: "light", how: "off" }] },
			{ id: "b3", events: [{ id: "e3", do: "light", how: "auto" }] },
		]);
		expect(check(valid, registered).faults).toEqual([]);

		const offWithOn = workWith([
			{ id: "b1", events: [{ id: "e1", do: "light", how: "off", on: "a" }] },
		]);
		const f1 = check(offWithOn, registered).faults;
		expect(f1.some(({ kind }) => kind === "lightOn")).toBe(true);

		const autoWithOn = workWith([
			{ id: "b1", events: [{ id: "e1", do: "light", how: "auto", on: "a" }] },
		]);
		const f2 = check(autoWithOn, registered).faults;
		expect(f2.some(({ kind }) => kind === "lightOn")).toBe(true);

		const missingTarget = workWith([
			{
				id: "b1",
				events: [{ id: "e1", do: "light", how: "radiant", on: "nobody" }],
			},
		]);
		const f3 = check(missingTarget, registered).faults;
		expect(f3.some(({ kind }) => kind === "missing")).toBe(true);

		const duplicateLight = workWith([
			{
				id: "b1",
				events: [
					{ id: "e1", do: "light", how: "spotlight", on: "a" },
					{ id: "e2", do: "light", how: "gloom" },
				],
			},
		]);
		const f4 = check(duplicateLight, registered).faults;
		expect(f4.some(({ kind }) => kind === "busy")).toBe(true);
	});
});

describe("pure lightAt blending", () => {
	test("sustained cues fade in and fade out purely from second", () => {
		const cues: LightCue[] = [
			{ from: 2, how: "spotlight", on: "a" },
			{ from: 6, how: "off" },
		];
		expect(lightAt(cues, 1.5)).toBeUndefined();
		const midIn = lightAt(cues, 2.125);
		expect(midIn?.how).toBe("spotlight");
		expect(midIn!.much).toBeGreaterThan(0.1);
		expect(midIn!.much).toBeLessThan(0.9);
		expect(lightAt(cues, 3)?.much).toBe(1);
		const midOut = lightAt(cues, 6.25);
		expect(midOut?.how).toBe("spotlight");
		expect(midOut!.much).toBeGreaterThan(0.1);
		expect(midOut!.much).toBeLessThan(0.9);
		expect(lightAt(cues, 7)).toBeUndefined();
	});

	test("shock pulse peaks and returns to base purely from second", () => {
		const cues: LightCue[] = [
			{ from: 1, how: "gloom", on: "a" },
			{ from: 3, until: 3 + SHOCK_LONG, how: "shock", on: "a", power: 1 },
		];
		const peak = lightAt(cues, 3.12);
		expect(peak?.how).toBe("gloom");
		expect(peak?.pulse?.how).toBe("shock");
		expect(peak?.pulse?.much).toBe(1);
		const after = lightAt(cues, 3 + SHOCK_LONG + 0.1);
		expect(after?.how).toBe("gloom");
		expect(after?.pulse).toBeUndefined();
	});
});

describe("automatic lighting (seen: by-rule)", () => {
	test("triggers shock, gloom, spotlight, and subjective radiant on the watched person only", () => {
		const work = workWith(
			[
				{
					id: "b1",
					events: [
						{ id: "e1", do: "startle", who: "a", how: "back" },
						{ id: "e2", do: "wait", long: "long" },
					],
				},
				{
					id: "b2",
					events: [
						{ id: "e3", do: "feel", who: "a", mood: "sad" },
						{ id: "e4", do: "wait", long: "long" },
					],
				},
				{
					id: "b3",
					events: [
						{
							id: "e5",
							do: "say",
							who: "a",
							text: "とても大事なことを、ここでゆっくりと最後まで語ります。どうか最後までよく聞いてください。",
						},
					],
				},
				{
					id: "b4",
					events: [
						{ id: "e6", do: "feel", who: "a", mood: "smitten" },
						{ id: "e7", do: "look", who: "a", at: "b" },
						{ id: "e8", do: "wait", long: "long" },
					],
				},
			],
			"by-rule",
		);
		const table = tableOf(work);
		expect(table.lights.some((c) => c.how === "shock")).toBe(true);
		expect(table.lights.some((c) => c.how === "gloom" && c.on === "a")).toBe(
			true,
		);
		expect(
			table.lights.some((c) => c.how === "spotlight" && c.on === "a"),
		).toBe(true);
		const radiant = table.lights.find((c) => c.how === "radiant");
		expect(radiant).toBeDefined();
		expect(radiant?.on).toBe("b");
		expect(radiant?.pov).toBe(true);
	});

	test("explicit off overrides auto until auto resumes, and respects cooldown", () => {
		const work = workWith(
			[
				{
					id: "b1",
					events: [
						{ id: "e1", do: "light", how: "off" },
						{ id: "e2", do: "feel", who: "a", mood: "sad" },
						{ id: "e3", do: "wait", long: "short" },
					],
				},
				{
					id: "b2",
					events: [
						{ id: "e4", do: "light", how: "auto" },
						{ id: "e5", do: "wait", long: "long" },
					],
				},
				{
					id: "b3",
					events: [
						{ id: "e6", do: "gesture", who: "a", how: "pose" },
						{ id: "e7", do: "wait", long: "short" },
					],
				},
			],
			"by-rule",
		);
		const table = tableOf(work);
		const b1Time = table.events.find((e) => e.id === "e2")!.from;
		expect(sceneAt(table, b1Time + 0.1).light).toBeUndefined();
		const b2Cue = table.lights.find(
			(c) => c.from >= table.events.find((e) => e.id === "e4")!.from,
		);
		expect(b2Cue?.how).toBe("gloom");
		// Verify cooldown prevents instant flipping between non-radiant cues
		const spotCue = table.lights.find((c) => c.how === "spotlight");
		if (spotCue && b2Cue) {
			expect(spotCue.from - b2Cue.from).toBeGreaterThanOrEqual(COOL - 1e-6);
		}
	});
});
