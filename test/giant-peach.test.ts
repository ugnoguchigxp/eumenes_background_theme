import { expect, test } from "bun:test";
import type { Mesh } from "../src/algorithms/mesh";
import { cross, dot, length, sub, type V } from "../src/algorithms/vector";
import { head, wrapped } from "../src/props/baby/shape";
import { createGiantPeach } from "../src/props/giant-peach";
import {
	cut,
	half,
	HOLLOW,
	INSIDE,
	laid,
	pulled,
	rolled,
} from "../src/props/giant-peach/halves";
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
const corners = (mesh: Mesh) =>
	Array.from({ length: mesh.position.length / 3 }, (_, i) => corner(mesh, i));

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

test("shut, it is the very shape that it was before it could be opened", () => {
	const sum = ({ position, normal, index }: Mesh) =>
		[position, normal, index]
			.map((it) =>
				Bun.hash(
					new Uint8Array(it.buffer, it.byteOffset, it.byteLength),
				).toString(36),
			)
			.join();
	expect([fruit(), ...leaves()].map(sum)).toEqual([
		"111f3vngru001,8gzr1gu98z75,vjr997gcna9i",
		"1yzid1k5sctqp,1vyvah3qlopki,1q4srriqqrnk7",
		"1yn1d96yfcdbt,3c9ddxoszxcmi,1q4srriqqrnk7",
	]);
	const peach = createGiantPeach();
	const shown = () => peach.object.children.map(({ visible }) => visible);
	expect(shown()).toEqual([true, false, false]);
	peach.opens!.set(0.4);
	expect(shown()).toEqual([false, true, true]);
	peach.opens!.set(0);
	expect(shown()).toEqual([true, false, false]);
	peach.dispose();
});

test.each([0.001, 0.3, 0.65, 1])(
	"open by %d, its halves lie on what it lay on, and neither is in the other",
	(much) => {
		for (const side of [1, -1] as const) {
			const lay = rolled(side, much);
			const places = [half(side), cut(side)]
				.flatMap(corners)
				.map((it) => laid(it, lay));
			expect(Math.min(...places.map(([, y]) => y))).toBeCloseTo(-BELOW, 5);
			expect(Math.min(...places.map(([x]) => side * x))).toBeGreaterThan(-1e-6);
		}
	},
);

test("the cut faces are sound, and look at one another before they roll apart", () => {
	for (const side of [1, -1] as const) {
		const mesh = cut(side);
		expect(mesh.position.every(Number.isFinite)).toBe(true);
		const places = corners(mesh);
		let [turned, flat] = [0, 0];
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
			if (dot(face, out) < -0.2 * length(face)) turned++;
			if (side * out[0] < -0.99) flat++;
		}
		expect(turned).toBeLessThan(mesh.index.length / 3 / 50);
		expect(flat).toBeGreaterThan(100);
	}
});

test("the hands that pull it apart lie on the skin, and go with the halves", () => {
	for (const much of [0, 0.4, 1])
		for (const side of [1, -1] as const) {
			const lay = rolled(side, much);
			const skin = corners(half(side)).map((it) => laid(it, lay));
			const { palm } = pulled(side, much);
			expect(Math.min(...skin.map((it) => length(sub(it, palm))))).toBeLessThan(
				0.012,
			);
		}
	expect(pulled(1, 1).palm[0]).toBeGreaterThan(pulled(1, 0).palm[0]);
	expect(pulled(-1, 1).palm[0]).toBeLessThan(pulled(-1, 0).palm[0]);
});

test("when it is open, the baby rests on the hollows, neither sunk in the flesh nor over it", () => {
	const places = [wrapped(), head()].flatMap(corners);
	const { wide, low, deep } = HOLLOW;
	let [sunk, gap] = [0, Infinity];
	for (const side of [1, -1] as const) {
		const lay = rolled(side, 1);
		const face = corners(cut(side)).map((it) => laid(it, lay));
		for (const [px, py, pz] of places) {
			const at: V = [px + INSIDE[0], py + INSIDE[1], pz + INSIDE[2]];
			for (const it of face) gap = Math.min(gap, length(sub(at, it)));
			// As the half has it, before it rolled.
			const [dx, dy] = [at[0] - lay.x, at[1] - lay.y];
			const [s, c] = [Math.sin(-lay.turn), Math.cos(-lay.turn)];
			const [x, y, z] = [dx * c - dy * s, dx * s + dy * c, at[2]];
			const hollow = Math.hypot(x / deep, (y - low) / wide, z / wide) - 1;
			const flesh = Math.min(
				side * x,
				hollow * Math.min(wide, deep),
				ACROSS / 2 - Math.hypot(x, y, z),
			);
			sunk = Math.max(sunk, flesh);
		}
	}
	expect(sunk).toBeLessThan(0.006);
	expect(gap).toBeLessThan(0.004);
});
