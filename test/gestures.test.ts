/** The event `gesture`: what is wrong with one, how long each lasts, whom they turn to, and what the rule makes of it. */
import { expect, test } from "bun:test";
import {
	check,
	sceneAt,
	timetables,
	type Gesture,
	type Registered,
} from "../src/play";
import { GESTURES, gestures } from "../src/play/gestures";
import {
	beat,
	bodies,
	body,
	type Loose,
	registered as fixture,
} from "./play.fixture";

const registered: Registered = {
	...fixture,
	props: {
		...fixture.props,
		cup: {
			version: 1,
			means: "A cup",
			can: ["pickUp", "putDown"],
			hand: "one",
		},
	},
};
/** Two who stand 7.8 metres from each other, one with a cup before them and one with the peach. */
const work = (beats: Loose[][], seen?: "by-rule") => ({
	format: 2,
	title: "身ぶり",
	seed: 5,
	cast: ["one", "other"].map((id) => ({ id, name: id, person: {} })),
	props: [
		{ id: "cup", name: "カップ", prop: "cup" },
		{ id: "peach", name: "桃", prop: "giant-peach" },
	],
	scenes: [
		{
			id: "river",
			title: "",
			stage: "river-bank",
			time: "day",
			...(seen && { seen }),
			begins: {
				at: {
					one: "washing-place",
					other: "bank",
					cup: "washing-place",
					peach: "bank",
				},
			},
			beats: beats.map((events, i) =>
				beat(
					`b${i}`,
					...events.map((it, k) => ({ id: `e${i}-${k}`, ...it }) as never),
				),
			),
		},
	],
});
const judged = (beats: Loose[][], seen?: "by-rule") => {
	const all = check(work(beats, seen), registered);
	if (!all.work) throw new Error(all.faults[0]!.why);
	return all;
};
const wrong = (...beats: Loose[][]) =>
	judged(beats).faults.map(({ of, kind, names }) => [of, kind, names]);
const tableOf = (beats: Loose[][], seen?: "by-rule") => {
	const all = judged(beats, seen);
	expect(all.faults).toEqual([]);
	return timetables(all, registered, {
		bodies: { ...bodies, one: body, other: body },
	})[0]!;
};
const does = (how: Gesture, more: Loose = {}) => ({
	do: "gesture",
	who: "one",
	how,
	...more,
});
const say = (text: string, who = "other") => ({ do: "say", who, text });
const LONG =
	"これから、とても長い話をひとつ、ゆっくりと聞いていただきます。".repeat(2);

/** Those that somebody does who stands, whomever they are for. A blow is for whoever is near (./fighting.test.ts). */
const upright = gestures.filter(
	(how) => !GESTURES[how].seated && how !== "punch" && how !== "kick",
);

test("each can be done as somebody stands, but for one that is nothing without a whom", () => {
	for (const how of upright) {
		const faults = wrong([does(how)]);
		expect(faults).toEqual(
			GESTURES[how].needs ? [["e0-0", "atWhat", [how]]] : [],
		);
		expect(wrong([does(how, { to: "other" })])).toEqual([]);
		expect(wrong([does(how, { to: "peach" })])).toEqual([]);
		expect(wrong([does(how, { to: "bank" })])).toEqual([]);
	}
});

test("nobody does one to themselves, to what there is not, or while they do something else", () => {
	expect(wrong([does("bow", { to: "one" })])).toEqual([
		["e0-0", "oneself", ["gesture"]],
	]);
	expect(wrong([does("wave", { to: "moon" })])[0]![1]).toBe("missing");
	expect(wrong([does("wave"), does("bow")]).map(([, kind]) => kind)).toEqual([
		"busy",
	]);
	expect(wrong([does("wave"), say("さようなら。", "one")])).toEqual([]);
});

test("only some are done on the way somewhere, and none by whoever runs or is bent low", () => {
	const kinds = (how: Gesture, pace?: string) =>
		wrong([
			{ do: "walk", who: "one", to: "shallows", ...(pace && { pace }) },
			does(how),
		]).map(([, kind]) => kind);
	for (const how of gestures) {
		const { walks, needs } = GESTURES[how];
		if (!needs) expect(kinds(how).includes("busy")).toBe(!walks);
		for (const pace of ["run", "crouch"])
			expect(kinds(how, pace)).toContain("busy");
	}
	const { people } = tableOf([
		[{ do: "walk", who: "one", to: "shallows" }, does("wave")],
	]);
	const [walk, wave] = ["walk", "gesture"].map((what) =>
		people.get("one")!.moves.find(({ act }) => act === what),
	);
	// (They have set off before, and do not stop for it.)
	expect(wave!.from).toBeGreaterThan(walk!.from);
	expect(wave!.from).toBeLessThan(walk!.from + 1);
});

test("with one hand full the other does it; with two of them wanted, or both full, nobody does", () => {
	const takes = (who: string, what: string) => [{ do: "pickUp", who, what }];
	for (const how of upright) {
		const { hands } = GESTURES[how];
		const to = { to: "bank" };
		expect(wrong(takes("one", "cup"), [does(how, to)])).toEqual(
			hands === 2 ? [["e1-0", "held", ["one", "cup"]]] : [],
		);
		const full = does(how, { who: "other", to: "washing-place" });
		expect(wrong(takes("other", "peach"), [full])).toEqual(
			hands === 2
				? [["e1-0", "held", ["other", "peach"]]]
				: hands === 1
					? [["e1-0", "handsFull", ["other", "peach"]]]
					: [],
		);
	}
});

test("they turn there first, look there, and what is held is held until the last word", () => {
	for (const how of upright) {
		const { long, held } = GESTURES[how];
		if (how !== "point") {
			const [alone] = tableOf([[does(how)]]).events;
			expect(alone!.to - alone!.from).toBeCloseTo(long, 5);
		}
		const table = tableOf([[does(how, { to: "other" }), say(LONG)]]);
		const [event, voice] = table.events;
		const move = table.people
			.get("one")!
			.moves.find(({ act }) => act === "gesture")!;
		expect(move.to).toBeCloseTo(event!.to, 5);
		if (held) expect(move.to).toBeGreaterThan(voice!.to);
		else expect(move.to - move.from).toBeCloseTo(long, 5);
		const then = sceneAt(table, move.from + 1).people.get("one")!;
		expect(then.gesture).toMatchObject({ how, to: "other" });
		expect(then.gesture!.since).toBeCloseTo(1, 5);
		expect(
			Math.hypot(6 * Math.cos(then.yaw) - 5 * Math.sin(then.yaw)),
		).toBeLessThan(0.1);
		const after = sceneAt(table, move.to + 0.01).people.get("one")!;
		expect(after.gesture).toBeUndefined();
	}
});

test("whoever does one is seen from near, and does nothing else with their hands meanwhile", () => {
	const table = tableOf(
		[
			[{ do: "wait", long: "long" }],
			[{ do: "wait", long: "long" }],
			[does("bow"), say("ありがとうございました。どうぞお元気で。", "one")],
			[{ do: "wait", long: "long" }],
		],
		"by-rule",
	);
	const event = table.events.find(({ id }) => id === "e2-0")!;
	const near = table.shots.filter(
		({ from }) => from >= event.from - 0.01 && from < event.to,
	);
	expect(
		near.some(({ of }) => of?.heads.some(({ who }) => who === "one")),
	).toBe(true);
	const { manners } = table.people.get("one")!;
	const tells = manners!.tells.filter(
		({ from, to }) => from < event.to && to > event.from,
	);
	expect(tells).toEqual([]);
});
