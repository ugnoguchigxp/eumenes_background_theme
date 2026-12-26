import { expect, test } from "bun:test";
import { both, told, type Broken } from "../scripts/judge/broken";
import { alike, rulesOf } from "../scripts/judge/rules";
import { wordsOf } from "../scripts/judge/words";
import { check, form, type Body, type Registered } from "../src/play";

/** A room: the middle is in the picture, the back far in it, and the left corner, twenty metres off, is not. */
const mark = (x: number, z = 0) => ({
	means: "",
	at: [x, z] as const,
	spot: [x, z + 0.5] as const,
});
const shot = { means: "", eye: [0, 1.5, 6], to: [0, 1.2, 0], fov: 40 } as const;
const registered: Registered = {
	stages: {
		room: {
			version: 1,
			means: "",
			marks: {
				left: mark(-20),
				middle: mark(0),
				right: mark(1.5),
				back: mark(0, -10),
			},
			ways: ["left", "right", "back"].map((end) => ({
				between: ["middle", end] as const,
			})),
			streams: {},
			shots: { wide: shot, medium: shot, above: shot },
			opening: "wide",
		},
	},
	props: { box: { version: 1, means: "", can: ["pickUp", "open"] } },
};
const body: Body = {
	speed: 1,
	quickening: 1,
	turning: 2,
	lifting: 2,
	grasp: 0.5,
	handing: 2,
	reach: 0.55,
	front: 0.16,
};
const acting = {
	bodies: { a: body, b: body },
	eyes: { a: 1.5, b: 1.5 },
	heads: { a: 0.3, b: 0.3 },
	groundAt: () => 0,
};

type Event = Record<string, unknown>;
const say = (who = "a"): Event => ({ do: "say", who, text: "ああ" });
const wait: Event = { do: "wait", long: "long" };
const walk: Event = { do: "walk", who: "a", to: "left" };
const away: Event = { do: "walk", who: "a", to: "back" };
/** One scene, in which `a` begins in the middle and `b` on the right; each event is a beat of its own. */
function rules(events: Event[], at: Record<string, string> = {}) {
	const judged = check(
		{
			format: 2,
			title: "",
			seed: 1,
			cast: ["a", "b"].map((id) => ({
				id,
				name: `${id}さん`,
				person: {},
			})),
			props: [{ id: "box", name: "箱", prop: "box" }],
			scenes: [
				{
					id: "s",
					title: "",
					stage: "room",
					time: "day",
					begins: {
						at: { a: "middle", b: "right", box: "middle", ...at },
					},
					beats: events.map((event, i) => ({
						id: `t${i}`,
						events: [{ id: `e${i}`, ...event }],
					})),
				},
			],
		},
		registered,
	);
	if (!judged.work) throw new Error("it is no work");
	expect(judged.faults).toEqual([]);
	return rulesOf(judged, registered, acting);
}
/** Seconds that "ああ" takes. */
const SAID = 0.88;

test("a long walk without a voice is a silence, and pauses are none", () => {
	const silent = rules([say(), walk, say()]);
	expect(silent.quiet.many).toBe(1);
	expect(silent.quiet.longest).toBeGreaterThan(19);
	expect(rules([say(), wait, wait, wait, say()]).quiet).toEqual({
		many: 0,
		longest: 0,
	});
});

test("whoever speaks out of the picture is not seen, and a narrator is not looked for", () => {
	const { faces } = rules([
		say(),
		walk,
		say(),
		{ do: "narrate", text: "ああ" },
	]);
	expect(faces.spoken).toBeCloseTo(2 * SAID);
	expect(faces.seen).toBeCloseTo(SAID);
});

test("a face is as large in the picture as it is near, and small far off", () => {
	// A head of 0.3 m, 6 m and 16 m before a camera that opens 40 degrees.
	const { faces } = rules([say(), away, say()]);
	const at = (off: number) => 0.3 / (2 * off * Math.tan(Math.PI / 9));
	expect(faces.glimpses[0]!.size).toBeCloseTo(at(5.99), 3);
	expect(faces.glimpses.at(-1)!.size).toBeCloseTo(at(15.98), 3);
	expect(faces.seen).toBeCloseTo(2 * SAID);
	expect(faces.small).toBeCloseTo(SAID);
	// Half of the time it is as small as that far off.
	expect(faces.size).toBeCloseTo(at(15.98), 3);
});

test("a picture stands until another shot is asked for", () => {
	const medium = { do: "shot", shot: "medium" };
	const { pictures } = rules([wait, medium, wait, medium, wait]);
	expect(pictures).toHaveLength(2);
	expect(pictures[0]).toBeCloseTo(2.5);
	expect(pictures[1]).toBeCloseTo(5);
});

test("who and what never does anything or is touched is named", () => {
	expect(rules([say()]).unused).toEqual(["bさん", "箱"]);
	expect(
		rules([say("b"), { do: "pickUp", who: "a", what: "box" }]).unused,
	).toEqual([]);
});

test("while nobody speaks and nobody moves a work stands still, a pause or not", () => {
	const { still, plays } = rules([say(), wait, wait, say(), walk]);
	expect(still.longest).toBeCloseTo(5);
	expect(still.all).toBeGreaterThanOrEqual(5);
	expect(still.all).toBeLessThan(plays - 2 * SAID);
});

test("two works in which the same is done in the same order are alike", () => {
	const [pick, back] = ["pickUp", "say wait"];
	expect(alike([pick, back], [pick, back])).toBe(1);
	expect(alike([pick, back], ["walk"])).toBe(0);
	// Two of the five and three that they have are the same, one after the other.
	expect(alike(["a", "b", "c", "d", "e"], ["b", "x", "d"])).toBeCloseTo(4 / 8);
});

test("both have found what is of one kind and in a picture of both", () => {
	const broken = (kind: Broken["kind"], ...pictures: number[]): Broken => ({
		kind,
		pictures,
		what: "",
	});
	const { agreed, alone } = both(
		[broken("face", 3, 4), broken("cut", 2), broken("missing")],
		[broken("face", 4, 5), broken("cut", 7), broken("missing")],
	);
	expect(agreed.map(({ kind }) => kind)).toEqual(["face", "missing"]);
	expect(alone).toEqual([broken("cut", 2), broken("cut", 7)]);
});

test("nothing that either model has found is left out of what is told", () => {
	const missing = (what: string): Broken => ({
		kind: "missing",
		pictures: [],
		what,
	});
	const text = told([
		{ name: "it", both: both([missing("no dog")], [missing("no bridge")]) },
	]);
	expect(text).toContain("no dog");
	expect(text).toContain("no bridge");
});

test("what is read of a work is what is heard and seen of it, and not what only its writer knows", () => {
	const work = form.parse({
		format: 2,
		title: "ひみつの題",
		seed: 1,
		cast: [{ id: "a", name: "秋", person: {} }],
		// (No such thing is made yet.)
		props: [
			{ id: "it", name: "まだ無い物", prop: "not-made-yet" },
			{
				id: "slate",
				name: "黒板",
				prop: "board",
				values: { words: "[[みがく]]\n 今日" },
			},
		],
		stages: { den: { name: "犯人の家", like: "old-house" } },
		scenes: [
			{
				id: "s",
				title: "ひみつの場面",
				stage: "den",
				time: "night",
				weather: "fog",
				begins: { at: { a: "door", it: "table", slate: "stove" } },
				beats: [
					{
						id: "b",
						events: [
							{ id: "e1", do: "say", who: "a", text: "これだ" },
							{ id: "e2", do: "pickUp", who: "a", what: "it" },
							{ id: "e3", do: "shot", shot: "wide" },
						],
					},
				],
			},
		],
	});
	expect(wordsOf(work).split("\n")).toEqual([
		"―― 昔の家、夜、霧",
		"（いる人：秋）",
		"（ある物：まだ無い物、黒板）",
		"（黒板：みがく 今日）",
		"（秋がまだ無い物を拾う）",
		"秋「これだ」",
	]);
});
