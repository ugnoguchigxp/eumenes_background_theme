import { expect, test } from "bun:test";
import { bolt } from "../src/algorithms/bolt";
import { length, sub } from "../src/algorithms/vector";
import { aloneOf } from "./alone";

const from = [0, 6, 0] as const;
const to = [2, 0, 1] as const;
const far = length(sub(to, from));

test("a bolt goes all the way, and its branches leave it and end in the air", () => {
	for (let seed = 0; seed < 40; seed++) {
		const [own, ...branches] = bolt({ from, to, branches: 7 }, seed);
		expect(own!.line[0]).toEqual([...from]);
		expect(own!.line.at(-1)).toEqual([...to]);
		expect(branches).toHaveLength(7);
		for (const { line, thick, ends } of branches) {
			expect(own!.line).toContainEqual(line[0]!);
			expect(thick).toBeLessThan(own!.thick);
			expect(ends).toBe(0);
		}
		for (const { line } of [own!, ...branches])
			line.slice(1).forEach((p, i) => {
				const step = length(sub(p, line[i]!));
				expect(step).toBeGreaterThan(0);
				expect(step).toBeLessThan(far / 4);
			});
	}
});

test("the same seed gives the same, another another; without roughness it is straight", () => {
	expect(bolt({ from, to }, 5)).toEqual(bolt({ from, to }, 5));
	expect(bolt({ from, to }, 5)).not.toEqual(bolt({ from, to }, 6));
	const [{ line } = { line: [] }] = bolt({ from, to, rough: 0 }, 5);
	const long = line
		.slice(1)
		.reduce((sum, p, i) => sum + length(sub(p, line[i]!)), 0);
	expect(long).toBeCloseTo(far, 6);
});

test("what no bolt could be made of is told, and it needs no page", async () => {
	expect(() => bolt({ from, to, branches: 99 }, 1)).toThrow(RangeError);
	expect(() => bolt({ from, to: [0, Number.NaN, 0] }, 1)).toThrow(RangeError);
	expect(() => bolt({ from, to }, 0.5)).toThrow(RangeError);
	const alone = await aloneOf<{ bolt: typeof bolt }>("bolt");
	expect(alone.bolt({ from, to }, 5)).toEqual(bolt({ from, to }, 5));
});
