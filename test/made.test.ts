/** Things that a function makes, as props of a stage: how they are held, how they open, and that they are drawn just so. */
import { expect, test } from "bun:test";
import { Box3, type Mesh, type Object3D, Raycaster, Vector3 } from "three";
import { made } from "../scripts/play/made";
import { anyOf } from "../scripts/things/all";
import { randomOf } from "../src/algorithms/random";
import type { V } from "../src/algorithms/vector";
import type { PropDrawn } from "../src/player";
import { heldOf } from "../src/props/made";
import { drawnBy } from "../src/props/made-drawn";
import { chest } from "../src/things/chest";
import type { Grip, Making } from "../src/things/kit/thing";
import { mug } from "../src/things/mug";
import { stool } from "../src/things/stool";

const all = Object.entries(made).map(([name, { make }]): [string, Making] => [
	name,
	make,
]);
const asked = (make: Making, many = 12) => {
	const chance = randomOf(5);
	return [{}, ...Array.from({ length: many }, () => anyOf(make, chance))];
};
/** What is drawn of it, without the lines round it. */
const shapes = ({ object }: Pick<PropDrawn, "object">) => {
	const found: Mesh[] = [];
	object.updateMatrixWorld(true);
	object.traverse((it: Object3D) => {
		const mesh = it as Mesh;
		if (mesh.isMesh && mesh.castShadow) found.push(mesh);
	});
	return found;
};
/** How far it is from a place to the first of it on a way. */
const hit = (drawn: PropDrawn, from: Vector3, way: Vector3) =>
	new Raycaster(from, way).intersectObjects(shapes(drawn))[0]?.distance ??
	Infinity;
/** How far the palm is off what is drawn, along the way that it looks. */
function off(drawn: PropDrawn, { palm, into }: Grip) {
	const way = new Vector3(...into);
	const from = new Vector3(...palm).addScaledVector(way, -0.03);
	return Math.abs(hit(drawn, from, way.normalize()) - 0.03);
}

test.each(all)(
	"%s: it is drawn as large as it is, stands on its foot, and has both palms on it",
	(name, make) => {
		const found: string[] = [];
		for (const own of asked(make)) {
			const tell = (what: string) =>
				found.push(`${name} ${JSON.stringify(own)}: ${what}`);
			const drawn = drawnBy(make)(own);
			const { size } = make(own);
			const box = new Box3();
			for (const { geometry } of shapes(drawn)) {
				geometry.computeBoundingBox();
				box.union(geometry.boundingBox!);
			}
			const wide = box.getSize(new Vector3());
			for (const [k, much] of size.entries())
				if (Math.abs(wide.getComponent(k) - much) > 1e-5)
					tell(`it is ${wide.toArray()} and not ${size}`);
			if (Math.abs(box.min.y + drawn.lies) > 5e-4)
				tell(`its foot is at ${box.min.y}, and it lies ${drawn.lies} high`);
			if (drawn.floats > drawn.lies || drawn.floats < drawn.lies - size[1])
				tell("it floats over the water, or under it");
			const { left, right } = drawn.grips;
			if (left.palm[0] <= 0 || right.palm[0] >= 0) tell("its left is right");
			if (Math.abs(left.palm[1]) > 0.1001)
				tell("it is held far off its middle");
			for (const grip of [left, right])
				if (off(drawn, grip) > 0.005) tell(`a palm is ${off(drawn, grip)} off`);
			drawn.dispose();
		}
		expect(found.slice(0, 5)).toEqual([]);
	},
	30_000,
);

test("a chest is opened by the edge of its lid, and then one sees the floor of it", () => {
	const found: string[] = [];
	for (const own of asked(chest)) {
		const tell = (what: string) =>
			found.push(`${JSON.stringify(own)}: ${what}`);
		const drawn = drawnBy(chest)(own);
		const { set, grips, inside } = drawn.opens!;
		const above = new Vector3(inside[0], 2, inside[2]);
		const down = new Vector3(0, -1, 0);
		if (hit(drawn, above, down) > 2 - inside[1] - 0.05)
			tell("it is open to begin with");
		const shut = shapes(drawn).map(({ matrixWorld }) => matrixWorld.clone());
		let last: { left: V; right: V } | undefined;
		for (let much = 0; much <= 1.0001; much += 0.05) {
			set(much);
			const { left, right } = grips(much);
			if (much <= 0.25)
				for (const [side, grip] of Object.entries({ left, right }))
					if (off(drawn, grip) > 0.012)
						tell(`the ${side} palm is ${off(drawn, grip)} off at ${much}`);
			if (left.palm[0] <= 0 || right.palm[0] >= 0) tell("its left is right");
			if (last)
				for (const side of ["left", "right"] as const) {
					const gone = new Vector3(...{ left, right }[side].palm).distanceTo(
						new Vector3(...last[side]),
					);
					if (gone > 0.07) tell(`a palm goes ${gone} at once`);
				}
			last = { left: left.palm, right: right.palm };
		}
		if (Math.abs(hit(drawn, above, down) - (2 - inside[1])) > 0.003)
			tell("its floor is not where what is in it lies");
		set(0);
		for (const [i, { matrixWorld }] of shapes(drawn).entries())
			for (const [k, much] of matrixWorld.elements.entries())
				if (Math.abs(much - shut[i]!.elements[k]!) > 1e-9)
					tell("it does not shut again");
		drawn.dispose();
	}
	expect(found.slice(0, 5)).toEqual([]);
});

test("what is in it has room there: its walls are round that, and its lid over it", () => {
	for (const own of asked(chest)) {
		const { thing, opens } = heldOf(chest, own);
		const [wide, high, deep] = opens!.room;
		expect(wide).toBeWithin(thing.size[0] * 0.7, thing.size[0]);
		expect(deep).toBeWithin(thing.size[2] * 0.7, thing.size[2]);
		expect(high).toBeWithin(thing.size[1] * 0.25, thing.size[1]);
	}
});

test("of what cannot be had it is the nearest that can, and what no two hands can hold is no prop", () => {
	const drawn = drawnBy(stool)({ high: 9, wood: "gold", hight: 1 });
	const { size } = stool({ high: stool.values.high.most });
	expect(heldOf(stool, { high: 9 }).thing.size).toEqual(size);
	drawn.dispose();
	expect(() => drawnBy(mug)()).toThrow("nobody can hold this: A mug");
});

test("on a stage a thing goes no further than it can be held, and is else the same", () => {
	for (const [name, make] of all) {
		const own = { chest, kettle: undefined, stool }[name];
		for (const [value, it] of Object.entries(make.values)) {
			if ("of" in it) continue;
			expect(it.usual).toBeWithin(it.least, it.most + 1e-9);
			const free = own?.values[value as never] as typeof it | undefined;
			if (free) expect(it).toEqual({ ...free, most: it.most });
			if (free) expect(it.most).toBeLessThanOrEqual(free.most);
		}
	}
	expect(heldOf(made.stool!.make, { high: 0.8 }).thing.size[1]).toBeCloseTo(
		0.6,
		3,
	);
	expect(made.stool!.make({ high: 0.3 }, 4)).toEqual(stool({ high: 0.3 }, 4));
});
