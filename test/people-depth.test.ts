import { expect, test } from "bun:test";
import { settled, short } from "../scripts/people/asked";
import { dresser } from "../scripts/people/dress";
import { mouthOf } from "../scripts/people/face-lines";
import { broken } from "../scripts/people/face-rules";
import { facialDepths } from "../scripts/people/paint-face";
import { portraitMeasures } from "../scripts/people/portrait-measures";
import { portraitSearch } from "../scripts/people/portrait-search";
import { understood } from "../scripts/people/understood";
import { make, model, stirred } from "./people.fixture";

const read = portraitMeasures(model);
const base = settled({
	seed: 22,
	age: 40,
	drawn: 0.8,
	likeness: 0.9,
	sex: 1,
	variety: 0,
	kinds: { eyes: "own", nose: "own" },
	face: {},
	body: {},
	mood: {},
	look: { brow: "natural" },
});
const portrait = { ...base, look: { ...base.look, relief: 1 } };

test("portrait depth follows the actual nose and the brow arch can move without tilting", () => {
	const before = make(portrait);
	const raised = { ...portrait, face: { noseBridge: 1, noseTipOut: 0.8 } };
	const after = make(raised);
	const a = facialDepths(model, before.at, before.drawing.half);
	const b = facialDepths(model, after.at, after.drawing.half);
	expect(b.bridge).toBeGreaterThan(a.bridge);
	expect(b.tip).toBeGreaterThan(a.tip);
	const arch = { ...portrait, look: { ...portrait.look, browArch: 0.6 } };
	const plain = read(portrait, before);
	const curved = read(arch, make(arch));
	expect(curved.arch).toBeGreaterThan(plain.arch + 0.02);
	expect(curved.browSlope).toBeCloseTo(plain.browSlope, 6);
});

test("changing the relief invalidates the dressed head and keeps the original available", () => {
	const { dress } = dresser(model);
	expect(base.look.relief).toBe(0);
	expect(base.look.browArch).toBe(0);
	const flat = { ...base, age: 80 };
	const older = { ...portrait, age: 80 };
	const a = dress(flat).made;
	const b = dress(older).made;
	expect(stirred(b, a)).toBeGreaterThan(1);
	expect(stirred(b, make(older))).toBe(0);
	expect(stirred(a, dress(flat).made)).toBe(0);
	const eyes = read(older, b).opening;
	expect(eyes).toBeLessThan(read(flat, a).opening);
	expect(eyes).toBeLessThan(read(portrait, make(portrait)).opening);
	expect(eyes).toBeGreaterThan(0.3);
});

test("the smile reveals more teeth without a blink and the face stays valid at either end of the age range", () => {
	for (const age of [18, 50, 85]) {
		const mood = { smile: 0.6, laugh: 0.46 };
		const a = { ...base, age, mood };
		const b = { ...portrait, age, mood };
		const before = make(a),
			after = make(b);
		expect(broken(after.drawing.sizes)).toEqual([]);
		expect(after.at.every(Number.isFinite)).toBe(true);
		expect(mouthOf(b, after.drawing).gape).toBeGreaterThan(
			mouthOf(a, before.drawing).gape,
		);
		expect(read(b, after).opening).toBeGreaterThan(0.2);
	}
});

test("a bridge observation reaches the fitter and survives a save, an age edit and a change of relief", () => {
	const find = portraitSearch(model);
	const card = { age: 50, sex: "man", traits: {} } as const;
	const { person, report } = find({
		...card,
		traits: { noseBridge: "high", arch: "low" },
		finish: { beard: "circle" },
	});
	const bridge = report.errors.find((e) => e.axis === "noseBridge")!;
	expect(bridge.measured).toBeGreaterThan(bridge.initial);
	expect(report.after).toBeLessThan(report.before);
	expect(person.look.relief).toBe(1);
	expect(
		settled(understood(JSON.parse(JSON.stringify(short(person))))),
	).toEqual(person);
	const older = find({ ...card, age: 77 }, person).person;
	expect(older).toEqual({ ...person, age: 77 });
	const flat = find({ ...card, finish: { relief: "veryLow" } }, person).person;
	expect(flat).toEqual({ ...person, look: { ...person.look, relief: 0 } });
}, 60000);
