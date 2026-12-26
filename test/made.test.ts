/** Things that a function makes, as props of a stage: how they are held, how they open, and that they are drawn just so. */
import { expect, test } from "bun:test";
import { Box3, type Mesh, type Object3D, Raycaster, Vector3 } from "three";
import { made, plans } from "../scripts/play/made";
import { anyOf } from "../scripts/things/all";
import { randomOf } from "../src/algorithms/random";
import type { V } from "../src/algorithms/vector";
import type { PropDrawn } from "../src/player";
import { heldOf, type Staged } from "../src/props/made";
import { drawnBy } from "../src/props/made-drawn";
import { chest } from "../src/things/chest";
import type { Grip } from "../src/things/kit/thing";
import { monument } from "../src/things/monument";
import { stool } from "../src/things/stool";

const all = Object.entries(made).map(([name, { make }]): [string, Staged] => [
	name,
	make,
]);
const asked = (make: Staged, many = 12) => {
	const chance = randomOf(5);
	return [{}, ...Array.from({ length: many }, () => anyOf(make, chance))];
};
/** What is drawn of it, see-through or not, without the lines round it and what is not seen now, such as water from a tap. */
const shapes = ({ object }: Pick<PropDrawn, "object">) => {
	const found: Mesh[] = [];
	object.updateMatrixWorld(true);
	object.traverseVisible((it: Object3D) => {
		const mesh = it as Mesh;
		if (mesh.isMesh && mesh.receiveShadow) found.push(mesh);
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
	async (name, make) => {
		const found: string[] = [];
		for (const own of asked(make)) {
			const tell = (what: string) =>
				found.push(`${name} ${JSON.stringify(own)}: ${what}`);
			const drawn = drawnBy(make)(own);
			await drawn.ready;
			const { size } = heldOf(make, own);
			const box = new Box3();
			for (const { geometry } of shapes(drawn)) {
				geometry.computeBoundingBox();
				box.union(geometry.boundingBox!);
			}
			const wide = box.getSize(new Vector3());
			for (const [k, much] of size.entries())
				// (Of what is in a file it is written down, to a tenth of a millimetre.)
				if (Math.abs(wide.getComponent(k) - much) > (make.file ? 2e-4 : 1e-5))
					tell(`it is ${wide.toArray()} and not ${size}`);
			if (Math.abs(box.min.y + drawn.lies) > 5e-4)
				tell(`its foot is at ${box.min.y}, and it lies ${drawn.lies} high`);
			if (drawn.floats > drawn.lies || drawn.floats < drawn.lies - size[1])
				tell("it floats over the water, or under it");
			const { left, right } = drawn.grips;
			if (drawn.works) {
				if (left || right) tell("somebody can carry it");
				for (const much of [0, 0.5, 1]) {
					drawn.turns!(much);
					for (const shuts of [false, true]) {
						const { tips, ...grip } = drawn.works(much, shuts);
						// (A finger presses with its tip or with the inside of it.)
						const ways = tips ? [grip.into, grip.along!] : [grip.into];
						const far = Math.min(
							...ways.map((into) => off(drawn, { ...grip, into })),
						);
						if (far > 0.005) tell(`${much}: a hand is ${far} off`);
					}
				}
				drawn.dispose();
				continue;
			}
			// (What floats is in nobody's, nor is what one walks on.)
			const { draught, underfoot } = make(own);
			if (
				draught !== undefined || underfoot
					? left || right
					: make.hand
						? left
						: !left || !right
			)
				tell("it is in the wrong hands");
			if (left && right && (left.palm[0] <= 0 || right.palm[0] >= 0))
				tell("its left is right");
			if (left && Math.abs(left.palm[1]) > 0.1001)
				tell("it is held far off its middle");
			for (const grip of [left, right])
				if (grip && off(drawn, grip) > 0.005)
					tell(`a palm is ${off(drawn, grip)} off`);
			if (make.hand) {
				const { palm, into, along, about } = right!;
				const [far, on] = [new Vector3(...into), new Vector3(...along!)];
				if (Math.abs(far.dot(on)) > 1e-9) tell("the hand is bent");
				// (And from its other side too, if the left hand has it from there.)
				const to = new Vector3(...palm).addScaledVector(far, about ?? 0);
				const other = {
					palm: to.toArray() as unknown as Grip["palm"],
					into: far.negate().toArray() as unknown as Grip["into"],
				};
				if (drawn.grips.hangs && off(drawn, other) > 0.005)
					tell(`the left palm is ${off(drawn, other)} off`);
			}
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

test("what no two hands can hold is no prop", () => {
	expect(() => drawnBy(monument)()).toThrow("nobody can hold this: ");
});

test("on a stage a thing goes no further than it can be held, and of what cannot be had it is the nearest that can", () => {
	for (const { make } of Object.values(made))
		for (const it of Object.values(make.values))
			if ("least" in it) expect(it.usual).toBeWithin(it.least, it.most + 1e-9);
	const { make } = made.stool!;
	const { high } = make.values as typeof stool.values;
	expect(high).toEqual({ ...stool.values.high, most: 0.6 as never });
	expect(make({ high: 0.3 }, 4)).toEqual(stool({ high: 0.3 }, 4));
	const highest = stool({ high: 0.6 });
	const drawn = drawnBy(make)({ high: 9, wood: "gold", hight: 1 });
	expect(drawn.lies).toBeCloseTo(heldOf(stool, { high: 0.6 }).middle, 9);
	drawn.dispose();
	expect(make({ high: 0.7, constructor: "x" })).toEqual(highest);
	expect(plans.stool!.room!({ high: 9 }).size[1]).toBe(highest.size[1]);
});

test("what is said to be alike from both sides is, while it is shut", () => {
	const alike = Object.values(made).filter((it) => it.alike);
	expect(alike).not.toEqual([]);
	/** Where its corners are, to a tenth of a millimetre, whichever way it is turned. */
	const corners = (drawn: PropDrawn, turned: 1 | -1) =>
		new Set(
			shapes(drawn).flatMap(({ geometry }) => {
				const { array } = geometry.getAttribute("position");
				return Array.from({ length: array.length / 3 }, (_, i) =>
					[
						turned * array[i * 3]!,
						array[i * 3 + 1]!,
						turned * array[i * 3 + 2]!,
					]
						.map((v) => Math.round(v * 1e4) + 0)
						.join(),
				);
			}),
		);
	for (const { make } of alike)
		for (const own of asked(make)) {
			const drawn = drawnBy(make)(own);
			const [one, other] = [corners(drawn, 1), corners(drawn, -1)];
			// (A few lie right between two tenths.)
			const lone = [...one].filter((it) => !other.has(it));
			expect(lone.length).toBeLessThan(one.size / 50);
			const { left, right } = drawn.grips;
			for (const [i, much] of left!.palm.entries())
				expect(right!.palm[i]).toBeCloseTo(i === 1 ? much : -much, 9);
			drawn.dispose();
		}
});

test("what the check knows of a thing's room is what is drawn", () => {
	const { size, in: room } = plans.chest!.room!({ wide: 0.4 });
	for (const [i, much] of chest({ wide: 0.4 }).size.entries())
		expect(size[i]).toBeCloseTo(much, 5);
	// Something that stands out to one side takes as much to the other: it lies by its middle.
	// (Its spout is on the left of whoever has a kettle in their right hand.)
	const far = Math.max(
		...made
			.kettle!.make({ spout: 0.09 })
			.parts.flatMap(({ shape: { position } }) =>
				Array.from(position).filter((_, i) => i % 3 === 2),
			),
	);
	const [broad] = plans.kettle!.room!({ spout: 0.09 }).size;
	expect(broad).toBeCloseTo(2 * far, 5);
	const { opens } = heldOf(chest, { wide: 0.4 });
	expect(room).toEqual(opens!.room);
	for (const [i, much] of room!.entries())
		expect(much).toBeWithin(size[i]! * 0.5, size[i]!);
});
