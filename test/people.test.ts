import { expect, test } from "bun:test";
import { type Asked, settled, shared, short } from "../scripts/people/asked";
import { crowd } from "../scripts/people/crowd";
import { examples } from "../scripts/people/examples";
import { understood } from "../scripts/people/understood";
import { make } from "./people.fixture";

test("a number is always the same person, and another number another one", () => {
	const [a, again, b] = [7, 7, 8].map((seed) => make(settled({ seed })));
	expect(a!.at).toEqual(again!.at);
	expect(settled({ seed: 7 })).toEqual(settled({ seed: 7 }));
	const apart = Object.keys(a!.face).map((k) =>
		Math.abs(a!.face[k]! - b!.face[k]!),
	);
	expect(Math.max(...apart)).toBeGreaterThan(1);
});

test("what is asked for stays when the rest is thrown", () => {
	const it = settled({
		seed: 5,
		sex: -0.4,
		age: 61,
		look: { brow: "dots" },
		kinds: { nose: "hooked" },
	});
	expect([it.sex, it.age, it.look.brow, it.kinds.nose]).toEqual([
		-0.4,
		61,
		"dots",
		"hooked",
	]);
});

test("a body can be another number's than the face", () => {
	const [mine, other] = [12, 13].map((seed) =>
		make(settled({ seed, sex: 1, age: 30 })),
	);
	const mixed = make(settled({ seed: 13, bodySeed: 12, sex: 1, age: 30 }));
	expect(mixed.height).toBeCloseTo(mine!.height, 2);
	expect(mixed.face).toEqual(other!.face);
});

test("asking for an age or a sex changes no other choice of a number", () => {
	for (let seed = 0; seed < 60; seed++) {
		const [young, old] = [20, 60].map((age) => settled({ seed, age, sex: 1 }));
		expect(old!.kinds).toEqual(young!.kinds);
		// Grey hair and long beards are for the older.
		const beard = old!.look.beard;
		expect({ ...old!.look, hair: "" }).toEqual({
			...young!.look,
			hair: "",
			...(beard.startsWith("long") ? { beard } : {}),
		});
	}
});

test("a text from outside is asked for only as far as it makes sense", () => {
	for (const raw of [
		null,
		3,
		"x",
		[],
		{
			seed: "1",
			age: "30",
			origin: { white: 0 },
			kinds: { eyes: "gone" },
			look: { hair: "pink", cloth: "red;", skin: null },
			face: { noseSize: "1", gone: 3 },
			body: 7,
			hair: { kind: "gone", long: "1" },
			wear: { top: 4, topColour: "red;" },
		},
	]) {
		const it = understood(raw);
		expect(JSON.stringify(it)).toBe(
			'{"kinds":{},"face":{},"hair":{},"wear":{},"look":{}}',
		);
		expect(make(settled(it)).height).toBeGreaterThan(1);
	}
	expect(understood({ age: 900, face: { noseSize: 99 } })).toMatchObject({
		age: 85,
		face: { noseSize: 1.5 },
	});
	const own = settled({ seed: 31, bodySeed: 5, face: { noseSize: 0.4 } });
	expect(settled(understood(JSON.parse(JSON.stringify(own))))).toEqual(own);
});

test("an origin's share comes out as it is set, and the others keep their proportions", () => {
	const it = shared({ middleEastern: 1, asian: 1 }, "white", 0.5);
	expect(it).toEqual({
		middleEastern: 0.25,
		asian: 0.25,
		white: 0.5,
		black: 0,
	});
	const alone = shared({ white: 1 }, "white", 0.4);
	expect(Object.values(alone).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
	expect(alone.white).toBe(0.4);
});

test("whoever is saved, whole or in short, comes back the same", () => {
	const people: Asked[] = [
		...Array.from({ length: 150 }, (_, seed) => ({ seed })),
		...examples.map(({ asked }) => asked),
	];
	for (const asked of people) {
		const it = settled(asked);
		const back = (what: unknown) =>
			settled(understood(JSON.parse(JSON.stringify(what))));
		expect(back(it)).toEqual(it);
		expect(back(short(it))).toEqual(it);
	}
});

test("the people made after the pictures ask only for what there is", () => {
	expect(examples).toHaveLength(36);
	for (const { asked } of examples)
		expect(understood(asked)).toMatchObject(asked);
});

test("a crowd is the same for its number, and no two of twelve in a row are dressed alike", () => {
	const people = crowd(7, 60);
	expect(crowd(7, 60)).toEqual(people);
	expect(crowd(7, 12)).toEqual(people.slice(0, 12));
	const all = people.map(settled);
	const women = all.filter(({ sex }) => sex < 0).length;
	expect(women).toBe(30);
	const face = ({ hair, wear }: (typeof all)[number]) =>
		[hair.kind, hair.hat, wear.over === "none" ? wear.top : wear.over].join();
	for (let i = 0; i + 12 <= all.length; i++)
		expect(new Set(all.slice(i, i + 12).map(face)).size).toBe(12);
	expect(new Set(all.map(({ hair }) => hair.kind)).size).toBeGreaterThan(14);
	expect(new Set(all.map(({ wear }) => wear.top)).size).toBeGreaterThan(8);
});

test("likeness and wrinkle dials default to zero and round-trip through understood and short", () => {
	expect(settled({ seed: 12 })).toEqual(settled({ seed: 12, likeness: 0 }));
	const asked: Asked = {
		seed: 12,
		likeness: 0.9,
		look: {
			nasolabial: 0.7,
			eyeBags: 0.6,
			browFurrow: 0.4,
			foreheadLines: 0.8,
			blush: 0,
		},
	};
	const it = settled(asked);
	expect(it.likeness).toBe(0.9);
	expect(it.look.nasolabial).toBe(0.7);
	expect(it.look.eyeBags).toBe(0.6);
	expect(it.look.browFurrow).toBe(0.4);
	expect(it.look.foreheadLines).toBe(0.8);
	expect(settled(understood(JSON.parse(JSON.stringify(it))))).toEqual(it);
	expect(settled(understood(JSON.parse(JSON.stringify(short(it)))))).toEqual(
		it,
	);
	expect(
		understood({ likeness: 5, look: { eyeBags: -1, nasolabial: 2 } }),
	).toMatchObject({
		likeness: 1,
		look: { eyeBags: 0, nasolabial: 1 },
	});
});
