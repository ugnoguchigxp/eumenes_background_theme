import { expect, test } from "bun:test";
import type { Mesh } from "../src/algorithms/mesh";
import { cross, dot, length, sub, type V } from "../src/algorithms/vector";
import {
	ACROSS,
	BELOW,
	facing,
	fruit,
	grips,
	leaves,
	skin,
} from "../src/props/giant-peach/shape";

const corner = ({ position }: Mesh, i: number) =>
	Array.from(position.subarray(i * 3, i * 3 + 3)) as unknown as V;

test("the peach is as wide as it is said to be, and its skin faces outward", () => {
	const mesh = fruit();
	const xs = Array.from({ length: mesh.position.length / 3 }, (_, i) =>
		corner(mesh, i),
	);
	const widest = Math.max(...xs.map(([x, , z]) => 2 * Math.hypot(x, z)));
	expect(widest).toBeWithin(ACROSS * 0.97, ACROSS * 1.05);
	for (const down of [0.3, 1, 2, 2.8])
		for (const round of [0, 1.5, 3, 5])
			expect(dot(facing(down, round), skin(down, round))).toBeGreaterThan(0);
	expect(BELOW).toBeWithin(0.13, 0.17);
});

test("every shape of it is sound, and its corners go round as seen from outside", () => {
	for (const mesh of [fruit(), ...leaves()]) {
		expect(mesh.position.every(Number.isFinite)).toBe(true);
		let turned = 0;
		for (let i = 0; i < mesh.index.length; i += 3) {
			const [a, b, c] = [0, 1, 2].map((k) => mesh.index[i + k]!) as [
				number,
				number,
				number,
			];
			const face = cross(
				sub(corner(mesh, b), corner(mesh, a)),
				sub(corner(mesh, c), corner(mesh, a)),
			);
			const out = Array.from(
				mesh.normal.subarray(a * 3, a * 3 + 3),
			) as unknown as V;
			// (Slivers about the stalk may be a little askew.)
			if (dot(face, out) < -0.2 * length(face)) turned++;
		}
		expect(turned).toBe(0);
		expect(mesh.index.length / 3).toBeLessThan(7000);
	}
});

test("the hands lie on its skin, one on either side, and both press inward and up", () => {
	const { left, right } = grips;
	expect(left.palm[0]).toBeGreaterThan(0.1);
	expect(right.palm[0]).toBeLessThan(-0.1);
	const mesh = fruit(160, 240);
	for (const { palm, into } of [left, right]) {
		let nearest = Infinity;
		for (let i = 0; i < mesh.position.length / 3; i++)
			nearest = Math.min(nearest, length(sub(corner(mesh, i), palm)));
		expect(nearest).toBeLessThan(0.003);
		expect(dot(into, palm)).toBeLessThan(0);
		expect(into[1]).toBeGreaterThan(0.2);
	}
});
