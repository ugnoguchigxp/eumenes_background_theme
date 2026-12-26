import { describe, expect, test } from "bun:test";
import { registered } from "../scripts/play/registered";
import { check, sceneAt, timetables, type Event, type Work } from "../src/play";
import { COOL, lightAt, SHOCK_LONG, type LightCue } from "../src/play/lighting";
import { createLightingRig } from "../src/player/lighting";
import { body } from "./play.fixture";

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
	test("one light that takes over from another never lets the natural light through", () => {
		const cues: LightCue[] = [
			{ from: 1, how: "gloom", on: "a" },
			{ from: 5, how: "spotlight", on: "a" },
		];
		for (const t of [4.99, 5, 5.02, 5.2, 6])
			expect(lightAt(cues, t)?.much).toBe(1);
	});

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
						{ id: "e5p", do: "gesture", who: "a", how: "pose" },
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

	const long = { do: "wait", long: "long" } as const;
	const sustained = (events: Event[][]) =>
		tableOf(
			workWith(
				events.map((it, i) => ({ id: `b${i}`, events: it })),
				"by-rule",
			),
		).lights.flatMap(({ how, on, until }) =>
			until === undefined ? [on ? `${how} ${on}` : how] : [],
		);

	test("being troubled or speaking for long is no reason for any light", () => {
		const text =
			"とても大事なことを、ここでゆっくりと最後まで語ります。どうか最後までよく聞いてください。";
		expect(
			sustained([
				[{ id: "e1", do: "feel", who: "a", mood: "troubled" }],
				[{ id: "e2", do: "say", who: "a", text }],
			]),
		).toEqual([]);
	});

	test("gloom is over at once when somebody else speaks, and does not come back by itself", () => {
		expect(
			sustained([
				[
					{ id: "e1", do: "feel", who: "a", mood: "sad" },
					{ id: "e2", do: "wait", long: "short" },
				],
				[{ id: "e3", do: "say", who: "b", text: "おや。" }],
				[{ id: "e4", ...long }],
				[{ id: "e5", ...long }],
			]),
		).toEqual(["gloom a", "off"]);
	});

	test("gloom lasts while they stay sad and nobody else speaks", () => {
		expect(
			sustained([
				[{ id: "e1", do: "feel", who: "a", mood: "sad" }],
				[{ id: "e2", do: "say", who: "a", text: "もう、だめだ。" }],
				[{ id: "e3", ...long }],
				[{ id: "e4", do: "feel", who: "a", mood: "calm" }],
			]),
		).toEqual(["gloom a", "off"]);
	});

	test("a scene that goes on from the one before does not begin in its gloom", () => {
		const work = workWith(
			[{ id: "b1", events: [{ id: "e1", do: "feel", who: "a", mood: "sad" }] }],
			"by-rule",
		);
		work.scenes.push({
			...work.scenes[0]!,
			id: "s2",
			begins: "as-left",
			beats: [{ id: "b2", events: [{ id: "e2", ...long }] }],
		});
		const checked = check(work, registered);
		expect(checked.faults).toEqual([]);
		if (!checked.work) throw new Error("invalid work");
		const tables = timetables(checked, registered, {
			bodies: { a: body, b: body },
		});
		expect(tables.map(({ lights }) => lights.length)).toEqual([1, 0]);
	});
});

describe("a light that is for somebody", () => {
	const spots = { a: [0, 0, 0], b: [6, 0, 0] } as const;
	const locate = (id: string) => {
		const foot = spots[id as keyof typeof spots];
		return foot && { foot, head: [foot[0], 1.6, foot[2]] as const };
	};
	/** Seen from near, with `x` in the middle. */
	const seen = (x: number) => ({
		eye: [x, 1.4, 3] as [number, number, number],
		to: [x, 1.3, 0] as [number, number, number],
		fov: 35,
	});
	test.each(["gloom", "spotlight"] as const)(
		"%s goes with the pictures of them alone",
		(how) => {
			const rig = createLightingRig(true);
			const cue = (x: number) =>
				rig.update({ how, on: "a", much: 1 }, seen(x), 16 / 9, 1, locate);
			expect(cue(0)?.grade?.active).toBe(1);
			expect(cue(6)).toBeUndefined();
			// (Whoever walks out of the picture does not take it along at a blow.)
			const going = [1.7, 1.85, 2, 2.15].map((x) => cue(x)?.grade?.active ?? 0);
			expect(going).toEqual(going.toSorted((one, other) => other - one));
			expect(going.some((it) => it > 0 && it < 1)).toBe(true);
			rig.dispose();
		},
	);
	test("a start of somebody who is not in the picture does not light whoever is", () => {
		const rig = createLightingRig(true);
		const light = {
			much: 0,
			pulse: { how: "shock", on: "a", much: 1 },
		} as const;
		expect(rig.update(light, seen(0), 16 / 9, 1, locate)?.grade).toBeDefined();
		expect(rig.update(light, seen(6), 16 / 9, 1, locate)).toBeUndefined();
		rig.dispose();
	});
	test("gloom for nobody is over all of the picture", () => {
		const rig = createLightingRig(true);
		const cue = rig.update(
			{ how: "gloom", much: 1 },
			seen(6),
			16 / 9,
			1,
			locate,
		);
		expect(cue?.grade?.active).toBe(1);
		expect(cue?.light).toBeUndefined();
		rig.dispose();
	});
});
