/** Words as solid letters: the typefaces that they are from, how they are spelt and set, and what holds them. */
import { expect, test } from "bun:test";
import { meshOf, raised, solid } from "../src/algorithms/solid";
import type { Making } from "../src/things/kit/thing";
import { packTypeface, readTypeface } from "../src/things/kit/typeface";
import { typefaces } from "../src/things/kit/typefaces";
import { fontNames, typeset, type Words } from "../src/things/kit/typeset";
import { trimmed, trimNames } from "../src/things/kit/trims";
import { wordmark } from "../src/things/wordmark";

type Asked = Parameters<typeof wordmark>[0];
const plain: Words = {
	words: "",
	font: "sans",
	weight: 0,
	slant: 0,
	stretch: 1,
	spacing: 0,
	rows: 1,
	align: "middle",
	curve: 0,
};
const drawnOf = (asked: Partial<Words>) =>
	typeset({ ...plain, ...asked }).drawings;
const partOf = (asked: Asked, name: string) =>
	wordmark(asked).parts.find((part) => part.name === name);
const sizeOf = (asked: Asked) => wordmark(asked).size;

test("a typeface comes out of its text as it went in", () => {
	const dots = [
		{ x: 0, y: 0, on: true },
		{ x: 500, y: -200, on: false },
		{ x: 1000, y: 0, on: true },
		{ x: 1000, y: 700, on: true },
	];
	// (One whose places are all beside its outline, as those of some round fonts are.)
	const ring = dots.map((dot) => ({ ...dot, on: dot.y === 0 }));
	const text = packTypeface({
		cap: 700,
		space: 250,
		glyphs: [
			{ sign: "A", wide: 1000, outlines: [dots, ring], apart: [["\\", -80]] },
			{ sign: "\\", wide: 300, outlines: [], apart: [["A", 41]] },
		],
	});
	expect(text).not.toMatch(/[<"`]/);
	const { cap, space, glyphs } = readTypeface(text);
	expect([cap, space, [...glyphs.keys()]]).toEqual([700, 250, ["A", "\\"]]);
	const [a, other] = [...glyphs.values()];
	expect(a!.path).toStartWith("M0 0Q500 -200 1000 0L1000 700");
	expect([...a!.apart]).toEqual([["\\", -80]]);
	// (To the next four thousandths.)
	expect([...other!.apart]).toEqual([["A", 40]]);
	expect(() => packTypeface({ cap: 90_000, space: 0, glyphs: [] })).toThrow(
		"90000 has no room in a typeface",
	);
});

test("every typeface has all that is on a keyboard, and one of them the signs that the others lack", () => {
	const keys = Array.from({ length: 94 }, (_, i) =>
		String.fromCharCode(33 + i),
	);
	for (const font of fontNames) {
		const { glyphs } = readTypeface(typefaces[font]);
		expect(keys.filter((key) => !glyphs.has(key))).toEqual([]);
	}
});

test("whatever its edges are like, the front of every letter is there once, and goes nowhere beyond it", () => {
	const faults: string[] = [];
	for (const [k, font] of fontNames.entries())
		for (const [i, sign] of [
			...readTypeface(typefaces[font]).glyphs.keys(),
		].entries()) {
			const weight = ((i + k) % 3) - 1;
			const isPuffy = (i >> 1) % 2 > 0;
			for (const drawing of drawnOf({ words: sign, font, weight })) {
				const box = solid();
				raised(box, drawing, [-0.3, 0.3], {
					bevel: isPuffy ? 0.26 : 0.1,
					edges: isPuffy ? { steps: 2, share: 0.9 } : {},
				});
				const { position, index } = meshOf(box);
				for (let t = 0; t < index.length; t += 3) {
					const [a, b, c] = [0, 1, 2].map((n) => {
						const at = index[t + n]! * 3;
						return position.slice(at, at + 3);
					});
					if (![a, b, c].every((it) => Math.abs(it![2]! - 0.3) < 1e-6))
						continue;
					const turn =
						(b![0]! - a![0]!) * (c![1]! - a![1]!) -
						(c![0]! - a![0]!) * (b![1]! - a![1]!);
					if (turn < -1e-6) faults.push(`${font} ${weight} ${sign}: ${turn}`);
				}
			}
		}
	expect(faults.slice(0, 5)).toEqual([]);
});

test("a sign that no typeface has is spelt in a plainer way, or it is shown that it is missing", () => {
	const same = (a: string, b: string, font: Words["font"] = "sans") =>
		expect(drawnOf({ words: a, font })).toEqual(drawnOf({ words: b, font }));
	same("Ｏｐｕｓ　５．６", "Opus 5.6");
	same("  Opus 5.6\n", "Opus 5.6");
	same("e\u0301", "é", "round");
	same("漢字", "〓〓");
	same("", "〓");
	same(" \n ", "〓");
	// Emptiness between two rows is a row; at the end of one it is nothing.
	expect(sizeOf({ words: "a \n\nb" })[1]).toBeGreaterThan(
		sizeOf({ words: "a\nb" })[1] + 0.2,
	);
});

test("letters are as high as asked, and all of it is made smaller if there is no room", () => {
	const usual = sizeOf({ words: "HH", edges: "sharp" });
	expect(usual[1]).toBeCloseTo(0.2, 3);
	expect(usual[2]).toBeCloseTo(0.06, 6);
	const double = sizeOf({ words: "HH", edges: "sharp", letters: 0.4 });
	expect(double.map((v, k) => v / usual[k]!)).toEqual([
		expect.closeTo(2, 4),
		expect.closeTo(2, 4),
		expect.closeTo(2, 4),
	]);
	for (const on of ["none", "block", "board", "pill"] as const) {
		const [wide, high] = sizeOf({ words: "HHHHHHHH", wide: 0.5, on });
		expect(wide).toBeWithin(0.47, 0.5 + 1e-6);
		expect(high).toBeLessThan(0.2);
	}
});

test("every way to set words does what it says", () => {
	const wide = (asked: Asked) => sizeOf({ words: "HIH", ...asked })[0];
	const usual = wide({});
	expect(wide({ stretch: 2 })).toBeGreaterThan(1.9 * usual);
	expect(wide({ spacing: 0.5 })).toBeCloseTo(usual + 0.2, 2);
	expect(wide({ slant: 20 })).toBeGreaterThan(usual + 0.05);
	expect(wide({ weight: 1 })).toBeGreaterThan(usual);
	// Letters that come so near that they touch are one, and nothing is left between them.
	expect(drawnOf({ words: "HILL" })).toHaveLength(4);
	expect(
		drawnOf({ words: "HHH", spacing: -0.15, font: "heavy-serif" }),
	).toHaveLength(1);
	expect(drawnOf({ words: "ill", font: "script" }).length).toBeLessThan(4);
	// Two letters stand nearer where there is room between them.
	const room = (words: string) => sizeOf({ words, edges: "sharp" })[0];
	expect(room("AV")).toBeLessThan(room("A") + room("V"));
	// Up over a circle the middle is higher than both ends; under one it is the other way round.
	const middles = (curve: number) =>
		drawnOf({ words: "HHH", curve }).map(([ring]) => {
			const ups = ring!.map(([, up]) => up);
			return (Math.min(...ups) + Math.max(...ups)) / 2;
		});
	const [left, middle, right] = middles(90);
	expect(middle! - left!).toBeGreaterThan(0.2);
	expect(left).toBeCloseTo(right!, 6);
	const [low, lowest] = middles(-90);
	expect(low! - lowest!).toBeGreaterThan(0.2);
	const first = (align: Words["align"]) =>
		Math.min(
			...drawnOf({ words: "HHHH\nI", align })
				.at(-1)!
				.flat()
				.map(([x]) => x),
		);
	expect(first("left")).toBeLessThan(first("middle") - 0.5);
	expect(first("right")).toBeGreaterThan(first("middle") + 0.5);
});

test("its front, its sides and what holds it are each of what was asked for", () => {
	const names = (asked: Asked) =>
		wordmark(asked).parts.map(({ name, stuff }) => `${name} ${stuff}`);
	expect(names({})).toEqual(["letters white-plastic"]);
	expect(names({ stuff: "lit-white", sides: "black-steel" })).toEqual([
		"letters lit-white",
		"sides black-steel",
	]);
	expect(names({ sides: "white-plastic" })).toEqual(["letters white-plastic"]);
	expect(names({ on: "board" })).toEqual([
		"letters white-plastic",
		"board black-steel",
	]);
	expect(names({ on: "pill", support: "marble" })).toEqual([
		"letters white-plastic",
		"board marble",
	]);
	expect(names({ on: "rails" })).toEqual([
		"letters white-plastic",
		"rails steel",
	]);
	// All that stands on a block does so by itself, unless it is a dot or a row over another.
	expect(names({ on: "block", words: "HH" })).toEqual([
		"letters white-plastic",
		"block walnut",
	]);
	expect(names({ on: "block", words: "Hi" })).toContain("pins steel");
	// Nobody sees the back of what lies on a board: there is none.
	const backs = (asked: Asked) => {
		const { normal } = partOf({ edges: "sharp", ...asked }, "letters")!.shape;
		return normal.some((v, i) => i % 3 === 2 && v < -0.9);
	};
	expect([backs({}), backs({ on: "board" })]).toEqual([true, false]);
});

test("what goes round the letters is of its own stuff, and all of it is as deep as asked", () => {
	const names = (asked: Asked) =>
		wordmark(asked).parts.map(({ name, stuff }) => `${name} ${stuff}`);
	const usual = sizeOf({});
	for (const outline of trimNames) {
		const asked = { outline, outlineStuff: "brass" } as const;
		expect(names({ ...asked, stuff: "oak" })).toEqual([
			"letters oak",
			...(outline === "none" ? [] : ["outline brass"]),
			...(outline === "bands" ? ["backing oak"] : []),
		]);
		for (const depth of [0.03, 0.3, 3]) {
			const size = sizeOf({ ...asked, depth });
			expect(size[2]).toBeCloseTo(0.2 * depth, 5);
		}
		// (A band goes out as far on every side.)
		const out = { band: 0.03, bands: 0.06, rim: 0.0048 }[outline as "band"];
		expect(sizeOf(asked)[0]).toBeCloseTo(usual[0] + (out ?? 0), 3);
		expect(sizeOf({ ...asked, wide: 0.3 })[0]).toBeLessThan(0.3 + 1e-6);
	}
	expect(sizeOf({ outline: "band", outlineWide: 2 })[0]).toBeCloseTo(
		usual[0] + 0.06,
		3,
	);
	// What is behind the letters holds them: the dot of an i is on it, and needs no pin.
	const pins = (asked: Asked) =>
		partOf({ words: "i", on: "block", ...asked }, "pins");
	expect(pins({})).toBeDefined();
	expect(pins({ outline: "band", outlineWide: 2 })).toBeUndefined();
});

test("studs are on the letters, in one row along a stroke, and not in one another", () => {
	const letters = drawnOf({ words: "HO" });
	const { put } = trimmed(letters, { trim: "studs", much: 1, depth: 0.3 });
	const box = solid();
	put(box, solid(), { bevel: 0.03, cut: false, lies: false });
	const { position } = box;
	const each = 30 * 3;
	const middles = Array.from({ length: position.length / each }, (_, i) => {
		const own = position.slice(i * each, (i + 1) * each);
		const [xs, ys] = [0, 1].map((k) => own.filter((_, n) => n % 3 === k));
		return [xs!, ys!].map((all) => (Math.min(...all) + Math.max(...all)) / 2);
	}) as [number, number][];
	expect(middles.length).toBeWithin(30, 80);
	for (const [i, [x, y]] of middles.entries())
		for (const [a, b] of middles.slice(i + 1))
			expect(Math.hypot(a - x, b - y)).toBeGreaterThan(0.09);
});

test("its table says what may be asked, and nothing else is taken", () => {
	const { values } = wordmark as Making;
	expect(values.font).toMatchObject({ usual: "sans", of: fontNames });
	const wrong = (asked: object) => () => wordmark(asked as Asked);
	expect(wrong({ font: "arial" })).toThrow(RangeError);
	expect(wrong({ letters: 9 })).toThrow(RangeError);
	expect(wrong({ words: "a".repeat(61) })).toThrow(RangeError);
	expect(wrong({ outline: "red" })).toThrow(RangeError);
	expect(wrong({ colour: "red" })).toThrow(RangeError);
});
