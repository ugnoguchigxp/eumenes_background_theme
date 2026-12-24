import { expect, test } from "bun:test";
import {
	furrowTable,
	height,
	lookAt,
	paleOn,
	SHEETS,
	sunAt,
	table,
} from "../src/parts/garden/furrows";
import {
	FAR,
	fromIslands,
	fromRings,
	mossHigh,
	mound,
	sheetOf,
	toFoot,
} from "../src/parts/garden/islands";
import {
	court,
	type Place,
	placeAt,
	rake,
	veranda,
} from "../src/parts/garden/kinds";
import { composed, looks } from "../src/parts/garden/compose";
import { posts, verandaOf, wallsOf } from "../src/parts/garden/built";
import {
	arranged,
	between,
	type Count,
	faultsOf,
	inRow,
	longest,
	lopsided,
	offLine,
	stonesOf,
	sunkIn,
} from "../src/parts/garden/stones";
import { loadGarden } from "../src/parts/garden/load";
import { bedsOf, stepOf, type Thing } from "../src/parts/garden/models";
import { thingsGeometry } from "../src/parts/garden/things";
import { cross, dot, length, sub, unit, type V } from "../src/parts/vector";
import { trainedPine } from "../src/parts/trees/conifers";
import { trained } from "../src/parts/trees/trained";
import { createSceneGarden } from "../src/parts/garden/three";
import { type Mesh, Scene, type ShaderMaterial } from "three";
import { flickering, joined, met } from "./joinery";

const seeds = Array.from({ length: 24 }, (_, seed) => seed);
const counts: readonly Count[] = [5, 2, 3, 2];
const straight = placeAt([0, 0, 0], -Math.PI / 2);

/** The light one sees on furrows, by following so many rays each to where it meets them and on towards the sun. */
function followed(look: number, sun: number, rays: number) {
	const high = (x: number) => height(x / rake.apart);
	const step = rake.apart / 1600;
	return Array.from({ length: rays }, (_, k) => {
		let x = (k / rays) * rake.apart;
		let y = 0;
		while (y > high(x)) {
			x += step;
			y -= step * look;
		}
		const slope = (high(x + 1e-5) - high(x - 1e-5)) / 2e-5;
		const lit = Math.max(0, 1 - slope * sun) / Math.hypot(1, slope);
		const way = Math.sign(sun) * step;
		for (
			let [there, up] = [x + way, high(x) + Math.abs(sun ? step / sun : 1)];
			up < 0;
			there += way, up += Math.abs(step / sun)
		)
			if (high(there) > up + 1e-6) return 0;
		return lit * paleOn(x / rake.apart);
	});
}

test("the raked sand stands no steeper than sand can, in ridges narrower than its troughs", () => {
	expect(height(0)).toBeCloseTo(0, 9);
	expect(height(0.5)).toBeCloseTo(-rake.deep, 9);
	let steepest = 0;
	let ridges = 0;
	for (let k = 0; k < 1000; k++) {
		expect(height(k / 1000)).toBeCloseTo(height(3 - k / 1000), 9);
		const climbs = (height((k + 1) / 1000) - height(k / 1000)) * 1000;
		steepest = Math.max(steepest, Math.abs(climbs) / rake.apart);
		if (height(k / 1000) > -rake.deep / 2) ridges++;
	}
	// (Damp sand holds at some 35 degrees.)
	expect(Math.atan(steepest)).toBeLessThan((36 * Math.PI) / 180);
	expect(ridges).toBeLessThan(500);
});

test("the furrows' light is what rays find, on the whole and wave by wave", () => {
	const data = furrowTable();
	const { suns, looks, waves } = table;
	expect(data.length).toBe(suns * looks * 4 * SHEETS);
	// It is the same for every court.
	expect(furrowTable()).toBe(data);
	for (const i of [3, 12, 20, 26, 33, 44])
		for (const j of [2, 9, 18, 29]) {
			const light = followed(
				lookAt((j + 0.5) / looks),
				sunAt((i + 0.5) / suns),
				640,
			);
			const at = (j * suns + i) * 4;
			const mean = light.reduce((sum, v) => sum + v, 0) / light.length;
			expect(Math.abs(data[at]! - mean)).toBeLessThan(0.02 + 0.02 * mean);
			// The first and strongest wave stands where it should, a little less than in full.
			let [c, s] = [0, 0];
			light.forEach((v, k) => {
				const turn = (2 * Math.PI * k) / light.length;
				c += (2 * v * Math.cos(turn)) / light.length;
				s += (2 * v * Math.sin(turn)) / light.length;
			});
			const calm = Math.sin(Math.PI / (waves + 1)) / (Math.PI / (waves + 1));
			const sheet = suns * looks * 4;
			const near = 0.025 + 0.03 * Math.max(mean, Math.hypot(c, s));
			expect(Math.abs(data[sheet + at]! - c * calm)).toBeLessThan(near);
			expect(Math.abs(data[sheet * 2 + at]! - s * calm)).toBeLessThan(near);
			// So does the last one: its cosine and its sine are the last sheet's second and fourth.
			let [last, first] = [0, 0];
			light.forEach((v, k) => {
				const turn = (2 * Math.PI * k * waves) / light.length;
				last += (2 * v * Math.cos(turn)) / light.length;
				first += (2 * v * Math.sin(turn)) / light.length;
			});
			const less =
				Math.sin((Math.PI * waves) / (waves + 1)) /
				((Math.PI * waves) / (waves + 1));
			expect(Math.abs(data[sheet * 3 + at + 1]! - last * less)).toBeLessThan(
				near,
			);
			expect(Math.abs(data[sheet * 3 + at + 3]! - first * less)).toBeLessThan(
				near,
			);
		}
});

test("from the veranda the furrows are told apart however the sun stands, at noon and from behind one too", () => {
	const data = furrowTable();
	const { suns, looks } = table;
	const sheet = suns * looks * 4;
	// (Looked at along the sand, only its ridges are seen: from the veranda one looks down steeper than so.)
	const down = Array.from({ length: looks }, (_, j) => j).filter(
		(j) => lookAt((j + 0.5) / looks) > 0.2,
	);
	expect(down.length).toBeGreaterThan(looks / 2);
	for (const j of down)
		for (let i = 0; i < suns; i++) {
			const at = (j * suns + i) * 4;
			const wave = Math.hypot(data[sheet + at]!, data[sheet * 2 + at]!);
			expect(wave).toBeGreaterThan(0.07 * data[at]!);
		}
});

test("groups stand apart, no three in a row, unlike on either side, and all within the sand; in a group none stands in another", () => {
	// (Of the first thousand, 26 and 687 were hard to lay.)
	for (const seed of [...seeds, 26, 687, 7001, 90_210]) {
		const groups = arranged(seed, counts, { tree: true });
		expect(groups.map(({ stones }) => stones.length)).toEqual([...counts, 1]);
		expect(groups.filter(({ tree }) => tree).length).toBe(1);
		expect(faultsOf(groups)).toBe(0);
		for (const { stones } of groups) {
			expect(sunkIn(stones)).toBe(0);
			expect(inRow(stones)).toBe(0);
		}
		expect(lopsided(groups)).toBeGreaterThan(1);
		groups.forEach((a, i) =>
			groups.slice(i + 1).forEach((b, j) => {
				expect(between(a, b)).toBeGreaterThan(
					Math.max(...[...a.stones, ...b.stones].map(longest)),
				);
				for (const c of groups.slice(i + j + 2))
					expect(offLine(a, b, c)).toBeGreaterThan(0.5);
			}),
		);
		const rings = rake.apart * rake.rings;
		for (const { right, away, wide } of groups.flatMap((g) => g.stones)) {
			expect(Math.abs(right) + wide / 2 + rings).toBeLessThan(court.side);
			expect(away - wide / 2 - rings).toBeGreaterThan(court.sand[0]);
			expect(away + wide / 2 + rings).toBeLessThan(court.sand[1]);
		}
		expect(arranged(seed, counts, { tree: true })).toEqual(groups);
	}
});

test("a court takes as many groups as are asked for: none, one of each size, or the seven, five, three, two, two of old", () => {
	expect(arranged(3, [])).toEqual([]);
	expect(faultsOf([])).toBe(0);
	expect(arranged(3, [], { tree: true }).length).toBe(1);
	for (const count of [2, 3, 5, 7] as const) {
		const [group] = arranged(3, [count]);
		expect(group!.stones.length).toBe(count);
		expect(sunkIn(group!.stones)).toBe(0);
		expect(inRow(group!.stones)).toBe(0);
	}
	const fifteen = arranged(3, [7, 5, 3, 2, 2]);
	expect(fifteen.flatMap(({ stones }) => stones).length).toBe(19);
	// (So many hardly find room: what is amiss is a hand's breadth.)
	expect(faultsOf(fifteen)).toBeLessThan(0.35);
});

test("the way one comes by, the highest group is met first", () => {
	for (const from of [-1, 1] as const) {
		const mean = [0, 0];
		for (const seed of seeds)
			arranged(seed, counts, { from }).forEach(({ right }, i, { length }) => {
				if (i === 0) mean[0]! += right / seeds.length;
				if (i === length - 1) mean[1]! += right / seeds.length;
			});
		expect(Math.sign(mean[0]!)).toBe(from);
		expect(Math.sign(mean[1]!)).toBe(-from);
	}
});

test("in a group each stone is about half as high as the one before, mostly to the right and clockwise", () => {
	const threes = Array.from(
		{ length: 400 },
		(_, seed) => arranged(seed, [3])[0]!.stones,
	);
	for (const [first, second, third] of threes) {
		expect(second!.high / first!.high).toBeCloseTo(0.5, 5);
		expect(third!.high / first!.high).toBeCloseTo(0.25, 5);
		expect(second!.away).toBeLessThan(first!.away);
	}
	const share = (of: (stones: (typeof threes)[number]) => boolean) =>
		threes.filter(of).length / threes.length;
	expect(share(([a, b]) => b!.right > a!.right)).toBeCloseTo(0.71, 1);
	// Seen from above, `away` upwards, clockwise is a turn to the right.
	expect(
		share(
			([a, b, c]) =>
				(b!.right - a!.right) * (c!.away - a!.away) -
					(b!.away - a!.away) * (c!.right - a!.right) <
				0,
		),
	).toBeCloseTo(0.82, 1);
});

const shapes = await loadGarden();

test("the stones are as large as they are asked to be, and stand in the sand, on the moss", () => {
	for (const seed of seeds.slice(0, 6)) {
		const groups = arranged(seed, counts);
		const stones = groups.flatMap((g) => g.stones);
		const things = stonesOf(groups, straight);
		things.forEach((thing, i) => {
			const geometry = thingsGeometry([thing], shapes);
			const own = geometry.getAttribute("position");
			const points = Array.from({ length: own.count }, (_, k): V => [
				own.getX(k),
				own.getY(k),
				own.getZ(k),
			]);
			const { high, right, away, wide } = stones[i]!;
			const top = Math.max(...points.map(([, y]) => y));
			expect(Math.abs(top - high)).toBeLessThan(0.04 + high * 0.04);
			const least = Math.min(...points.map(([, y]) => y));
			expect(least).toBeLessThan(-0.05);
			expect(least).toBeGreaterThan(-0.25);
			for (const [x, y, z] of points) {
				// (Leaning, its top may be a little further off.)
				const off = Math.hypot(x - right, -z - away);
				expect(off).toBeLessThan(wide * 0.72 + 0.16 * high);
				if (Math.abs(y) < 0.05)
					expect(fromIslands(groups, x, -z)).toBeLessThan(0);
			}
			for (const name of ["normal", "aOwn", "aThing", "aPaint", "aLook"])
				expect(
					[...geometry.getAttribute(name).array].every(Number.isFinite),
				).toBe(true);
			geometry.dispose();
		});
		// Neighbours are not one and the same stone.
		const tall = things.filter(({ model }) => model.includes("tall"));
		expect(new Set(tall.map(({ model }) => model)).size).toBe(
			Math.min(3, tall.length),
		);
	}
});

test("a thing keeps its outsides out, however it is turned and stretched, and its beds a metre a metre", () => {
	const [stone] = stonesOf(arranged(7, counts), straight);
	const geometry = thingsGeometry([stone!], shapes);
	const get = (name: string, i: number): V => {
		const own = geometry.getAttribute(name);
		return [own.getX(i), own.getY(i), own.getZ(i)];
	};
	const index = geometry.getIndex()!.array;
	let outwards = 0;
	for (let k = 0; k < index.length; k += 3) {
		const [a, b, c] = [index[k]!, index[k + 1]!, index[k + 2]!];
		const [p, q, r] = [a, b, c].map((i) => get("position", i)) as [V, V, V];
		const face = cross(sub(q, p), sub(r, p));
		if (dot(face, get("normal", a)) > 0) outwards++;
	}
	expect(outwards / (index.length / 3)).toBeGreaterThan(0.97);
	// Along its beds' own direction, a metre on the thing is a metre of beds.
	const size = stone!.size!;
	const made = shapes[stone!.model].near.boundingBox!;
	const bed = bedsOf(stone!.model);
	const way = unit([
		(bed[0] * (made.max.x - made.min.x)) / size[0],
		(bed[1] * (made.max.y - made.min.y)) / size[1],
		(bed[2] * (made.max.z - made.min.z)) / size[2],
	]);
	const zero = get("aThing", 0)[0] - dot(get("aOwn", 0), way);
	for (let i = 0; i < geometry.getAttribute("position").count; i += 7)
		expect(get("aThing", i)[0]).toBeCloseTo(dot(get("aOwn", i), way) + zero, 4);
	geometry.dispose();
});

test("one steps down from the veranda on a stone, and finds one's sandals on it, their toes outwards", () => {
	const [stone, sandals] = stepOf(straight);
	const boxOf = (thing: Thing) => {
		const geometry = thingsGeometry([thing], shapes);
		geometry.computeBoundingBox();
		return geometry.boundingBox!;
	};
	const [step, pair] = [boxOf(stone!), boxOf(sandals!)];
	// Before the boards' edge, and neither step higher than one can take.
	expect(step.max.z).toBeLessThan(-0.05);
	expect(step.max.y).toBeGreaterThan(0.25);
	expect(veranda.up - step.max.y).toBeLessThan(0.5);
	expect(pair.min.y).toBeCloseTo(step.max.y, 1);
	expect(pair.min.x).toBeGreaterThan(step.min.x);
	expect(pair.max.x).toBeLessThan(step.max.x);
	expect(pair.min.z).toBeGreaterThan(step.min.z);
	expect(pair.max.z).toBeLessThan(step.max.z);
	// (They were made with their toes to +z.)
	const toes = cross(unit(sandals!.along), sandals!.up);
	expect(dot(toes, sub(straight(0, 0, 1), straight(0, 0, 0)))).toBeGreaterThan(
		0.99,
	);
});

test("the sheet has the way to the rings and to the moss, and the moss rises from the sand", () => {
	const groups = arranged(7, counts, { tree: true });
	const { sheet, across, down } = sheetOf(groups);
	const { side, sand } = court;
	const seen = { on: 0, off: 0, near: 0, away: 0 };
	for (let k = 0; k < 4000; k++) {
		const [i, j] = [(k * 37) % across, (k * 53) % down];
		const x = ((i + 0.5) / across - 0.5) * 2 * side;
		const y = sand[0] + ((j + 0.5) / down) * (sand[1] - sand[0]);
		const [off, dx, dy, beside] = sheet.slice((j * across + i) * 4);
		expect(off).toBeCloseTo(fromRings(groups, x, y), 4);
		const long = Math.hypot(dx!, dy!);
		expect(long === 0 || Math.abs(long - 1) < 1e-4).toBe(true);
		const moss = fromIslands(groups, x, y);
		if (moss > 0) expect(beside).toBeCloseTo(1 + moss, 4);
		else expect(beside).toBeLessThanOrEqual(0.9);
		seen[moss > 0 ? "off" : "on"]++;
		// The rings go round outside of the moss, which here and there creeps out over the first of them.
		if (moss <= 0) expect(off).toBeLessThan(0.21);
		if (!long || off! < 0.1 || off! > FAR - 0.2) continue;
		seen.near++;
		if (fromRings(groups, x + dx! * 0.1, y + dy! * 0.1) > off!) seen.away++;
	}
	// The way it tells leads away from the islands, but where one is halfway to another.
	expect(seen.away / seen.near).toBeGreaterThan(0.97);
	expect(Math.min(seen.on, seen.off)).toBeGreaterThan(50);
	expect(mossHigh(0, 1, 2, 0.4, 1)).toBeCloseTo(0, 6);
	expect(mossHigh(0.05, 1, 2, 0.4, 1)).toBeLessThan(0);
	// It climbs to a stone that towers over it, and not up a low one.
	expect(mossHigh(-0.3, 1, 2, 0, 1)).toBeGreaterThan(
		mossHigh(-0.3, 1, 2, 0, 0.2) + 0.03,
	);
	for (const group of groups) {
		const { places, index } = mound(group);
		expect(index.length / 3).toBeLessThan(6000);
		const highest = Math.max(...places.map(([, up]) => up));
		expect(highest).toBeGreaterThan(0.06);
		expect(highest).toBeLessThan(0.22);
		// No stone drowns in it.
		for (const stone of group.stones)
			for (const [x, up, y] of places)
				if (Math.hypot(x - stone.right, y - stone.away) < stone.thick / 2)
					expect(up).toBeLessThan(stone.high * 0.75);
		// (Seen from above.)
		const [a, b, c] = index.slice(0, 3).map((n) => straight(...places[n]!));
		expect(cross(sub(b!, a!), sub(c!, a!))[1]).toBeGreaterThan(0);
		// At its own first stone's middle one stands within that.
		const [first] = group.stones;
		if (!group.tree)
			expect(toFoot(group, first!.right, first!.away)[0]).toBeLessThan(0);
	}
});

test("a trained tree is a skeleton as the grown ones are, whichever its number", () => {
	const { training, habit } = trainedPine;
	for (const seed of seeds) {
		const tree = trained(training!, habit, seed);
		const { at, parent, next, order, limb, along, radius } = tree;
		at.forEach((p, n) => {
			const from = parent[n]!;
			expect(from).toBeLessThan(n);
			expect(p.every(Number.isFinite)).toBe(true);
			expect(radius[n]).toBeGreaterThan(0);
			// The trunk is no limb, and all else hangs on one that comes from it.
			expect(limb[n] === -1).toBe(order[n] === 0);
			if (order[n]) expect(order[limb[n]!]).toBe(1);
			if (from < 0) return;
			expect(along[n]).toBeGreaterThan(0);
			expect(order[n]).toBe(order[from]! + (next[from] === n ? 0 : 1));
		});
		expect(Math.max(...at.map(([, y]) => y))).toBeLessThan(habit.height * 1.1);
	}
	// (Of one shelf alone there is no telling how far they are apart.)
	expect(() => trained({ ...training!, shelves: 1 }, habit, 3)).toThrow();
});

const built = joined(verandaOf(straight, 3), wallsOf(straight));
/** From where one stands to another place, both in the court's axes, and how far that is. */
function lineOf(from: V, to: V) {
	const [a, b] = [straight(...from), straight(...to)];
	const far = length(sub(b, a));
	return [a, unit(sub(b, a)), far] as const;
}

test("the veranda and the walls have no two faces in one plane", () => {
	expect(
		[...built.position, ...built.normal, ...built.grain, ...built.look].every(
			Number.isFinite,
		),
	).toBe(true);
	expect(built.index.length / 3).toBeLessThan(80_000);
	expect(
		flickering(built).map((v) => v.map((x) => x.toFixed(3)).join()),
	).toEqual([]);
});

test("one walks upright between the posts, from end to end", () => {
	const near = posts();
	for (let right = -court.wide / 2; right <= court.wide / 2; right += 0.31) {
		// (Between two posts; what one passes there is the beam from a post to the house.)
		const beside = Math.min(...near.map((post) => Math.abs(post - right)));
		for (let away = 0.4 - veranda.wide; away < -0.1; away += 0.33) {
			if (beside < 0.2 && away > -0.4) continue;
			const [eye, way] = lineOf(
				[right, veranda.up + 0.05, away],
				[right, veranda.up + 1, away],
			);
			expect(met(built, eye, way)[0]!.far).toBeGreaterThan(2.2);
		}
	}
	for (let up = veranda.up + 0.1; up < veranda.up + 2.3; up += 0.2)
		for (const away of [-0.6, -1.1, -2.2]) {
			const half = court.wide / 2;
			const [eye, way, far] = lineOf([-half, up, away], [half, up, away]);
			expect(met(built, eye, way).filter((m) => m.far < far)).toEqual([]);
		}
});

test("from the veranda one looks out over the walls, and nowhere through a gap in them", () => {
	const { wide, deep } = court;
	for (const right of [-9.5, -3, 4])
		for (const side of [-1, 1])
			for (let along = 0.45; along < 1.2; along += 0.04)
				for (const up of [0.3, 0.9, 1.5]) {
					// Round the corner: along the side's wall, then along the one at the back.
					const to: V =
						along < 1
							? [side * (wide / 2 + 0.36), up, deep - 0.6 + along]
							: [side * (wide / 2 + 1.36 - along), up, deep + 0.33];
					const [eye, way, far] = lineOf([right, veranda.up + 1.6, -1.1], to);
					expect(met(built, eye, way)[0]!.far).toBeLessThan(far + 0.4);
				}
});

test("the roof rests on the posts: from its tiles to the beam that the blocks bear there is no air at a rafter", () => {
	for (const right of [-4.6, 0, 0.46, 9.2])
		for (const away of [-0.22, -veranda.wide - 0.08]) {
			const [eye, down] = lineOf(
				[right + 0.004, 6, away + 0.003],
				[right + 0.004, 0, away + 0.003],
			);
			let inside = 0;
			let left = 0;
			const gaps: number[] = [];
			for (const { far, into } of met(built, eye, down)) {
				const up = 6 - far;
				if (up < veranda.beam + 0.35) break;
				if (into && !inside && left) gaps.push(far - left);
				inside += into ? 1 : -1;
				if (!inside) left = far;
			}
			expect(Math.max(0, ...gaps)).toBeLessThan(0.012);
		}
});

test("no daylight comes in between the house's wall and the roof over it", () => {
	for (let right = -4; right < 4; right += 0.37)
		for (
			let up = veranda.ceiling - 0.1;
			up < veranda.ceiling + 0.1;
			up += 0.02
		) {
			const [eye, way] = lineOf(
				[right, up, 0.2 - veranda.wide],
				[right, up, -veranda.wide],
			);
			expect({ right, up, met: met(built, eye, way)[0]!.far < 0.4 }).toEqual({
				right,
				up,
				met: true,
			});
		}
});

test("a court is the same one wherever it lies and whichever way it looks", () => {
	const turned = placeAt([31, 4, -12], 0.83);
	const zero = straight(0, 0, 0);
	const [right, up, away] = [
		sub(straight(1, 0, 0), zero),
		sub(straight(0, 1, 0), zero),
		sub(straight(0, 0, 1), zero),
	];
	/** The place, or the way, in the court's axes. */
	const own = (v: V): V => [dot(v, right), dot(v, up), dot(v, away)];
	for (const make of [(p: Place) => verandaOf(p, 3), wallsOf]) {
		const [a, b] = [make(straight), make(turned)];
		expect(b.index).toEqual(a.index);
		expect(b.look).toEqual(a.look);
		a.grain.forEach((v, k) => expect(b.grain[k]).toBeCloseTo(v, 5));
		for (let k = 0; k < a.position.length; k += 3 * 17) {
			const there = turned(...own(a.position.slice(k, k + 3) as unknown as V));
			there.forEach((v, i) => expect(b.position[k + i]).toBeCloseTo(v, 5));
			const way = sub(
				turned(...own(a.normal.slice(k, k + 3) as unknown as V)),
				turned(0, 0, 0),
			);
			way.forEach((v, i) => expect(b.normal[k + i]).toBeCloseTo(v, 5));
		}
	}
});

/** Nothing but sand between walls. */
const bare = looks.findIndex(({ theme }) => theme === "empty");
test("a court that is left leaves nothing behind, and the next one is laid as well", () => {
	const garden = createSceneGarden({ uniforms: {}, light: "", shapes });
	const gone = { geometries: 0, sheets: 0, materials: 0, furrows: 0 };
	const brook = looks.findIndex(({ theme }) => theme === "brook");
	const courts = [1, 2].map((seed) =>
		garden.lay(straight, { garden: composed(brook, seed) }),
	);
	const scene = new Scene();
	const meshes = courts.map(({ group }) => {
		scene.add(group);
		const all: Mesh[] = [];
		group.traverse((o) => {
			if ("geometry" in o) all.push(o as Mesh);
		});
		return all;
	});
	for (const { geometry } of meshes.flat())
		geometry.addEventListener("dispose", () => gone.geometries++);
	const uniformsOf = (mesh: Mesh) => (mesh.material as ShaderMaterial).uniforms;
	for (const own of meshes)
		for (const material of new Set(own.map((mesh) => mesh.material)))
			(material as ShaderMaterial).addEventListener(
				"dispose",
				() => gone.materials++,
			);
	for (const { ground } of courts)
		uniformsOf(ground).uIslands!.value.addEventListener(
			"dispose",
			() => gone.sheets++,
		);
	uniformsOf(courts[0]!.ground).uFurrows!.value.addEventListener(
		"dispose",
		() => gone.furrows++,
	);
	expect(meshes[0]!.length).toBe(meshes[1]!.length);
	expect(courts[0]!.casters.length).toBeGreaterThan(2);
	courts[0]!.clear();
	courts[0]!.clear();
	// (Its sand's, its moss's and its water's; what the things and the buildings are drawn with serves the other court still.)
	expect(gone).toEqual({
		geometries: meshes[0]!.length,
		sheets: 1,
		materials: 3,
		furrows: 0,
	});
	expect(scene.children).toEqual([courts[1]!.group]);
	garden.dispose();
	expect(gone.geometries).toBe(meshes.flat().length);
	expect([gone.sheets, gone.furrows]).toEqual([2, 1]);
	expect(gone.materials).toBeGreaterThan(4);
	expect(scene.children).toEqual([]);
	expect(() => garden.lay(straight, { garden: composed(brook, 3) })).toThrow();
	// The models are the caller's, for another garden.
	const next = createSceneGarden({ uniforms: {}, light: "", shapes });
	const empty = next.lay(straight, { garden: composed(bare, 1) });
	expect(empty.group.children.length).toBe(4);
	next.dispose();
});

test("the shaders are told which way the court lies", () => {
	const garden = createSceneGarden({ uniforms: {}, light: "", shapes });
	const heading = 0.83;
	const { ground } = garden.lay(placeAt([5, 0, 6], heading), {
		garden: composed(bare, 1),
	});
	const { uCourt } = (ground.material as ShaderMaterial).uniforms;
	const [c, s] = [Math.cos(heading), Math.sin(heading)];
	[-s, c, c, s].forEach((v, k) =>
		expect(uCourt!.value.toArray()[k]).toBeCloseTo(v, 6),
	);
	// Each corner of the ground knows its own place in the court.
	const [at, own] = ["position", "aAt"].map((name) =>
		ground.geometry.getAttribute(name),
	);
	for (let k = 0; k < at!.count; k++) {
		const [x, z] = [at!.getX(k) - 5, at!.getZ(k) - 6];
		expect(own!.getX(k)).toBeCloseTo(-s * x + c * z, 4);
		expect(own!.getZ(k)).toBeCloseTo(c * x + s * z, 4);
	}
	garden.dispose();
});
