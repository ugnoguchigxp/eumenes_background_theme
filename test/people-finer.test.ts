import { expect, test } from "bun:test";
import { finer } from "../scripts/people/finer";
import type { Model } from "../scripts/people/model";
import { model } from "./people.fixture";

/** Edges that only one face has, where the corners at one place count as one. */
function open({ parts, same }: Model) {
	const faces = new Map<string, number>();
	for (let i = 0; i < parts.skin.length; i += 3)
		for (let k = 0; k < 3; k++) {
			const [a, b] = [parts.skin[i + k]!, parts.skin[i + ((k + 1) % 3)]!].map(
				(v) => same[v]!,
			) as [number, number];
			const name = `${Math.min(a, b)},${Math.max(a, b)}`;
			faces.set(name, (faces.get(name) ?? 0) + 1);
		}
	return [...faces.values()].filter((n) => n === 1).length;
}

const more = finer(model);

test("halving the edges of the head opens no crack in the skin", () => {
	expect(more.corners).toBeGreaterThan(model.corners);
	expect(open(more)).toBe(open(model));
});

test("every list that goes by corners has grown with them, and the body's come after the head's", () => {
	const { corners } = more;
	expect(more.at.length).toBe(corners * 3);
	expect(more.uv.length).toBe(corners * 2);
	expect(more.same.length).toBe(corners);
	expect(more.bones.of.length).toBe(corners * 4);
	for (const ways of [more.face, more.body, more.moods])
		expect(ways.by.length).toBe(ways.count * ways.corners * 3);
	expect(more.corners - more.head).toBe(model.corners - model.head);
	const last = (m: Model) => [...m.at.subarray(m.head * 3)];
	expect(last(more)).toEqual(last(model));
	expect(Math.max(...more.parts.skin)).toBeLessThan(corners);
});

test("corners at one place stay together, and each hangs wholly on its bones", () => {
	for (let v = 0; v < more.corners; v++) {
		const one = more.same[v]!;
		const far = Math.hypot(
			...[0, 1, 2].map((k) => more.at[v * 3 + k]! - more.at[one * 3 + k]!),
		);
		if (far > 1e-5) throw new Error(`corner ${v} is ${far} m from its twin`);
		const hold = more.bones.hold.subarray(v * 4, v * 4 + 4);
		expect(hold.reduce((sum, w) => sum + w, 0)).toBe(255);
	}
});
