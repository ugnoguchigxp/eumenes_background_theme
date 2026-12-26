import { expect, test } from "bun:test";
import { Box3, Group, Mesh, Vector3 } from "three";
import { trainKinds, trainNames } from "../src/algorithms/train";
import { createSceneTrains, disposeTrain } from "../src/parts/trains/three";

const size = (group: Group) =>
	new Box3().setFromObject(group).getSize(new Vector3());
test("every kind stands in three.js as long, wide and high as it says", () => {
	for (const name of trainNames) {
		const trains = createSceneTrains(name);
		const car = trains.build(7);
		const own = size(car);
		const kind = trainKinds[name];
		expect(car).toBeInstanceOf(Group);
		expect(own.z).toBeCloseTo(kind.long, 0);
		expect(own.x).toBeGreaterThan(kind.wide * 0.8);
		expect(own.y).toBeGreaterThan(kind.high * 0.85);
		expect(car.children.length).toBeGreaterThanOrEqual(3);
		for (const child of car.children) {
			expect(child).toBeInstanceOf(Mesh);
			const geometry = (child as Mesh).geometry;
			expect(geometry.getAttribute("position").count).toBeGreaterThan(0);
			expect(geometry.getIndex()!.count).toBeGreaterThan(0);
		}
		disposeTrain(car);
		trains.dispose();
	}
});
test("a formation is its cars and the gaps between them, with a turned car at the far end", () => {
	const trains = createSceneTrains("shinkansen");
	const three = trains.formation(3, 5);
	expect(three.children.length).toBe(3);
	expect(size(three).z).toBeCloseTo(26.5 * 3 + 0.35 * 2, 0);
	expect(three.children.at(-1)!.rotation.y).toBeCloseTo(Math.PI);
	const one = trains.formation(1, 5);
	expect(one.children.length).toBe(1);
	expect(() => trains.formation(0)).toThrow(RangeError);
	disposeTrain(three);
	disposeTrain(one);
	trains.dispose();
});
