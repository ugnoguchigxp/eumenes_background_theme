import { expect, test } from "bun:test";
import { Box3 } from "three";
import {
	bridgeNames,
	bridgeOf,
	bridges,
	buildingsOf,
	crowdOf,
	groundAt,
	housesBeyond,
	laidOn,
	looksOf,
	MARK,
	outlines,
	platesOf,
	quaysOf,
	readCity,
	tanksOf,
	treesOf,
	type Mesh,
	type Outline,
} from "../src/algorithms/manhattan";
import { triangulated } from "../src/algorithms/triangles";
import { cityFile, createManhattan } from "../src/parts/manhattan/three";

const bytes = await Bun.file(cityFile.pathname).bytes();
const city = readCity(bytes);
const looks = looksOf(city, 1);
const highOf = (own: (typeof city.buildings)[number]) =>
	Math.max(...own.roofs.map(({ top }) => top));

const holds = (rings: readonly ArrayLike<number>[], x: number, z: number) => {
	let within = false;
	for (const ring of rings)
		for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2)
			if (
				ring[i + 1]! > z !== ring[j + 1]! > z &&
				x <
					((ring[j]! - ring[i]!) * (z - ring[i + 1]!)) /
						(ring[j + 1]! - ring[i + 1]!) +
						ring[i]!
			)
				within = !within;
	return within;
};
const isIn = (outlines: Outline[], x: number, z: number) =>
	outlines.some((rings) => holds(rings, x, z));
const areaOf = (ring: ArrayLike<number>) => {
	let sum = 0;
	for (let i = 0; i < ring.length; i += 2) {
		const k = (i + 2) % ring.length;
		sum += ring[i]! * ring[k + 1]! - ring[k]! * ring[i + 1]!;
	}
	return Math.abs(sum / 2);
};
/** Every corner is one of the shape's, every number is one, and each triangle goes round as seen from where its light comes. */
function faultsOf({ position, normal, index }: Mesh) {
	const faults = { astray: 0, turned: 0, broken: 0 };
	for (const v of position) if (!Number.isFinite(v)) faults.broken++;
	for (let t = 0; t < index.length; t += 3) {
		const [a, b, c] = [index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3];
		if (Math.max(a, b, c) >= position.length) {
			faults.astray++;
			continue;
		}
		const side = (p: number, k: number) => position[p + k]! - position[a + k]!;
		const [ux, uy, uz] = [side(b, 0), side(b, 1), side(b, 2)];
		const [vx, vy, vz] = [side(c, 0), side(c, 1), side(c, 2)];
		const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
		const long = Math.hypot(...n);
		// (Slivers lean as rounding will have it.)
		if (long < 0.02) continue;
		const to = n.reduce((sum, v, k) => sum + v * normal[a + k]!, 0) / long;
		if (to < 0.2) faults.turned++;
	}
	return faults;
}
const sound = { astray: 0, turned: 0, broken: 0 };

test("the file holds the whole island, with what everyone knows of it where it is", () => {
	expect(city.buildings.length).toBeGreaterThan(45_000);
	const land = city.shores.reduce((sum, [outer]) => sum + areaOf(outer!), 0);
	// Manhattan and its islands are 59.1 square kilometres of land.
	expect(land / 1e6).toBeCloseTo(59.1, 0);
	/** The highest near a place, over the ground. It is given in degrees, and laid flat in a plainer way than the file's maker does. */
	const near = (north: number, east: number) => {
		const up = (north - 40.76806) * 111_050;
		const right = (east + 73.98192) * 84_440;
		const turn = (28.9 * Math.PI) / 180;
		const x = right * Math.cos(turn) - up * Math.sin(turn);
		const z = -right * Math.sin(turn) - up * Math.cos(turn);
		return Math.max(
			...city.buildings
				.filter(({ roofs }) => {
					const at = roofs[0]!.from * 2;
					const { place } = city.corners;
					return Math.hypot(place[at]! - x, place[at + 1]! - z) < 90;
				})
				.map(highOf),
		);
	};
	// The Empire State Building with its mast, One World Trade Center with its own, and 432 Park Avenue, finished in 2015.
	expect(near(40.74844, -73.98566)).toBeWithin(380, 445);
	expect(near(40.71274, -74.01338)).toBeWithin(525, 545);
	expect(near(40.76165, -73.97183)).toBeWithin(420, 432);
	for (const { year, ground, roofs } of city.buildings) {
		expect(year === 0 || (year > 1600 && year <= 2016)).toBe(true);
		expect(Number.isFinite(ground) && roofs.length > 0).toBe(true);
	}
	// It is flat at the Battery and hilly in Washington Heights.
	expect(groundAt(city.relief, 1020, 7800)).toBeLessThan(8);
	expect(Math.max(...city.relief.height)).toBeWithin(60, 85);
});

test("a file that is none, or not whole, is told of", () => {
	expect(() => readCity(Uint8Array.of(1, 2, 3))).toThrow("no file of the city");
	expect(() => readCity(bytes.subarray(0, bytes.length - 9))).toThrow(
		"ends too soon",
	);
	expect(() => readCity(Uint8Array.from([...bytes, 0]))).toThrow(
		"past its end",
	);
});

/** A city of one house, three corners and no land, as its file has it. */
const small = (own: { total?: number; kind?: number; roofs?: number } = {}) => {
	const { total = 3, kind = 4, roofs = 1 } = own;
	const count = (v: number): number[] =>
		v < 128 ? [v] : [(v % 128) + 128, ...count(Math.floor(v / 128))];
	const signed = (v: number) => count(v < 0 ? -v * 2 - 1 : v * 2);
	return Uint8Array.from([
		...count(MARK),
		...[-20, -20].flatMap(signed),
		...[40, 2, 2].flatMap(count),
		...[30, 0, 0, 0].flatMap(signed),
		...outlines.map(() => 0),
		...[total, 1].flatMap(count),
		...signed(30),
		...count(1931),
		kind,
		...[9, roofs, 6, 300, 0].flatMap(count),
		...[0, 0, 100, 0, 0, 100].flatMap(signed),
		1 + 2 * 3,
	]);
};
test("a house is read as it was written, and one that makes no sense is told of", () => {
	const own = readCity(small());
	expect(own.buildings).toHaveLength(1);
	expect(own.buildings[0]).toMatchObject({
		year: 1931,
		kind: "office",
		floors: 9,
		roofs: [{ from: 0, count: 3, top: 30, base: 0, level: true }],
	});
	expect(own.buildings[0]!.ground).toBeCloseTo(3, 6);
	expect([...own.corners.place]).toEqual([0, 0, 10, 0, 10, 10]);
	expect([...own.corners.face]).toEqual([1, 2, 0]);
	expect(() => readCity(small({ total: 2 }))).toThrow("too many");
	expect(() => readCity(small({ total: 9 }))).toThrow("belong to no roof");
	expect(() => readCity(small({ kind: 200 }))).toThrow("no known kind");
	expect(() => readCity(small({ roofs: 0 }))).toThrow("without a roof");
});

test("an outline with holes is cut into triangles that cover it and no more", () => {
	const square = (x: number, z: number, r: number) => [
		x - r,
		z - r,
		x + r,
		z - r,
		x + r,
		z + r,
		x - r,
		z + r,
	];
	const star = Array.from({ length: 24 }, (_, i) => {
		const r = i % 2 ? 40 : 90;
		return [Math.sin(i * 0.2618) * r, Math.cos(i * 0.2618) * r];
	}).flat();
	for (const rings of [
		[square(0, 0, 10)],
		[star],
		[square(0, 0, 50), square(-20, 5, 8), square(20, 5, 8), square(0, -30, 9)],
		[star, square(0, 0, 12), square(24, 3, 5)],
	]) {
		const all = rings.flat();
		const cuts = triangulated(rings);
		let covered = 0;
		for (let t = 0; t < cuts.length; t += 3)
			covered += areaOf(
				[0, 1, 2].flatMap((k) => [
					all[cuts[t + k]! * 2]!,
					all[cuts[t + k]! * 2 + 1]!,
				]),
			);
		const [outer, ...holes] = rings;
		expect(covered).toBeCloseTo(
			areaOf(outer!) - holes.reduce((sum, hole) => sum + areaOf(hole), 0),
			3,
		);
	}
});

test("every building has a sound shape, up to its own height", () => {
	const top = new Float32Array(city.buildings.length);
	for (const mesh of buildingsOf(city, looks)) {
		expect(faultsOf(mesh)).toEqual(sound);
		const own = mesh.extra.own!.data;
		own.forEach((at, i) => {
			top[at] = Math.max(top[at]!, mesh.position[i * 3 + 1]!);
		});
	}
	city.buildings.forEach((building, at) => {
		expect(
			Math.abs(top[at]! - building.ground - highOf(building)),
		).toBeLessThan(0.02);
	});
}, 60_000);

test("what lies on the ground lies right on it, and covers what it did when flat", () => {
	const some = { roads: city.roads.slice(0, 900), parks: city.parks };
	for (const outlines of [some.roads, some.parks]) {
		const mesh = laidOn(city.relief, outlines);
		expect(faultsOf(mesh)).toEqual(sound);
		const { position, index } = mesh;
		let flat = 0;
		for (let t = 0; t < index.length; t += 3)
			flat += areaOf(
				[0, 1, 2].flatMap((k) => [
					position[index[t + k]! * 3]!,
					position[index[t + k]! * 3 + 2]!,
				]),
			);
		const whole = outlines.reduce(
			(sum, [outer, ...holes]) =>
				sum +
				areaOf(outer!) -
				holes.reduce((less, hole) => less + areaOf(hole), 0),
			0,
		);
		expect(Math.abs(flat / whole - 1)).toBeLessThan(0.002);
		for (let i = 0; i < position.length; i += 300) {
			const at = i - (i % 3);
			const [x, y, z] = [position[at]!, position[at + 1]!, position[at + 2]!];
			expect(Math.abs(y - groundAt(city.relief, x, z))).toBeLessThan(0.01);
		}
	}
	expect(faultsOf(quaysOf(city.relief, city.shores))).toEqual(sound);
	expect(faultsOf(platesOf(city.relief, city.decks, 8))).toEqual(sound);
});

test("a building looks as its years, its use and its height have it, and always the same", () => {
	expect(looksOf(city, 1)).toEqual(looks);
	expect(looksOf(city, 2)).not.toEqual(looks);
	const brick = ["redbrick", "buffbrick", "brownstone"];
	city.buildings.forEach((building, at) => {
		const { wall, glass, wide, from, to, storey, bay } = looks[at]!;
		const high = highOf(building);
		// (Before the war there were some of brick up to 170 metres.)
		if (high >= 170) expect(brick).not.toContain(wall);
		if (building.year && building.year < 1946)
			expect(["dark", "grey"]).toContain(glass);
		expect(wide > 0 && wide < 1 && from > 0 && from < to && to <= 1).toBe(true);
		expect(storey).toBeWithin(2.6, 5.5);
		expect(bay).toBeWithin(1, 4);
	});
});

test("trees stand in parks, not in roads, water or houses", () => {
	const trees = treesOf(city, 1);
	expect(trees.length).toBeWithin(30_000, 90_000);
	const some = trees.filter((_, i) => i % 400 === 0);
	// (Squares of 4 metres are told apart, and a tree stands anywhere in its own.)
	const wrong = some.filter(
		({ x, z }) =>
			!isIn(city.parks, x, z) ||
			isIn(city.waters, x, z) ||
			isIn(city.roads, x, z),
	);
	expect(wrong.length).toBeLessThan(some.length * 0.15);
	expect(treesOf(city, 1)).toEqual(trees);
});

test("water tanks stand on roofs", () => {
	const tanks = tanksOf(city, 1);
	expect(tanks.length).toBeGreaterThan(2000);
	const [some, tops] = [tanks.filter((_, i) => i % 40 === 0), city.buildings];
	for (const { x, y, z, wide } of some) {
		expect(wide).toBeWithin(2, 6);
		// Under it is a level roof, as high as it stands and no more than 9 metres below the highest of its house.
		const own = tops.some(
			(building) =>
				highOf(building) >= 20 &&
				building.roofs.some(
					({ from, count, top, level }) =>
						level &&
						Math.abs(building.ground + top - y) < 0.01 &&
						top > highOf(building) - 9 &&
						holds(
							[city.corners.place.subarray(from * 2, (from + count) * 2)],
							x,
							z,
						),
				),
		);
		expect(own).toBe(true);
	}
});

test("houses on the other shores stand on their land alone", () => {
	const houses = housesBeyond(city, 1).filter((_, i) => i % 300 === 0);
	expect(houses.length).toBeGreaterThan(50);
	for (const { x, z } of houses) expect(isIn(city.shores, x, z)).toBe(false);
	// (The shore is known to 20 metres there: a few stand over its edge.)
	const wet = houses.filter(
		({ x, z }) => !isIn(city.beyond, x, z) || isIn(city.inlets, x, z),
	);
	expect(wet.length).toBeLessThan(houses.length * 0.02);
});

test("how high the houses stand round about is told as their roofs have it", () => {
	const crowd = crowdOf(city);
	const { place } = city.corners;
	/** The mean over a square of 400 metres: as it is told, and as counted roof by roof. */
	const means = (x: number, z: number) => {
		const roofs = city.buildings
			.flatMap((own) => own.roofs)
			.map(({ from, count, top }) => ({
				top,
				ring: place.subarray(from * 2, (from + count) * 2),
			}))
			.filter(({ ring }) => Math.hypot(ring[0]! - x, ring[1]! - z) < 700);
		let [told, counted] = [0, 0];
		for (let i = 0; i < 1600; i++) {
			const at = [x + (i % 40) * 10 - 200, z + Math.floor(i / 40) * 10 - 200];
			told += groundAt(crowd, at[0]!, at[1]!) / 1600;
			let top = 0;
			for (const roof of roofs)
				if (roof.top > top && holds([roof.ring], at[0]!, at[1]!))
					top = roof.top;
			counted += top / 1600;
		}
		return { told, counted };
	};
	const midtown = means(900, 900);
	expect(midtown.counted).toBeGreaterThan(25);
	expect(midtown.told / midtown.counted).toBeWithin(0.88, 1.12);
	const park = means(200, -1500);
	expect(Math.max(park.told, park.counted)).toBeLessThan(3);
});

test("the bridges reach from shore to shore, high over the water", () => {
	const ground = (x: number, z: number) => groundAt(city.relief, x, z);
	for (const name of bridgeNames) {
		const own = bridges[name];
		const mesh = bridgeOf(own, ground);
		expect(faultsOf(mesh)).toEqual(sound);
		expect(isIn(city.shores, ...own.from)).toBe(true);
		let [top, low] = [0, Infinity];
		const long = Math.hypot(own.to[0] - own.from[0], own.to[1] - own.from[1]);
		const { position } = mesh;
		const stuff = mesh.extra.stuff!.data;
		for (let i = 0; i < stuff.length; i++) {
			const [x, y, z] = position.subarray(i * 3, i * 3 + 3) as unknown as [
				number,
				number,
				number,
			];
			top = Math.max(top, y);
			const s =
				((x - own.from[0]) * (own.to[0] - own.from[0]) +
					(z - own.from[1]) * (own.to[1] - own.from[1])) /
				long;
			// The road between the towers.
			if (!stuff[i] && s > own.towers[0]! && s < own.towers.at(-1)!)
				low = Math.min(low, y);
		}
		expect(top).toBeWithin(own.high - 1, own.high + 8);
		expect(low).toBeGreaterThan(38);
	}
});

test("the island as three.js draws it can be let go of again", () => {
	const island = createManhattan(bytes);
	expect(island.group.children.length).toBeGreaterThan(80);
	expect(island.groundAt(0, 0)).toBeWithin(18, 30);
	// The sea, the land beyond and its waters are drawn first, and lie lower than any shore of the island.
	const first = island.group.children.filter((own) => own.renderOrder < 0);
	expect(first.map((own) => own.renderOrder)).toEqual([-3, -2, -1]);
	const under = Math.max(
		...first.map((own) => new Box3().setFromObject(own).max.y),
	);
	let lowest = Infinity;
	for (const [outer] of city.shores)
		for (let i = 0; i < outer!.length; i += 2)
			lowest = Math.min(lowest, island.groundAt(outer![i]!, outer![i + 1]!));
	expect(lowest).toBeGreaterThan(under + 0.3);
	let freed = 0;
	let drawn = 0;
	const seen = new Set<unknown>();
	island.group.traverse((own) => {
		const geometry = (own as { geometry?: { addEventListener: Function } })
			.geometry;
		if (!geometry || seen.has(geometry)) return;
		seen.add(geometry);
		drawn++;
		geometry.addEventListener("dispose", () => freed++);
	});
	island.dispose();
	expect(freed).toBeGreaterThanOrEqual(drawn);
}, 60_000);
