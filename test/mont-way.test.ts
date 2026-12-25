import { expect, test } from "bun:test";
import { join } from "node:path";
import { Vector3, type BufferAttribute } from "three";
import { partOf } from "../src/themes/mont/environment";
import { readIsland, readMore, type Shape } from "../src/themes/mont/load";
import { createSight } from "../src/themes/mont/sight";
import { tideAt } from "../src/themes/mont/tide";
import { visitorsWay } from "../src/themes/mont/way";
import { overTheBay } from "../src/themes/mont/light";
import { atmosphere, inputsOf } from "../src/parts/climate/atmosphere";
import { defaultSceneryChoice } from "../src/parts/climate/choice";

const bytes = (name: string) =>
	Bun.file(
		join(import.meta.dir, `../src/themes/mont/assets/${name}.glb.gz`),
	).arrayBuffer();
const [island, street, rooms] = await Promise.all([
	bytes("island").then(readIsland),
	bytes("street").then(readMore),
	bytes("rooms").then(readMore),
]);
const { route, along } = island;
const sight = createSight(along);
const way = visitorsWay(route, 3, along);
/** The first places of its parts, to which one is led by hand. */
const partAt = (k: number) =>
	along.parts.findLast(([, first]) => first <= k)![0];

type Side = readonly [a: Vector3, b: Vector3, c: Vector3, group: string];
/** All that stands there, by the metre: what is found under a metre of the ground lies in one list. */
const net = new Map<string, Side[]>();
const cell = (x: number, z: number) => `${Math.floor(x)} ${Math.floor(z)}`;
const near = new Set(
	route.flatMap(([x, , z]) =>
		[-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => cell(x + i, z + j))),
	),
);
for (const { group, geometry, matrix } of [
	...island.shapes,
	...street,
	...rooms,
] satisfies Shape[]) {
	const at = geometry.getAttribute("position") as BufferAttribute;
	const from = new Vector3();
	const [x_, y_, z_] = [0, 1, 2].map(() => new Float64Array(at.count)) as [
		Float64Array,
		Float64Array,
		Float64Array,
	];
	for (let i = 0; i < at.count; i++) {
		from.fromBufferAttribute(at, i).applyMatrix4(matrix);
		[x_[i], y_[i], z_[i]] = [from.x, from.y, from.z];
	}
	const index = geometry.index!;
	for (let i = 0; i < index.count; i += 3) {
		const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
		const x0 = Math.min(x_[a]!, x_[b]!, x_[c]!);
		const x1 = Math.max(x_[a]!, x_[b]!, x_[c]!);
		const z0 = Math.min(z_[a]!, z_[b]!, z_[c]!);
		const z1 = Math.max(z_[a]!, z_[b]!, z_[c]!);
		if (x1 - x0 > 400) continue;
		let side: Side | undefined;
		for (let x = Math.floor(x0); x <= x1; x++)
			for (let z = Math.floor(z0); z <= z1; z++) {
				const name = cell(x, z);
				if (!near.has(name)) continue;
				side ??= [
					...([a, b, c].map((k) => new Vector3(x_[k], y_[k], z_[k])) as [
						Vector3,
						Vector3,
						Vector3,
					]),
					group,
				];
				const list = net.get(name);
				if (list) list.push(side);
				else net.set(name, [side]);
			}
	}
}
/** What stands within a metre of a place on the way as one passes it. */
function beside(k: number) {
	const [x, , z] = route[k]!;
	const { gone } = sight.groupsAt(k);
	const away = new Set(
		along.groups.filter((_, i) => Math.floor(gone / 2 ** i) % 2 === 1),
	);
	const found = new Set<Side>();
	for (const i of [-1, 0, 1])
		for (const j of [-1, 0, 1])
			for (const side of net.get(cell(x + i, z + j)) ?? [])
				if (!away.has(side[3])) found.add(side);
	return [...found];
}
/** The height of a side over a place, if it lies over or under it. */
function heightAt([a, b, c]: Side, x: number, z: number) {
	const twice = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
	if (Math.abs(twice) < 1e-7) return undefined;
	const u = ((x - a.x) * (c.z - a.z) - (z - a.z) * (c.x - a.x)) / twice;
	const v = ((b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x)) / twice;
	if (u < -1e-4 || v < -1e-4 || u + v > 1 + 1e-4) return undefined;
	return a.y + u * (b.y - a.y) + v * (c.y - a.y);
}
/** How far off a side is, seen from above, as far as it stands between two heights. */
function farOff(
	[a, b, c]: Side,
	x: number,
	z: number,
	low: number,
	high: number,
) {
	let bit = [a, b, c].map((p) => [p.x - x, p.y, p.z - z] as const);
	for (const [level, up] of [
		[low, 1],
		[high, -1],
	] as const)
		bit = bit.flatMap((p, i) => {
			const q = bit[(i + 1) % bit.length]!;
			const [s, t] = [(p[1] - level) * up, (q[1] - level) * up];
			const cut = s / (s - t || 1);
			const between = [
				p[0] + (q[0] - p[0]) * cut,
				level,
				p[2] + (q[2] - p[2]) * cut,
			] as const;
			if (s >= 0) return t >= 0 ? [p] : [p, between];
			return t >= 0 ? [between] : [];
		});
	let least = Infinity;
	bit.forEach(([px, , pz], i) => {
		const [qx, , qz] = bit[(i + 1) % bit.length]!;
		const [dx, dz] = [qx - px, qz - pz];
		const t = Math.max(
			0,
			Math.min(1, -(px * dx + pz * dz) / (dx * dx + dz * dz || 1)),
		);
		least = Math.min(least, Math.hypot(px + dx * t, pz + dz * t));
	});
	return least;
}
/** Places by the part of the way they are on, as they are said when some are wrong. */
const said = (wrong: number[]) => wrong.map((k) => `${partAt(k)} ${k}`);

test("the way goes over a floor that is nowhere broken, with room over one's head and beside one", () => {
	expect(route.length).toBeGreaterThan(1900);
	const [broken, low, narrow]: number[][] = [[], [], []] as never;
	for (let k = 5; k < route.length; k++) {
		const [x, y, z] = route[k]!;
		const sides = beside(k);
		const heights = sides
			.map((side) => heightAt(side, x, z))
			.filter((v) => v !== undefined);
		if (!heights.some((v) => Math.abs(v - y) < 0.36)) broken!.push(k);
		if (heights.some((v) => v > y + 0.4 && v < y + 2)) low!.push(k);
		// (The build looks for 35 centimetres; what is packed may be a centimetre or two off.)
		if (sides.some((side) => farOff(side, x, z, y + 0.6, y + 1.8) < 0.32))
			narrow!.push(k);
	}
	expect(said(broken!)).toEqual([]);
	expect(said(low!)).toEqual([]);
	expect(said(narrow!)).toEqual([]);
});

test("it goes through all of the abbey and round the town, and comes back to the gate", () => {
	expect(along.parts.map(([name]) => name)).toEqual([
		"bridge",
		"village",
		"stairs",
		"gate",
		"climb",
		"guards",
		"degrees",
		"house",
		"terrace",
		"porch",
		"nave",
		"choir",
		"link",
		"cloister",
		"threshold",
		"refectory",
		"down",
		"guests",
		"crypt",
		"martin",
		"ossuary",
		"stephen",
		"through",
		"promenade",
		"knights",
		"newel",
		"almonry",
		"cellar",
		"door",
		"gardens",
		"descent",
		"ramparts",
	]);
	const heights = route.map(([, y]) => y);
	expect(Math.max(...heights)).toBeWithin(79.5, 81);
	expect(Math.min(...heights)).toBeGreaterThan(5);
	const [x, y, z] = route.at(-1)!;
	expect(y).toBeLessThan(10);
	expect(Math.hypot(x - 20, z - 97)).toBeLessThan(12);
	for (const part of Object.values(partOf))
		expect(way.begins(part)).toBeLessThan(way.long);
	expect(way.begins(partOf.bridge)).toBe(0);
});

test("one goes slower on the stairs, and looks no further than the next turn", () => {
	for (let s = 0; s < way.long; s++) {
		const slow = way.slowAt!(s);
		expect(slow).toBeWithin(0.49, 1.001);
		expect(way.aheadAt(s, 9)).toBeWithin(1.5, 9.001);
	}
	expect(way.aheadAt(100, 9)).toBeCloseTo(9, 1);
	const newel = way.begins("newel") + 8;
	expect(way.aheadAt(newel, 9)).toBeLessThan(5);
	const middle = (part: string, on: number) =>
		way.slowAt!(way.begins(part) + on);
	expect(middle("bridge", 100)).toBe(1);
	expect(middle("newel", 10)).toBeCloseTo(0.5, 1);
	expect(middle("cloister", 20)).toBe(1);
});

test("in the dark rooms the eye makes more of the light, and by night of the lamps'", () => {
	const at = (part: string) =>
		along.parts.find(([name]) => name === part)![1] + 5;
	const usedAt = (place: number) => sight.used(place, 0.36, 0, 0, true);
	const day = (part: string) => usedAt(at(part));
	const night = (part: string) => sight.used(at(part), 0.23, 1, 0, true);
	expect(day("bridge")).toBeCloseTo(1, 0);
	expect(day("terrace")).toBeLessThan(1.6);
	// (Where there are lamps by day too, it needs less.)
	const inside = along.parts.filter(([name]) => along.roofed.includes(name));
	const [dark, much] = inside
		.map(([name]) => [name, day(name)] as const)
		.reduce((a, b) => (b[1] > a[1] ? b : a));
	expect(much).toBeGreaterThan(1.3);
	for (const part of ["nave", "guests", "crypt", "almonry"])
		for (const used of [day(part), night(part)])
			expect(used).toBeWithin(1, 7.01);
	// It takes a while, to the dark and back.
	const goes = (part: string, dt: number) =>
		sight.used(at(part), 0.36, 0, dt, false);
	const out = day("bridge");
	const soon = goes(dark, 0.2);
	expect(soon).toBeWithin(out, much);
	// (While what comes later is made ready no time goes by.)
	expect(goes(dark, 0)).toBe(soon);
	const { roof, day: open, lamps } = sight.about;
	expect(roof).toBe(1);
	expect(open + lamps).toBeWithin(0.01, 1);
	expect(goes(dark, 0.2)).toBeWithin(soon, much);
	expect(goes(dark, 30)).toBeCloseTo(much, 3);
	expect(goes("bridge", 0.2)).toBeWithin(out, much);
	expect(goes("bridge", 30)).toBeCloseTo(out, 3);
	expect(sight.roof(at("terrace"))).toBe(0);
	expect(sight.roof(at("crypt"))).toBe(1);
	expect([sight.shut(at("terrace")), sight.shut(at("crypt"))]).toEqual([
		false,
		true,
	]);
	expect(
		["bridge", "village", "crypt"].map((part) => sight.needs(at(part))),
	).toEqual([0, 1, 2]);
	// (Through the west doors the nave is seen before one is in it.)
	expect(sight.needs(at("terrace"))).toBe(2);
	expect(sight.groupsAt(at("crypt")).deep).toBe(true);
	expect(sight.groupsAt(at("nave")).deep).toBe(false);
});

test("the sea comes over the sands at the full moon and the new, twice in a day, and never into the gate", () => {
	const levels = (month: number, season = 1) =>
		Array.from({ length: 96 }, (_, k) =>
			tideAt(
				overTheBay(
					atmosphere({
						...inputsOf(new Date(2026, 5, 21, 12), defaultSceneryChoice),
						turn: (k / 96) * 2,
						month,
						season,
					}),
				),
			),
		);
	const lowest = Math.min(...route.map(([, y]) => y));
	for (const month of [0, 0.25, 0.5, 0.75]) {
		const all = levels(month);
		const high = Math.max(...all);
		expect(high).toBeLessThan(lowest);
		// The bay's sand lies between three metres and a half and five and a half.
		if (month === 0 || month === 0.5) expect(high).toBeGreaterThan(5.8);
		else expect(high).toBeLessThan(3.4);
		const over = all.map((v) => v > high - 1);
		expect(over.filter((v, k) => v && !over.at(k - 1)).length).toBe(2);
	}
});
