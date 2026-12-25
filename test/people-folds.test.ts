import { beforeAll, expect, test } from "bun:test";
import { bodyDials } from "../scripts/people/dials";
import { type Made } from "../scripts/people/person";
import { all, middling, model, stirred } from "./people.fixture";

/** Pairs of neighbouring faces of the whole body that lie flat on each other and did not before, in square millimetres:
 * in the armpits and the crotch, where skin does crease, all over the rest, and the largest there. */
function folded(made: Made, flat: Made) {
	const skin = model.parts.skin;
	const normal = (at: Float32Array, i: number) => {
		const [a, b, c] = [0, 1, 2].map((k) => skin[i + k]! * 3) as [
			number,
			number,
			number,
		];
		const e = [0, 1, 2].map((k) => (at[b + k]! - at[a + k]!) * 1000);
		const f = [0, 1, 2].map((k) => (at[c + k]! - at[a + k]!) * 1000);
		return [0, 1, 2].map(
			(k) =>
				e[(k + 1) % 3]! * f[(k + 2) % 3]! - e[(k + 2) % 3]! * f[(k + 1) % 3]!,
		);
	};
	/** Whether a face is no longer of the shape it had. */
	const changed = (i: number) => {
		const [a, b, c] = [skin[i]! * 3, skin[i + 1]! * 3, skin[i + 2]! * 3];
		for (let n = 0; n < 3; n++)
			if (
				Math.abs(
					made.at[b! + n]! -
						made.at[a! + n]! -
						flat.at[b! + n]! +
						flat.at[a! + n]!,
				) > 2e-4 ||
				Math.abs(
					made.at[c! + n]! -
						made.at[a! + n]! -
						flat.at[c! + n]! +
						flat.at[a! + n]!,
				) > 2e-4
			)
				return true;
		return false;
	};
	const between = (at: Float32Array, i: number, k: number) => {
		const [p, q] = [normal(at, i), normal(at, k)];
		const [a, b] = [Math.hypot(...p), Math.hypot(...q)];
		return {
			dot: p.reduce((s, n, j) => s + n * q[j]!, 0) / (a * b || 1),
			small: Math.min(a, b) / 2,
		};
	};
	const sum = { creases: 0, rest: 0, largest: 0 };
	for (const [i, k] of edges) {
		// Most pairs lie as they did: a look at two corners is enough to pass them by.
		if (!changed(i) && !changed(k)) continue;
		const now = between(made.at, i, k);
		if (now.dot >= -0.5 || between(flat.at, i, k).dot <= 0.2) continue;
		const v = skin[i]! * 3;
		const [x, y] = [Math.abs(model.at[v]!), model.at[v + 1]!];
		if (
			(x > 0.1 && x < 0.26 && y > 1.2 && y < 1.4) ||
			(x < 0.06 && y > 0.72 && y < 0.92)
		)
			sum.creases += now.small;
		else {
			sum.rest += now.small;
			sum.largest = Math.max(sum.largest, now.small);
		}
	}
	return sum;
}
let edges: [number, number][] = [];
beforeAll(() => {
	const skin = model.parts.skin;
	const first = new Map<string, number>();
	for (let i = 0; i < skin.length; i += 3) {
		if (model.zones[skin[i]! * 3 + 2]) continue;
		for (let k = 0; k < 3; k++) {
			const [a, b] = [skin[i + k]!, skin[i + ((k + 1) % 3)]!].map(
				(v) => model.same[v]!,
			) as [number, number];
			const name = `${Math.min(a, b)},${Math.max(a, b)}`;
			const other = first.get(name);
			if (other === undefined) first.set(name, i);
			else edges.push([other, i]);
		}
	}
});

test("every dial of the body does something, and at its end does not fold the skin where it would be seen", () => {
	const flat = middling();
	const bad = all(bodyDials).flatMap(({ name, low, high }) =>
		[low, high].flatMap((much) => {
			const made = middling({ body: { [name]: much } });
			expect(stirred(made, flat)).toBeGreaterThan(0.8);
			const { creases, rest, largest } = folded(made, flat);
			// Armpits fold anyway as soon as the arms hang down. The rest is out of some two square metres;
			// four millimetres by four is the largest single spot.
			// The head has finer faces than the body, so that one crease of the jaw counts several times.
			return creases > 320 || rest > 155 || largest > 16
				? [
						`${name} ${much}: ${[creases, rest, largest].map((n) => n.toFixed(0))} mm²`,
					]
				: [];
		}),
	);
	expect(bad).toEqual([]);
}, 30_000);
