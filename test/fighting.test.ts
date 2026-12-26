/** Blows: whom they reach, when they land, what whoever is hit does just then, and that both are back after it. */
import { describe, expect, test } from "bun:test";
import { BLOWS, MEETS } from "../src/play/blows";
import { far, type Given, played, wrong } from "./acted.fixture";
import { body, type Loose } from "./play.fixture";

const blow = (how: string, more: Loose = {}) => ({
	do: "gesture",
	who: "ann",
	how,
	to: "ben",
	...more,
});
const swords: Given = {
	props: { mine: "blade", theirs: "blade" },
	at: { mine: "ann", theirs: "ben" },
};
const cut = { do: "use", who: "ann", what: "mine", how: "slash", on: "ben" };

test("a fist or a foot reaches only whoever is near, and strikes at the air without anybody", () => {
	for (const how of ["punch", "kick"]) {
		expect(wrong([[blow(how)]])).toEqual([]);
		expect(wrong([[blow(how, { to: undefined })]])).toEqual([]);
		expect(wrong([[blow(how)]], { at: { ben: "square" } })).toEqual([
			["e0-0", "outOfReach", "ann", "meeting", "ben", "square"],
		]);
	}
});

test("nobody fights sitting down", () => {
	const sits = [{ do: "sit", who: "ann", on: "stool" }];
	const given = { props: { stool: "stool" }, at: { stool: "meeting" } };
	for (const how of ["punch", "kick", "block", "dodge", "square-up"])
		expect(
			wrong([sits, [blow(how, { to: undefined })]], given).map(
				([, kind]) => kind,
			),
		).toEqual(["sits"]);
});

describe.each(["punch", "kick"] as const)("%s", (how) => {
	const { lands, long } = BLOWS[how];
	test("whoever is hit is startled as it lands, and it says that it hits", () => {
		for (const falls of ["reel", "back", "stagger", "flat"]) {
			const { move, when, person } = played([
				[blow(how), { do: "startle", who: "ben", how: falls }],
			]);
			const { from, to } = move("ann", "gesture");
			expect(to - from).toBeCloseTo(long, 9);
			expect(when("e0-1").from).toBeCloseTo(from + lands, 9);
			expect(person("ann", from + 0.1).gesture).toMatchObject({
				how,
				blow: "hits",
			});
		}
	});
	test("whoever keeps it off has their arms up before it is there", () => {
		for (const [does, met] of [
			["block", "met"],
			["dodge", "hits"],
		] as const) {
			const { move } = played([
				[blow(how), { do: "gesture", who: "ben", how: does }],
			]);
			const [strikes, keeps] = [move("ann", "gesture"), move("ben", "gesture")];
			expect(strikes.from + lands - keeps.from).toBeCloseTo(MEETS, 6);
			expect(strikes).toMatchObject({ blow: met });
		}
	});
	test("they go up to them for it and are back after it, and nobody stands in anybody", () => {
		const { table, person, move } = played([
			[blow(how)],
			[{ do: "wait", long: "short" }],
		]);
		const { from } = move("ann", "gesture");
		const [ann, ben] = ["ann", "ben"].map((who) => person(who, from + lands));
		const gap = far(ann!.at, ben!.at);
		expect(gap).toBeGreaterThan(2 * body.front + 0.2);
		expect(gap).toBeLessThan(1.2);
		for (const who of ["ann", "ben"])
			expect(
				far(person(who, table.from).at, person(who, table.to).at),
			).toBeLessThan(1e-3);
	});
});

test("two who strike at each other both come half the way", () => {
	const { person, move, table } = played([
		[blow("punch"), blow("punch", { who: "ben", to: "ann" })],
	]);
	const { from } = move("ann", "gesture");
	const went = ["ann", "ben"].map((who) =>
		far(person(who, table.from).at, person(who, from + 0.3).at),
	);
	expect(went[0]).toBeCloseTo(went[1]!, 6);
});

test("a blade is to be in the hand of whoever strikes with it, and of whoever parries", () => {
	const drawn: Loose[][] = [
		[{ do: "pickUp", who: "ann", what: "mine" }],
		[{ do: "pickUp", who: "ben", what: "theirs" }],
	];
	const given = {
		...swords,
		at: { mine: "meeting", theirs: "meeting-beside" },
	};
	const parry = {
		do: "use",
		who: "ben",
		what: "theirs",
		how: "parry",
		on: "ann",
	};
	expect(wrong([[cut]], given)).toEqual([["e0-0", "notHeld", "ann", "mine"]]);
	const { move } = played([...drawn, [cut, parry]], given);
	const [strikes, keeps] = [move("ann", "use"), move("ben", "use")];
	expect(strikes).toMatchObject({ how: "slash", on: "ben", blow: "met" });
	expect(strikes.from + BLOWS.slash.lands - keeps.from).toBeCloseTo(MEETS, 6);
	// (Without a blade before them it gets through.)
	const { move: other } = played(
		[...drawn, [cut, { do: "startle", who: "ben", how: "flinch" }]],
		given,
	);
	expect(other("ann", "use")).toMatchObject({ blow: "hits" });
});

test("nobody strikes whoever lies there, or themselves", () => {
	expect(
		wrong([[{ do: "startle", who: "ben", how: "flat" }], [blow("kick")]]).map(
			([, kind]) => kind,
		),
	).toEqual(["lies"]);
	expect(wrong([[blow("punch", { to: "ann" })]])).toEqual([
		["e0-0", "oneself", "gesture"],
	]);
});

test("whoever goes down or back from a blow does so as it lands, and has turned that way before", () => {
	for (const how of ["flat", "prone", "stagger", "reel"]) {
		const { move, person } = played([
			[blow("punch"), { do: "startle", who: "ben", how }],
		]);
		const lands = move("ann", "gesture").from + BLOWS.punch.lands;
		const falls = move("ben", "startle");
		expect(Math.abs(falls.from - lands)).toBeLessThan(0.01);
		const yaw = (t: number) => person("ben", t).yaw;
		expect(yaw(falls.from + 0.05)).toBeCloseTo(yaw(lands - 0.05), 5);
	}
});

test("nobody strikes at whoever walks off in the same beat", () => {
	const leaves = { do: "walk", who: "ben", to: "square" };
	expect(wrong([[blow("punch"), leaves]])).toEqual([
		["e0-0", "walksOff", "ann", "ben"],
	]);
	expect(wrong([[blow("punch")], [leaves]])).toEqual([]);
});
