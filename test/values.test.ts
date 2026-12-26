import { expect, test } from "bun:test";
import {
	choiceOf,
	endsOf,
	mended,
	misfits,
	understood,
	type WordedValues,
} from "../src/algorithms/values";

const values = {
	high: { means: "how high", usual: 0.4, least: 0.2, most: 0.8 },
	wood: { means: "what wood", usual: "oak", of: ["oak", "beech"] },
} as const satisfies WordedValues;
const worded = {
	says: { means: "what it says", usual: "", longest: 5 },
} as const satisfies WordedValues;

test("whatever is asked for and is not to be had is told of, with what would do", () => {
	expect(misfits(values, {})).toEqual([]);
	expect(misfits(values, { high: 0.2, wood: "beech" })).toEqual([]);
	const range = [0.2, 0.8] as const;
	for (const given of [0.1, 3, Number.NaN, "tall", null, [0.3]])
		expect(misfits(values, { high: given })).toEqual([
			{ name: "high", given, range },
		]);
	expect(misfits(values, { wood: "gold", hight: 1, toString: 2 })).toEqual([
		{ name: "wood", given: "gold", of: ["oak", "beech"] },
		{ name: "hight", given: 1 },
		{ name: "toString", given: 2 },
	]);
});

test("the nearest that is to be had is a number at its end, and nothing in place of a word", () => {
	expect(mended(values, { high: 3, wood: "oak" })).toEqual({
		high: 0.8,
		wood: "oak",
	});
	expect(mended(values, { high: -1 })).toEqual({ high: 0.2 });
	expect(mended(values, { high: "3", wood: "gold", hight: 1 })).toEqual({});
	expect(mended(values, { high: Number.NaN })).toEqual({});
	for (const asked of [{ high: 9, wood: 1 }, { x: 1 }, { high: 0.3 }])
		expect(misfits(values, mended(values, asked))).toEqual([]);
});

test("what is not asked for is as usual, and the first that will not do stops it", () => {
	expect(understood(values, {})).toEqual({ high: 0.4, wood: "oak" });
	expect(understood(values, { high: undefined, wood: "beech" })).toEqual({
		high: 0.4,
		wood: "beech",
	});
	expect(() => understood(values, { high: 3 })).toThrow(
		"high goes from 0.2 to 0.8, not 3",
	);
	expect(() => understood(values, { wood: null })).toThrow(
		"wood is one of oak, beech, not null",
	);
	expect(() => understood(values, { hight: 1 })).toThrow(
		"no value is called hight: there are high, wood",
	);
});

test("a text may be anything that is not too long, and nothing too", () => {
	for (const says of ["", "開店", "a\nb"]) {
		expect(misfits(worded, { says })).toEqual([]);
		expect(understood(worded, { says })).toEqual({ says });
	}
	expect(understood(worded, {})).toEqual({ says: "" });
	for (const given of ["abcdef", 3, null])
		expect(misfits(worded, { says: given })).toEqual([
			{ name: "says", given, longest: 5 },
		]);
	expect(mended(worded, { says: "abcdef" })).toEqual({ says: "abcde" });
	expect(mended(worded, { says: 3 })).toEqual({});
	expect(() => understood(worded, { says: "abcdef" })).toThrow(
		"says has no more than 5 signs, not 6",
	);
	expect(() => understood(worded, { says: 3 })).toThrow(
		"says is a text, not 3",
	);
	expect(endsOf(worded.says).map((it) => `${it}`.length)).toEqual([0, 5]);
	expect(choiceOf(worded.says)).toBe("any text of up to 5 signs");
});
