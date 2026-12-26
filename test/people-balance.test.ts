import { expect, test } from "bun:test";
import { dice, settled, short } from "../scripts/people/asked";
import { dresser } from "../scripts/people/dress";
import { rimsOf } from "../scripts/people/eye-drawn";
import { mouthOf } from "../scripts/people/face-lines";
import { agreed, broken, measures } from "../scripts/people/face-rules";
import { measureBalance } from "../scripts/people/portrait-balance";
import { portraitMeasures } from "../scripts/people/portrait-measures";
import { portraitSearch, withBalance } from "../scripts/people/portrait-search";
import { understood } from "../scripts/people/understood";
import { make, model, stirred } from "./people.fixture";

const base = settled({
	seed: 29,
	portrait: true,
	age: 58,
	sex: -1,
	variety: 0,
	likeness: 0.9,
	drawn: 0.8,
	body: {},
	face: { eyeApart: -0.7, noseWidth: 1 },
	mood: {},
	look: { relief: 1, smileWidth: 0.6 },
});

test("the bridge fits between the inner corners even for close eyes and a wide nose", () => {
	const initial = make(base).drawing.sizes;
	const wish = {
		...initial,
		eyeAt: 0.39,
		eyeWide: 0.43,
		eyeTall: 0.2,
		browIn: 0.2,
		noseHalf: 0.29,
		mouthHalf: 0.42,
	};
	const s = agreed(wish);
	expect(s.eyeAt).toBe(wish.eyeAt);
	expect(s.noseHalf).toBe(wish.noseHalf);
	expect(broken(s)).toEqual([]);
	const { portrait: _, ...old } = s;
	expect(broken(old)).toContain("the nose stays between the eyes");
	expect(agreed(old).eyeAt).toBeGreaterThan(s.eyeAt);
	const { next } = dice(180);
	for (let i = 0; i < 500; i++) {
		const v = { ...wish };
		for (const key of measures) v[key] *= next() * 2.2;
		v.jawHalf = 0.55 + 0.45 * next();
		const q = agreed(v, { jawHalf: 1e6 });
		expect(broken(q)).toEqual([]);
		expect(q.eyeAt - q.eyeWide * 0.5 - q.noseHalf * 0.4).toBeGreaterThanOrEqual(
			0.0249,
		);
	}
});

test("the smile grows into the cheek independently of eye position and resting mouth width", () => {
	const still = make(base).drawing;
	const rest = mouthOf(base, still).wide;
	const smile = { ...base, mood: { smile: 0.8, laugh: 0.45 } };
	for (const smileWidth of [0, 0.5, 1]) {
		const p = { ...smile, look: { ...smile.look, smileWidth } };
		const drawing = make(p).drawing;
		expect(drawing.sizes.eyeAt).toBeCloseTo(still.sizes.eyeAt, 6);
		expect(drawing.sizes.mouthHalf).toBeCloseTo(still.sizes.mouthHalf, 6);
		const lip = mouthOf(p, drawing);
		expect(lip.wide).toBeLessThanOrEqual(
			0.72 * drawing.sizes.jawHalf * drawing.half * 1000,
		);
		expect(lip.wide).toBeCloseTo(
			rest + 0.8 * 0.24 * smileWidth * still.half * 1000,
			4,
		);
		expect(mouthOf({ ...p, mood: {} }, drawing).wide).toBeCloseTo(rest, 4);
	}
});

test("the search measures the smile on the finished face and records the resting width separately", () => {
	const find = portraitSearch(model);
	const read = portraitMeasures(model);
	const { person: p, report } = find({
		age: 38,
		sex: "woman",
		traits: {
			spacing: "low",
			mouthWidth: "veryHigh",
			noseWidth: "high",
			eyeWidth: "normal",
		},
		finish: { expression: "grin" },
		balance: {
			higherCorner: "left",
			widerEye: "slightRight",
			higherBrow: "right",
		},
	});
	expect(p.look).toMatchObject({
		cornerBalance: -1,
		lidBalance: 0.5,
		browBalance: 1,
	});
	const rest = { ...p, mood: {} };
	const width = report.errors.find((e) => e.axis === "mouthWidth")!;
	expect(width.basis).toBe("smile");
	expect(width.measured).toBeCloseTo(read(p, make(p)).mouthWidth, 6);
	expect(width.neutral).toBeCloseTo(read(rest, make(rest)).mouthWidth, 6);
	expect(width.measured).toBeGreaterThan(width.neutral! + 0.03);
	for (const e of report.errors)
		expect(Math.abs(e.steps), e.axis).toBeLessThan(0.5);
	expect(settled(understood(JSON.parse(JSON.stringify(short(p)))))).toEqual(p);
	const q = find(
		{ age: 79, sex: "woman", traits: {}, balance: { higherCorner: "even" } },
		p,
	).person;
	expect(q).toEqual({ ...p, age: 79, look: { ...p.look, cornerBalance: 0 } });
}, 60000);

test("the dressed lids can trade sides, and still meet at the same blink", () => {
	const { dress, shut } = dresser(model);
	const a = withBalance(base, { widerEye: "right" }),
		b = withBalance(base, { widerEye: "left" });
	const [right, left] = rimsOf(model);
	const aperture = (p: typeof base, edge: NonNullable<typeof right>) => {
		const { at } = dress(p).made;
		return at[edge.up[6]! * 3 + 1]! - at[edge.low[6]! * 3 + 1]!;
	};
	expect(aperture(a, right!)).toBeGreaterThan(aperture(b, right!));
	expect(aperture(a, left!)).toBeLessThan(aperture(b, left!));
	expect(stirred(dress(a).made, make(a))).toBe(0);
	expect(stirred(shut(a), shut(b))).toBe(0);
});

test("observed asymmetry survives roll, scaling and translation and reverses in a mirror", () => {
	function marks(turn: number, scale: number) {
		const point = (x: number, y: number) => [
			400 + scale * (x * Math.cos(turn) - y * Math.sin(turn)),
			250 + Math.abs(scale) * (x * Math.sin(turn) + y * Math.cos(turn)),
		];
		const ring = (x: number, y: number, r: number) => [
			point(x - 20, y),
			point(x, y + r),
			point(x + 20, y),
			point(x, y - r),
		];
		return {
			eyes: [ring(50, 0, 7), ring(-50, 0, 5)],
			brows: [ring(-50, 25, 4), ring(50, 20, 4)],
			lips: [point(-43, -96), point(0, -80), point(43, -86), point(0, -98)],
		};
	}
	const original = measureBalance(marks(0, 1));
	expect(original).toEqual({
		widerEye: "right",
		higherBrow: "slightLeft",
		higherCorner: "right",
	});
	expect(measureBalance(marks(0.25, 2))).toEqual(original);
	expect(measureBalance(marks(-0.18, -1))).toEqual({
		widerEye: "left",
		higherBrow: "slightRight",
		higherCorner: "left",
	});
	expect(() => measureBalance(marks(0, 0.1))).toThrow();
	expect(() => measureBalance({ ...marks(0, 1), yaw: 0.8 })).toThrow();
});
