/**
 * The shoals in a scene: the fishes' own files, the thread that moves them (here in the page itself),
 * and what the scene shows of what comes back.
 */
import { afterEach, beforeEach, expect, test } from "bun:test";
import { InstancedBufferGeometry, Mesh, ShaderMaterial } from "three";
import type { ShoalPlan } from "../src/parts/shoal/flock";
import { finned, type Finned } from "../src/parts/shoal/kinds";
import { createSceneShoals } from "../src/parts/shoal/three";
import { away, none, plan, STEP } from "./shoals";
import { standIn, type Answers } from "./stand-ins";

let page: ReturnType<typeof standIn>;
let threads: Answers = {};
beforeEach(() => {
	page = standIn(threads);
});
afterEach(() => {
	page.restore();
	threads = {};
});

const room = Object.fromEntries(
	finned.map((fish) => [
		fish,
		fish === "sardine" ? 300 : fish === "reef" ? 90 : 0,
	]),
) as Record<Finned, number>;

const light = {
	vertex: "void fishLight(vec3 world, vec3 fromEye) {}",
	fragment:
		"vec4 fishLit(Fish fish, vec3 fromEye) { return vec4(fish.colour, 1.0); }",
};

async function aquarium() {
	const shoals = createSceneShoals({ uniforms: {}, light, room });
	await shoals.load();
	/** The meshes that show fish, with how many each does. */
	const seen = () =>
		(shoals.group.children as Mesh<InstancedBufferGeometry, ShaderMaterial>[])
			.filter((mesh) => mesh.visible)
			.map((mesh) => mesh.geometry.instanceCount);
	const update = (
		here: ShoalPlan[],
		time: number,
		step: number,
		eye: [number, number, number] = [0, -40, 12],
	) =>
		shoals.update({
			here,
			floorUnder: () => undefined,
			craft: away,
			hunters: none,
			view: { x: eye[0], y: eye[1], z: eye[2], wide: 0.6 },
			time,
			step,
		});
	return { shoals, seen, update };
}
const rest = () => new Promise((resume) => setTimeout(resume, 30));
const sardines = plan({ key: "open", count: 200 });
const reef = plan({
	key: "reef",
	fish: "reef",
	mood: "reef",
	count: 90,
	half: [5, 2, 4],
});

test("only the kinds there is room for are read, and a still picture shows each shoal as it is laid out", async () => {
	const { shoals, seen, update } = await aquarium();
	// Two shapes, near and far off, for each file: one of the sardine, three of the reef's fish.
	expect(shoals.group.children).toHaveLength(8);
	expect(seen()).toEqual([]);
	update([sardines, reef], 3, 0);
	expect(shoals.fish).toBe(290);
	const clock = (shoals.group.children[0] as Mesh<never, ShaderMaterial>)
		.material.uniforms.uFishClock!.value;
	expect(clock).toBe(3);
	// The reef's fish keep each to one of three files.
	expect(seen().length).toBeGreaterThan(2);

	// From far off they are all drawn in the plainer shape.
	update([sardines], 3, 0, [0, -40, 400]);
	expect(shoals.fish).toBe(200);
	expect(seen()).toEqual([200]);
	// No more than there is room for, however many are asked for.
	update([plan({ key: "many", count: 1000 })], 3, 0, [0, -40, 400]);
	expect(shoals.fish).toBe(300);
	shoals.hide();
	expect(shoals.fish).toBe(0);
	shoals.dispose();
});

test("moving, the thread swims them and the scene takes each picture's fish as they come", async () => {
	const { shoals, seen, update } = await aquarium();
	// With nothing there, nothing is asked of any thread.
	update([], 1, STEP);
	await rest();
	expect(seen()).toEqual([]);

	update([sardines, reef], 2, STEP);
	// Asked, not yet answered; and no second asking while the memory is away.
	expect(shoals.fish).toBe(0);
	update([sardines, reef], 2 + STEP, STEP);
	await rest();
	expect(shoals.fish).toBe(290);
	const where = () =>
		Array.from(
			(shoals.group.children as Mesh[])
				.find((mesh) => mesh.visible)!
				.geometry.getAttribute("aAt")
				.array.slice(0, 12),
		);
	const first = where();
	for (let k = 1; k <= 4; k++) {
		update([sardines, reef], 2 + k * STEP, STEP);
		await rest();
	}
	expect(where()).not.toEqual(first);
	// The reef is left behind: the thread drops it.
	update([sardines], 3, STEP);
	await rest();
	expect(shoals.fish).toBe(200);
	shoals.dispose();
}, 20_000);

test("what was asked for before a still picture is not shown over it", async () => {
	const { shoals, update } = await aquarium();
	update([reef], 1, STEP);
	update([sardines], 1, 0);
	expect(shoals.fish).toBe(200);
	await rest();
	expect(shoals.fish).toBe(200);
	// Its memory is back: the next is asked for and shown.
	update([reef], 2, STEP);
	await rest();
	expect(shoals.fish).toBe(90);
	shoals.dispose();
});

test("a scene left while the fish are read keeps none of them", async () => {
	const shoals = createSceneShoals({ uniforms: {}, light, room });
	const loading = shoals.load();
	shoals.dispose();
	await loading;
	expect(shoals.group.children.every((mesh) => !mesh.visible)).toBe(true);
	shoals.put("sardine", new Float32Array(12), 1);
	expect(shoals.fish).toBe(0);
});

test("without its thread, broken or never started, the scene goes on without moving shoals", async () => {
	const { shoals, update } = await aquarium();
	update([sardines], 1, 0);
	expect(shoals.fish).toBe(200);
	Object.assign(globalThis, {
		Worker: class {
			constructor() {
				throw new Error("no threads");
			}
		},
	});
	update([sardines], 2, STEP);
	update([sardines], 2 + STEP, STEP);
	await rest();
	// What was last shown stays.
	expect(shoals.fish).toBe(200);
	shoals.dispose();

	page.restore();
	page = standIn({
		"shoal-worker": () => {
			throw new Error("it breaks");
		},
	});
	const other = await aquarium();
	other.update([sardines], 1, 0);
	other.update([sardines], 2, STEP);
	await rest();
	expect(other.shoals.fish).toBe(0);
	other.update([sardines], 3, STEP);
	await rest();
	expect(other.shoals.fish).toBe(0);
	other.shoals.dispose();
});
