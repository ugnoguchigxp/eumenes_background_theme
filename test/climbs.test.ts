/** Stairs, slopes, escalators and lifts (src/algorithms/climbs): one can walk on them, and what moves goes by the second alone. */
import { expect, test } from "bun:test";
import {
	BROAD,
	type Climb,
	escalator,
	escalatorValues,
	lift,
	liftAt,
	liftValues,
	ramp,
	rampValues,
	stairs,
	type StairsAsked,
	stairsValues,
	treadsOf,
} from "../src/algorithms/climbs";
import { randomOf } from "../src/algorithms/random";
import { understood, type Values } from "../src/algorithms/values";
import { doubled } from "./coplanar";

/** Any values at all that may be asked for, some of them left out. */
function anyhow(values: Values, k: number): Record<string, string | number> {
	const next = randomOf(17, k);
	return Object.fromEntries<string | number>(
		Object.entries(values).flatMap(([name, own]) => {
			if (next() < 0.35) return [] as [string, string | number][];
			if ("of" in own)
				return [[name, own.of[Math.floor(next() * own.of.length)]!]];
			const at = own.least + (own.most - own.least) * next();
			return [[name, own.whole ? Math.round(at) : at]];
		}),
	);
}
const kinds = {
	stairs: [stairsValues, stairs],
	ramp: [rampValues, ramp],
	escalator: [escalatorValues, escalator],
	lift: [liftValues, lift],
} as const;
const times = (many: number) => Array.from({ length: many }, (_, k) => k);

test("steps are no higher than is asked for, lead to the floor above, and have a landing often enough", () => {
	for (const k of times(200)) {
		const own = understood(
			stairsValues,
			anyhow(stairsValues, k),
		) as StairsAsked;
		const treads = treadsOf(own);
		expect(treads.at(-1)!.high).toBeCloseTo(own.rise, 9);
		let since = 0;
		for (const [i, { far, high }] of treads.entries()) {
			const before = treads[i - 1];
			expect(high - (before?.high ?? 0)).toBeLessThanOrEqual(own.riser + 1e-9);
			if (!before) continue;
			since = far - before.far > own.tread + 1e-9 ? 0 : since + 1;
			expect(far - before.far).toBeGreaterThanOrEqual(own.tread - 1e-9);
			expect(since).toBeLessThan(own.flight);
		}
	}
});

test("a slope is never steeper than one in twelve, and is level again after 75 cm", () => {
	for (const k of times(60)) {
		const { stands, long, rise } = ramp(anyhow(rampValues, k), k);
		expect(stands(0, 0)).toBeCloseTo(0, 6);
		expect(stands(0, -long)).toBeCloseTo(rise, 6);
		let begun = 0;
		for (let far = 0.05; far <= long; far += 0.05) {
			const [a, b] = [stands(0, 0.05 - far)!, stands(0, -far)!];
			expect(b - a).toBeLessThanOrEqual(0.05 / 12 + 1e-9);
			if (b - a < 1e-9) begun = b;
			expect(b - begun).toBeLessThanOrEqual(0.75 + 1e-6);
		}
	}
});

test("nothing stands in the way of whoever walks on it, up to two metres over it", () => {
	const inTheWay = ({ shape, stands, long }: Climb, half: number) => {
		const { position, index } = shape;
		const wrong: number[][] = [];
		for (let t = 0; t < index.length; t += 3) {
			const [a, b, c] = [0, 1, 2].map((n) => index[t + n]! * 3) as [
				number,
				number,
				number,
			];
			for (let u = 0; u <= 1; u += 0.25)
				for (let v = 0; u + v <= 1; v += 0.25) {
					const [x, y, z] = [0, 1, 2].map(
						(n) =>
							position[a + n]! * (1 - u - v) +
							position[b + n]! * u +
							position[c + n]! * v,
					) as [number, number, number];
					if (Math.abs(x) > half || z > 0 || -z > long) continue;
					// (A step's front is as high as the next one.)
					const floor = Math.max(
						stands(x, z) ?? 0,
						stands(x, Math.max(-long, z - 0.03)) ?? 0,
					);
					if (y > floor + 0.03 && y < floor + 2) wrong.push([x, y, z]);
				}
		}
		return wrong.slice(0, 3);
	};
	for (const k of times(40)) {
		const wide = anyhow(stairsValues, k);
		const own = Number(wide.wide ?? stairsValues.wide.usual);
		if (own <= BROAD)
			expect([k, inTheWay(stairs(wide, k), own / 2 - 0.12)]).toEqual([k, []]);
		const slope = anyhow(rampValues, k);
		expect([
			k,
			inTheWay(
				ramp(slope, k),
				Number(slope.wide ?? rampValues.wide.usual) / 2 - 0.12,
			),
		]).toEqual([k, []]);
		const belt = anyhow(escalatorValues, k);
		expect([
			k,
			inTheWay(
				escalator(belt, k),
				Number(belt.wide ?? escalatorValues.wide.usual) / 2 - 0.05,
			),
		]).toEqual([k, []]);
	}
});

test("the same second has all that moves at the same place, whichever was asked for before it", () => {
	for (const name of ["escalator", "lift"] as const)
		for (const k of times(12)) {
			const [values, make] = kinds[name];
			const asked = anyhow(values, k);
			const seen = [0, 3.4, 71.3, 5000.7];
			const first = make(asked, k).moves;
			const again = make(asked, k).moves;
			const there = seen.map((at) => first.map((it) => it.at(at)));
			for (const [i, at] of seen.toReversed().entries())
				expect(again.map((it) => it.at(at))).toEqual(
					there[seen.length - 1 - i]!,
				);
		}
});

test("an escalator's steps lie on its line one behind the other, and go the way that is asked for", () => {
	for (const [runs, way] of [
		["up", 1],
		["down", -1],
		["still", 0],
	] as const) {
		const { moves, long, rise } = escalator({ runs, rise: 5 }, 3);
		for (const second of [0, 0.31, 12.9]) {
			const at = moves.map((it) => -it.at(second)[2]).toSorted((a, b) => a - b);
			for (let i = 1; i < at.length; i++)
				expect(at[i]! - at[i - 1]!).toBeCloseTo(0.4, 6);
			expect(at[0]!).toBeGreaterThanOrEqual(0);
			expect(at.at(-1)!).toBeLessThan(long);
			for (const it of moves) {
				const [, y] = it.at(second);
				expect(y).toBeGreaterThanOrEqual(0);
				expect(y).toBeLessThanOrEqual(rise + 1e-9);
			}
		}
		const middle = moves[Math.floor(moves.length / 2)]!;
		const [a, b] = [middle.at(0), middle.at(0.1)];
		expect(Math.sign(Math.round((b[1] - a[1]) * 1e4))).toBe(way);
	}
});

test("a lift's doors open only where its car stands, and on both floors in turn", () => {
	const met = new Set<string>();
	for (let at = 0; at < 200; at += 0.05) {
		const { up, below, above } = liftAt(5.4, 3, at);
		const next = liftAt(5.4, 3, at + 0.05).up;
		expect(up).toBeGreaterThanOrEqual(0);
		expect(up).toBeLessThanOrEqual(1);
		// (No faster than such a lift goes.)
		expect(Math.abs(next - up) * 5.4).toBeLessThan(0.05 * 1.6);
		if (below > 0) expect(up).toBeCloseTo(0, 9);
		if (above > 0) expect(up).toBeCloseTo(1, 9);
		if (below === 1) met.add("below");
		if (above === 1) met.add("above");
	}
	expect([...met].toSorted()).toEqual(["above", "below"]);
});

test("the same values and seed make the same, what may not be asked stops it, and no two faces lie in one plane", () => {
	for (const [name, [values, make]] of Object.entries(kinds)) {
		for (const k of times(12)) {
			const asked = anyhow(values, k);
			const own = make(asked, k);
			expect(make(asked, k).shape).toEqual(own.shape);
			expect([name, asked, doubled(own.shape)]).toEqual([name, asked, []]);
		}
		expect(() => make({ rise: 99 }, 1)).toThrow(RangeError);
		expect(() => make({ height: 3 }, 1)).toThrow();
	}
});
