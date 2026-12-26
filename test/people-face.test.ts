import { expect, test } from "bun:test";
import { dice, settled } from "../scripts/people/asked";
import { faceDials } from "../scripts/people/dials";
import {
	grownFrom,
	hairdresser,
	hairKinds,
	plainHair,
} from "../scripts/people/hair";
import { alike } from "../scripts/people/piece";
import { dresser } from "../scripts/people/dress";
import {
	agreed,
	broken,
	measures,
	type Sizes,
} from "../scripts/people/face-rules";
import { dirOf, headReader } from "../scripts/people/hair-head";
import { all, make, middling, model } from "./people.fixture";

const { sizes: usual } = middling().drawing;
const { next } = dice(3);

test("whatever a face is wished to be, no feature stands in another's way", () => {
	expect(broken(usual)).toEqual([]);
	for (let n = 0; n < 3000; n++) {
		const [wish, weight] = [{ ...usual }, {} as Partial<Sizes>];
		for (const name of measures) {
			wish[name] *= 1 + (next() * 2 - 1) * (n % 2 ? 0.4 : 1.2);
			weight[name] = next() < 0.3 ? 9 : 1;
		}
		// The outline is given: the others make room for it.
		wish.jawHalf = 0.5 + 0.5 * next();
		weight.jawHalf = 1e6;
		expect(broken(agreed(wish, weight))).toEqual([]);
	}
});

test("nor does it on anybody, with any dial at its end", () => {
	const asked = [
		...Array.from({ length: 150 }, (_, seed) => ({ seed })),
		...all(faceDials).flatMap(({ name, low, high }) =>
			[low, high].map((much) => ({ seed: 9, face: { [name]: much } })),
		),
	];
	for (const it of asked)
		expect([it, broken(make(settled(it)).drawing.sizes)]).toEqual([it, []]);
}, 30_000);

test("with likeness turned up, no feature stands in another's way either", () => {
	for (let seed = 0; seed < 60; seed++) {
		const it = { seed, likeness: seed % 2 ? 0.8 : 1 };
		expect([it, broken(make(settled(it)).drawing.sizes)]).toEqual([it, []]);
	}
}, 30_000);

test("with likeness turned up, every face dial can reach its ends", () => {
	for (const { name, low, high } of all(faceDials)) {
		for (const much of [low, high]) {
			const it = { seed: 9, likeness: 1, face: { [name]: much } };
			expect([it, broken(make(settled(it)).drawing.sizes)]).toEqual([it, []]);
		}
	}
}, 30_000);

test("what keeps the rules is left alone, and a small change makes a small one", () => {
	expect(agreed(usual)).toEqual(usual);
	for (let n = 0; n < 400; n++) {
		const wish = { ...usual };
		for (const name of measures) wish[name] *= 0.6 + 0.8 * next();
		const was = agreed(wish);
		const far = (a: Sizes, b: Sizes) =>
			Math.hypot(...measures.map((name) => a[name] - b[name]));
		const other = { ...wish };
		for (const name of measures) other[name] += (next() - 0.5) * 0.01;
		expect(far(agreed(other), was)).toBeLessThan(far(other, wish) + 1e-4);
	}
});

test("whoever was dressed before, a face is drawn with its own brows", () => {
	const { dress } = dresser(model);
	const plain = settled({ seed: 9, sex: 0.4, age: 30 });
	const looks: Partial<typeof plain.look>[] = [
		{ brow: "dots" },
		{ brow: "bushy" },
		{ browUp: 1 },
		{ browThick: 1.5 },
		{ browApart: 1 },
	];
	dress(plain);
	for (const look of looks) {
		const person = { ...plain, look: { ...plain.look, ...look } };
		const { sizes } = dress(person).made.drawing;
		expect([look, sizes]).toEqual([look, make(person).drawing.sizes]);
		expect([look, sizes]).not.toEqual([look, make(plain).drawing.sizes]);
	}
});

test("no hair has a hole through which the scalp is seen", () => {
	const { rig, dress } = dresser(model);
	const read = headReader(model, rig);
	const dressHair = hairdresser(model, rig);
	// Every one of these shows the scalp between what is twisted, or is cut to the skin.
	const open = ["buzz", "undercut", "shortLocs", "twists", "longLocs"];
	const holes: string[] = [];
	for (const [seed, sex] of [
		[4, -0.8],
		[11, 0.8],
	] as const) {
		const person = settled({ seed, sex, age: 30, hair: { hat: "none" } });
		const { made } = dress(person);
		const skull = read(made, []);
		const styles = [
			...hairKinds.map(({ name }) => ({ name, change: {} })),
			...[1, -1].map((part) => ({
				name: "sidePart",
				change: { part, partDepth: 1, frontLift: 1, sweep: 1 },
			})),
		];
		for (const { name, change } of styles) {
			if (open.includes(name)) continue;
			const hair = {
				...person.hair,
				kind: name,
				bald: "none" as const,
				...change,
			};
			const how = grownFrom(hair);
			const pieces = dressHair(made, { ...person, hair }, []);
			const bare: string[] = [];
			for (let down = 4; down < 118; down += 6)
				for (let round = -180; round < 180; round += 12) {
					const d = dirOf(down, round);
					// Nearer to the hairline it may end.
					if (skull.within(d, how) < 16) continue;
					const from = skull.radius(d);
					if (!pieces.some((piece) => covers(piece, skull.c, d, from)))
						bare.push(`${down}/${round}`);
				}
			if (bare.length) holes.push(`${name} ${sex}: ${bare.join(" ")}`);
		}
	}
	expect(holes).toEqual([]);
}, 60_000);

test("the forelock lifts off the brow and its joined seams face outward", () => {
	const { rig } = dresser(model);
	const grow = hairdresser(model, rig);
	const p = settled({ seed: 4, sex: 0, age: 46, look: { beard: "none" } });
	const made = make(p);
	const skull = headReader(model, rig)(made, []);
	function front(frontLift: number) {
		const hair = {
			...plainHair,
			kind: "sidePart",
			part: 1,
			partDepth: 1,
			sweep: 1,
			frontLift,
		};
		const { at, normal, uv, index } = grow(made, { ...p, hair }, [])[0]!;
		expect(at.every(Number.isFinite) && normal.every(Number.isFinite)).toBe(
			true,
		);
		expect(index.every((v) => v < at.length / 3)).toBe(true);
		const same = alike(at);
		let edge = Infinity,
			seams = 0;
		for (let i = 0; i < at.length; i += 3) {
			const x = at[i]!,
				y = at[i + 1]! - skull.eye,
				z = at[i + 2]! - skull.c[2];
			if (Math.abs(x) > 0.02 || y <= skull.brow - skull.eye) continue;
			if (z > 0.06) edge = Math.min(edge, y);
			const v = i / 3;
			if (same[v] === v || uv[2 * v]! < 0.265 || z < 0.04 || y < 0.08) continue;
			expect(y * normal[i + 1]! + z * normal[i + 2]!).toBeGreaterThan(0);
			seams++;
		}
		expect(seams).toBeGreaterThan(0);
		expect(Number.isFinite(edge)).toBe(true);
		return edge;
	}
	expect(front(1) - front(0)).toBeGreaterThan(0.003);
});

/** Whether something of it lies that way, farther out than the skin. */
function covers(
	{ at, index }: { at: Float32Array; index: ArrayLike<number> },
	[cx, cy, cz]: readonly [number, number, number],
	[x, y, z]: readonly [number, number, number],
	from: number,
) {
	for (let i = 0; i < index.length; i += 3) {
		const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
		const [ax, ay, az] = [at[a]! - cx, at[a + 1]! - cy, at[a + 2]! - cz];
		if (ax * x + ay * y + az * z < 0) continue;
		const [ex, ey, ez] = [
			at[b]! - cx - ax,
			at[b + 1]! - cy - ay,
			at[b + 2]! - cz - az,
		];
		const [fx, fy, fz] = [
			at[c]! - cx - ax,
			at[c + 1]! - cy - ay,
			at[c + 2]! - cz - az,
		];
		const [px, py, pz] = [y * fz - z * fy, z * fx - x * fz, x * fy - y * fx];
		const det = ex * px + ey * py + ez * pz;
		if (Math.abs(det) < 1e-12) continue;
		const u = -(ax * px + ay * py + az * pz) / det;
		if (u < 0 || u > 1) continue;
		const [qx, qy, qz] = [
			-(ay * ez - az * ey),
			-(az * ex - ax * ez),
			-(ax * ey - ay * ex),
		];
		const v = (x * qx + y * qy + z * qz) / det;
		if (v < 0 || u + v > 1) continue;
		if ((fx * qx + fy * qy + fz * qz) / det > from) return true;
	}
	return false;
}
