import { expect, test } from "bun:test";
import { join } from "node:path";
import {
	Box3,
	Mesh,
	PerspectiveCamera,
	Scene,
	Vector3,
	type BufferAttribute,
} from "three";
import { randomOf } from "../src/algorithms/random";
import { atmosphere, inputsOf } from "../src/parts/climate/atmosphere";
import { defaultSceneryChoice } from "../src/parts/climate/choice";
import { Kind, species } from "../src/parts/trees/species";
import { createWalker } from "../src/parts/walking/walker";
import { figureLight, overTheBay } from "../src/themes/mont/light";
import { BAY, createIsland } from "../src/themes/mont/island";
import {
	readIsland,
	readMore,
	stuffs,
	type Shape,
	type Stuff,
} from "../src/themes/mont/load";
import { montTrees, planted } from "../src/themes/mont/planting";
import { SPIRE, visitorsWay } from "../src/themes/mont/way";
import { lookOf, mayBeSeen, movedOn } from "../src/themes/mont/woods";

const files = ["island", "street", "rooms"].map((name) =>
	Bun.file(join(import.meta.dir, `../src/themes/mont/assets/${name}.glb.gz`)),
);
const island = await readIsland(await files[0]!.arrayBuffer());
const way = visitorsWay(island.route, 3, island.along);
const lightAt = (time: "morning" | "day" | "evening", month = 5) =>
	overTheBay(
		atmosphere(
			inputsOf(new Date(2026, month, 15, 12), {
				...defaultSceneryChoice,
				time,
			}),
		),
	);
const degrees = (radians: number) => (radians * 180) / Math.PI;

/** Each corner of all that is made of a stuff, in metres: x east, y up, z south. */
const cornersOf = (stuff: Stuff) =>
	island.shapes
		.filter((shape) => shape.stuff === stuff)
		.flatMap(({ geometry, matrix }) => {
			const at = geometry.getAttribute("position") as BufferAttribute;
			return Array.from({ length: at.count }, (_, i) =>
				new Vector3().fromBufferAttribute(at, i).applyMatrix4(matrix).toArray(),
			);
		});

test("the island is small enough to be the first picture, and all of it together for a page", async () => {
	expect(files[0]!.size).toBeLessThan(600_000);
	expect(files.reduce((sum, file) => sum + file.size, 0)).toBeLessThan(
		1_900_000,
	);
	const all = [
		...island.shapes,
		...(await readMore(await files[1]!.arrayBuffer())),
		...(await readMore(await files[2]!.arrayBuffer())),
	];
	expect(new Set(all.map(({ stuff }) => stuff))).toEqual(new Set(stuffs));
	for (const { geometry, stuff } of all) {
		expect(geometry.hasAttribute("color")).toBe(true);
		expect(geometry.hasAttribute("normal")).toBe(true);
		if (stuff === "vault") expect(geometry.hasAttribute("uv")).toBe(true);
	}
	const triangles = (shapes: readonly Shape[]) =>
		shapes.reduce((sum, { geometry }) => sum + geometry.index!.count / 3, 0);
	expect(triangles(island.shapes)).toBeLessThan(150_000);
	expect(triangles(all)).toBeLessThan(600_000);
});

test("it stands as high as the survey has it, in a bay that ends level all round", () => {
	const top = Math.max(...cornersOf("gold").map(([, y]) => y));
	expect(top).toBeGreaterThan(155);
	expect(top).toBeLessThan(159);
	const land = cornersOf("land");
	const edge = land.filter(
		([x, , z]) => Math.max(Math.abs(x), Math.abs(z)) > BAY.half - 1,
	);
	expect(edge.length).toBeGreaterThan(3);
	for (const [, y] of edge) expect(y).toBeCloseTo(BAY.level, 1);
	expect(Math.max(...land.map(([, y]) => y))).toBeGreaterThan(60);
});

test("the way goes over the bridge to the island and through it, smooth and no steeper than one can walk", () => {
	expect(way.long).toBeWithin(1700, 2200);
	const gate = way.begins("village");
	expect(gate).toBeGreaterThan(280);
	const [from, to] = [way.at(0), way.at(way.long)];
	const away = ({ x, z }: { x: number; z: number }) =>
		Math.hypot(x - SPIRE[0], z - SPIRE[2]);
	expect(away(from)).toBeGreaterThan(350);
	expect(away(to)).toBeLessThan(130);
	for (let s = 0.5; s <= way.long; s += 0.5) {
		const [a, b] = [way.at(s - 0.5), way.at(s)];
		// (Where a stair bends one gets on a tenth slower or faster.)
		expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeWithin(0.44, 0.55);
		// (Beyond the gate there are stairs, one of them round a post.)
		const within = s > gate - 5;
		expect(Math.abs(b.y - a.y)).toBeLessThan(within ? 0.35 : 0.1);
		expect(Math.abs(b.grade)).toBeLessThan(within ? 0.7 : 0.15);
		expect(Math.abs(b.curve)).toBeLessThan(within ? 2.5 : 0.4);
		const turn = Math.atan2(
			Math.sin(b.heading - a.heading),
			Math.cos(b.heading - a.heading),
		);
		expect(Math.abs(turn)).toBeLessThan(within ? 0.8 : 0.12);
	}
	// Before it and after it, it goes straight on.
	for (const [end, beyond] of [
		[0, -5],
		[way.long, way.long + 5],
	] as const) {
		const [a, b] = [way.at(end), way.at(beyond)];
		expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(5, 5);
		expect(b.heading).toBe(a.heading);
		expect(b.y).toBe(a.y);
	}
});

test("no tree is left out that comes into sight before they are listed anew", () => {
	const luck = randomOf(7);
	let [seen, left] = [0, 0];
	for (let k = 0; k < 4000; k++) {
		const looking = (x: number, z: number, yaw: number, pitch: number) => {
			camera.position.set(x, 1.6, z);
			camera.lookAt(
				x + Math.cos(yaw) * Math.cos(pitch),
				1.6 + Math.sin(pitch),
				z + Math.sin(yaw) * Math.cos(pitch),
			);
			camera.updateMatrixWorld();
			return lookOf(camera);
		};
		const camera = new PerspectiveCamera(
			40 + luck() * 30,
			0.5 + luck() * 2,
			0.05,
			900,
		);
		camera.updateProjectionMatrix();
		const [yaw, pitch] = [luck() * 6.3, (luck() - 0.5) * 1.6];
		const listed = looking(0, 0, yaw, pitch);
		const [far, about] = [luck() * 45, luck() * 6.3];
		const tree = {
			x: Math.cos(about) * far,
			z: Math.sin(about) * far,
			tall: 4 + luck() * 14,
		};
		const kept = mayBeSeen(listed, tree, far);
		if (!kept) left++;
		// One goes on, and turns, as far as one may before they are listed anew.
		const now = looking(
			luck() * 1.4,
			luck() * 1.4,
			yaw + (luck() - 0.5) * 0.39,
			pitch,
		);
		if (movedOn(listed, now)) continue;
		// The places of its crown, up to half as far out as the tree is high.
		for (let n = 0; n < 12; n++) {
			const [turn, out, high] = [luck() * 6.3, luck() * 0.5, luck()];
			const at = new Vector3(
				tree.x + Math.cos(turn) * out * tree.tall,
				high * tree.tall,
				tree.z + Math.sin(turn) * out * tree.tall,
			).project(camera);
			if (Math.abs(at.x) > 1 || Math.abs(at.y) > 1 || Math.abs(at.z) > 1)
				continue;
			seen++;
			expect(kept).toBe(true);
		}
	}
	// (And they are not all kept.)
	expect([seen > 2000, left > 800]).toEqual([true, true]);
});

test("one who walks over the bridge sees the church ahead for most of the way", () => {
	const walker = createWalker(way, 0, "walk");
	let [seen, all] = [0, 0];
	while (walker.walked < way.begins("village") - 100) {
		walker.step(0.25);
		const { eye, yaw } = walker.pose(0.25, false);
		const to = Math.atan2(SPIRE[2] - eye[2], SPIRE[0] - eye[0]);
		if (Math.cos(to - yaw) > Math.cos(0.5)) seen++;
		all++;
		expect(eye[1]).toBeGreaterThan(8);
		expect(eye[1]).toBeLessThan(13);
	}
	expect(seen / all).toBeGreaterThan(0.6);
});

test("one who goes the whole way, at any pace, turns the eyes slowly and never to one's feet", () => {
	for (const pace of ["walk", "jog"] as const) {
		const walker = createWalker(way, 0, pace);
		let before = walker.pose(0, true);
		while (walker.walked < way.long + 1.5) {
			walker.step(1 / 24);
			const pose = walker.pose(1 / 24, false);
			expect(pose.pitch).toBeWithin(-0.7, 0.6);
			const turn = pose.yaw - before.yaw;
			expect(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))).toBeLessThan(
				0.09,
			);
			before = pose;
		}
		expect(createWalker(way, way.long, pace).pose(0, true).pitch).toBeWithin(
			-0.2,
			0.5,
		);
	}
});

test("the sun comes up in the east, stands in the south at noon as high as it does there, and sets in the west", () => {
	const [morning, noon, evening] = (["morning", "day", "evening"] as const).map(
		(time) => lightAt(time).sun,
	);
	expect(morning![0]).toBeGreaterThan(0.5);
	expect(evening![0]).toBeLessThan(-0.5);
	expect(noon![2]).toBeGreaterThan(0.3);
	// 90 - 48.6 + 23.4 in June, and 90 - 48.6 - 23.4 in December.
	expect(degrees(Math.asin(noon![1]))).toBeWithin(60, 70);
	expect(degrees(Math.asin(lightAt("day", 11).sun[1]))).toBeWithin(14, 24);
	for (const sun of [morning!, noon!, evening!])
		expect(Math.hypot(...sun)).toBeCloseTo(1, 5);
	// One who looks north at noon has the sun behind.
	const [, , , , across, up] = figureLight(lightAt("day"), -Math.PI / 2);
	expect(Math.abs(across!)).toBeLessThan(0.2);
	expect(up).toBeCloseTo(noon![1], 5);
	// In a dark room it is not on them: a little light from above, the lamps' own.
	const about = { roof: 1, day: 0.05, lamps: 0.15 };
	const room = figureLight(lightAt("day"), -Math.PI / 2, about);
	expect(room[3]!).toBeLessThan(figureLight(lightAt("day"), 0)[3]! * 0.3);
	expect(room.slice(4, 6)).toEqual([0, 1]);
	expect(room[0]! - room[2]!).toBeGreaterThan(0.2);
	expect(room[6]!).toBeGreaterThan(0.4);
});

test("the sun rises and sets when the sky says so, and climbs until noon", () => {
	for (const month of [5, 11]) {
		const day = Array.from({ length: 96 }, (_, k) =>
			atmosphere(
				inputsOf(
					new Date(2026, month, 15, k >> 2, (k % 4) * 15),
					defaultSceneryChoice,
				),
			),
		);
		const heights = day.map((there) => {
			const { sky } = overTheBay(there);
			const height = degrees(Math.asin(sky.sun[1]));
			// The sky is as bright as it is with the sun there; and low down it stands as in the other lands, by which the land's light goes.
			if (there.elevation < 8) {
				expect(height).toBeCloseTo(there.elevation, 1);
				// (The moon, which has its part in what the eye is used to, stands a little elsewhere.)
				if (there.sky.sunLight > 0)
					expect(sky.sunLight / there.sky.sunLight).toBeWithin(0.9, 1.1);
			}
			return height;
		});
		const noon = heights.indexOf(Math.max(...heights));
		expect(noon / 4).toBeWithin(11, 12.6);
		for (let k = 20; k < noon; k++)
			expect(heights[k + 1]!).toBeGreaterThan(heights[k]! - 0.1);
	}
});

test("every crown of the survey has a tree that is as high as it is and stands on the ground", () => {
	const trees = planted(island.crowns, island.route);
	expect(trees.length).toBeGreaterThan(900);
	// (All but those that the way goes through.)
	expect(planted(island.crowns, []).length).toBe(island.crowns.length);
	expect(island.crowns.length - trees.length).toBeLessThan(60);
	expect(montTrees.map((model) => species[model]!.kind)).toEqual([
		Kind.pedunculateOak,
		Kind.ash,
		Kind.pine,
	]);
	const many = new Map<number, number>();
	trees.forEach((tree) => {
		const { foot, high } = island.crowns.find(
			(crown) => crown.foot[0] === tree.x && crown.foot[2] === tree.z,
		)!;
		expect(montTrees).toContain(tree.model);
		many.set(tree.model, (many.get(tree.model) ?? 0) + 1);
		expect(tree.y + tree.tall).toBeCloseTo(foot[1] + high, 5);
		expect(tree.y).toBeLessThanOrEqual(foot[1]);
	});
	const [oaks, ashes, pines] = montTrees.map((model) => many.get(model)!);
	expect(oaks).toBeGreaterThan(pines! * 3);
	expect(ashes).toBeGreaterThan(pines!);
	expect(planted(island.crowns, island.route)).toEqual(trees);
});

test("a file is read as well once the browser has unpacked it by itself", async () => {
	const plain = Bun.gunzipSync(await files[0]!.bytes());
	const again = await readIsland(plain.buffer);
	expect(again.along).toEqual(island.along);
	expect(again.shapes.map(({ stuff, group }) => stuff + group)).toEqual(
		island.shapes.map(({ stuff, group }) => stuff + group),
	);
});

test("what is near is drawn before what is far, windows after the walls they lie on, and the land after it all", () => {
	const own = createIsland(island.along, {}, new Scene());
	own.add(island.shapes);
	const [land, others] = [true, false].map((is) =>
		own.group.children.filter(
			(one): one is Mesh =>
				one instanceof Mesh && one.name !== "" && (one.name === "land") === is,
		),
	) as [Mesh[], Mesh[]];
	expect(others.length).toBeGreaterThan(20);
	const box = new Box3();
	for (const walked of [0, 400, 1500]) {
		const eye = new Vector3(...island.route[walked]!);
		own.nearFirst(eye);
		const farOff = ({ geometry, matrix }: Mesh) =>
			box.copy(geometry.boundingBox!).applyMatrix4(matrix).distanceToPoint(eye);
		const inOrder = others.toSorted((a, b) => a.renderOrder - b.renderOrder);
		expect(farOff(inOrder[0]!)).toBeLessThan(5);
		expect(farOff(inOrder.at(-1)!)).toBeGreaterThan(50);
		const last = Math.max(...others.map((one) => one.renderOrder));
		for (const one of land) expect(one.renderOrder).toBeGreaterThan(last);
		// (The trees near by are at -3.8, ../src/parts/trees/close.ts.)
		for (const one of land) expect(one.renderOrder).toBeLessThan(-4 + 1e-9);
	}
	own.dispose();
});
