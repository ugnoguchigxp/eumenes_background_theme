import { expect, test } from "bun:test";
import { settled, short } from "../scripts/people/asked";
import { broken } from "../scripts/people/face-rules";
import {
	portraitCard,
	type PortraitCard,
} from "../scripts/people/portrait-card";
import { portraitSearch } from "../scripts/people/portrait-search";
import { understood } from "../scripts/people/understood";
import { make, model } from "./people.fixture";

const find = portraitSearch(model);
const card: PortraitCard = { age: 46, sex: "neutral", traits: {} };
test("observations do not accept names, seeds, raw dials or unrecognised levels", () => {
	for (const patch of [
		{ id: "x" },
		{ name: "x" },
		{ seed: 3 },
		{ face: { jawWide: 2 } },
		{ traits: { tilt: 0.7 } },
		{ traits: { eyes: "low" } },
		{ hair: { kind: "pixie" } },
		{ traits: { jaw: "big" } },
	]) {
		expect(portraitCard.safeParse({ ...card, ...patch }).success).toBe(false);
	}
});
test("combined search moves measured features, saves and reopens the same valid portrait", () => {
	const { person, report } = find({
		...card,
		traits: {
			length: "high",
			tilt: { level: "low", importance: "main" },
			browGap: "low",
			noseWidth: "high",
			mouthWidth: "high",
			earSize: "high",
			shoulders: "low",
			arms: "low",
			waist: "low",
		},
		hair: {
			texture: "straight",
			flow: "side",
			length: "short",
			sides: "low",
			colour: "brown",
		},
	});
	expect(report.after).toBeLessThan(report.before * 0.4);
	expect(report.errors).toHaveLength(9);
	for (const { axis, initial, measured, steps } of report.errors) {
		expect(Math.abs(steps), axis).toBeLessThan(0.85);
		expect(measured - initial, axis)[
			["tilt", "browGap", "waist", "shoulders", "arms"].includes(axis)
				? "toBeLessThan"
				: "toBeGreaterThan"
		](0);
	}
	expect(report.searched.eyes).toBeGreaterThan(1);
	expect(report.searched.body).toBeGreaterThan(1);
	expect(report.hair!.count).toBeGreaterThan(1);
	expect(person.hair.kind).not.toBe("buzz");
	expect(person.look.hair).toBe("brown");
	expect(
		settled(understood(JSON.parse(JSON.stringify(short(person))))),
	).toEqual(person);
	const made = make(person);
	expect(made.at.every(Number.isFinite)).toBe(true);
	expect(broken(made.drawing.sizes)).toEqual([]);
}, 60000);
test("a local edit reuses the rest of the portrait, including on changing age", () => {
	const base = find({
		...card,
		hair: { length: "bare" },
		finish: { glasses: "round", expression: "smile" },
		traits: { neck: "high", mouthWidth: "low" },
	}).person;
	expect(base.look.scalp).toBe(0);
	const edited = find(
		{ ...card, age: 70, traits: { tilt: "low" }, finish: { bags: "high" } },
		base,
	);
	expect(Object.keys(edited.report.searched)).toEqual(["eyes"]);
	expect(edited.person.age).toBe(70);
	expect(edited.person.body).toEqual(base.body);
	expect(edited.person.hair).toEqual(base.hair);
	expect(edited.person.wear).toEqual(base.wear);
	expect(edited.person.mood).toEqual(base.mood);
	expect(edited.person.look.eyeBags).toBeGreaterThan(base.look.eyeBags);
	expect(edited.person.face.mouthWide).toBe(base.face.mouthWide);
	expect(edited.report.errors[0]!.measured).toBeLessThan(0);
	expect(
		find({
			...card,
			hair: { length: "bare" },
			finish: { glasses: "round", expression: "smile" },
			traits: { neck: "high", mouthWidth: "low" },
		}).person,
	).toEqual(base);
}, 60000);

test("the part can be moved or reversed without replacing the haircut or reshaping the face", () => {
	const base = find({
		...card,
		hair: {
			length: "short",
			parting: "9:1",
			frontLift: "high",
			sweep: "veryHigh",
			volume: "normal",
		},
	}).person;
	expect(base.hair).toMatchObject({
		kind: "sidePart",
		partDepth: 1,
		part: 1,
		frontLift: 0.75,
		sweep: 1,
	});
	for (const [parting, part, partDepth] of [
		["7:3", 1, 0],
		["8:2", 1, 0.5],
		["1:9", -1, 1],
	] as const) {
		const q = find({ ...card, hair: { parting } }, base).person;
		expect(q).toEqual({ ...base, hair: { ...base.hair, part, partDepth } });
		expect(settled(understood(short(q)))).toEqual(q);
	}
	const flat = find({ ...card, hair: { frontLift: "veryLow" } }, base).person;
	expect(flat.hair).toEqual({ ...base.hair, frontLift: 0 });
	for (const hair of [
		{ parting: "9:1", length: "bare" },
		{ sweep: 0.2 },
		{ parting: "2:2" },
		{ frontLift: "high", flow: "back" },
	])
		expect(portraitCard.safeParse({ ...card, hair }).success).toBe(false);
}, 60000);

test("the distance from nose to mouth is measured independently of shaded lids and greying brows", () => {
	const p = find({
		...card,
		traits: { noseToMouth: "high" },
		finish: {
			browGrey: "high",
			lowerLid: "veryHigh",
			squint: "normal",
			pout: "high",
		},
	});
	expect(p.report.errors[0]!.measured).toBeGreaterThan(
		p.report.errors[0]!.initial + 0.015,
	);
	expect(p.person.kinds.mouth).toBe("own");
	expect(p.person.look).toMatchObject({ browGrey: 0.75, lowerLid: 1 });
	expect(settled(understood(short(p.person)))).toEqual(p.person);
}, 60000);
