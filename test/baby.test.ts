/** The baby who sleeps in the giant peach: a wrapped bundle that two hands hold. */
import { expect, test } from "bun:test";
import type { Mesh } from "../src/algorithms/mesh";
import { cross, dot, length, sub, type V } from "../src/algorithms/vector";
import { createBaby } from "../src/props/baby";
import {
	BELOW,
	grips,
	hair,
	head,
	hems,
	lines,
	wrapped,
} from "../src/props/baby/shape";
import { INSIDE } from "../src/props/giant-peach/halves";

const all = () => [wrapped(), ...hems(), head(), ...lines(), ...hair()];
const corners = ({ position }: Mesh) =>
	Array.from(
		{ length: position.length / 3 },
		(_, i) => Array.from(position.subarray(i * 3, i * 3 + 3)) as unknown as V,
	);

test("it is as long as a newborn, and lies on the lowest of it", () => {
	const places = all().flatMap(corners);
	const [xs, ys] = [0, 1].map((k) => places.map((it) => it[k]!));
	expect(Math.max(...xs!) - Math.min(...xs!)).toBeWithin(0.27, 0.36);
	expect(BELOW).toBeWithin(0.03, 0.09);
	expect(-Math.min(...ys!)).toBeCloseTo(BELOW, 3);
});

test("the cloth and the head are sound, and their corners go round as seen from outside", () => {
	for (const mesh of all())
		expect(mesh.position.every(Number.isFinite)).toBe(true);
	for (const mesh of [wrapped(), head()]) {
		const places = corners(mesh);
		let turned = 0;
		for (let i = 0; i < mesh.index.length; i += 3) {
			const [a, b, c] = [0, 1, 2].map((k) => mesh.index[i + k]!) as [
				number,
				number,
				number,
			];
			const face = cross(
				sub(places[b]!, places[a]!),
				sub(places[c]!, places[a]!),
			);
			const out = Array.from(
				mesh.normal.subarray(a * 3, a * 3 + 3),
			) as unknown as V;
			// (Slivers at the two ends may be a little askew.)
			if (dot(face, out) < -0.2 * length(face)) turned++;
		}
		expect(turned).toBeLessThan(mesh.index.length / 3 / 100);
	}
});

test("the hands are under it, one at either end, and hold it up", () => {
	const skin = corners(wrapped(160, 144));
	const { left, right } = grips;
	expect(left.palm[0]).toBeGreaterThan(0.05);
	expect(right.palm[0]).toBeLessThan(-0.05);
	for (const { palm, into } of [left, right]) {
		expect(Math.min(...skin.map((it) => length(sub(it, palm))))).toBeLessThan(
			0.004,
		);
		expect(into[1]).toBeGreaterThan(0.5);
	}
});

test("it is a thing that is held, not one that opens, and it lies low in the peach", () => {
	const baby = createBaby();
	expect(baby.opens).toBeUndefined();
	expect(baby.lies).toBe(BELOW);
	expect(baby.object.children.length).toBeGreaterThan(0);
	expect(INSIDE[1]).toBeLessThan(0);
	baby.dispose();
});
