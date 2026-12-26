/** Who goes along in a wagon: they stand in it all the way, and it goes with them; its wheels turn and what draws it leaps. */
import { expect, test } from "bun:test";
import { type Accessor, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { Group, Matrix4, Object3D, Vector3 } from "three";
import type { V } from "../src/algorithms/vector";
import { goatOf } from "../src/props/goats/gait";
import { models } from "../src/props/modelled/plans";
import { rolling } from "../src/props/modelled/rolling";
import { far, type Given, played, wrong } from "./acted.fixture";
import type { sceneAt } from "../src/play";
import type { Loose } from "./play.fixture";

const [FROM, TO] = ["trail-start", "trail-end"];
const goes = (who: string, to: string, more: Loose = {}): Loose => ({
	do: "walk",
	who,
	to,
	...more,
});
const both = [goes("ann", TO), goes("ben", `${TO}-beside`, { beside: "ann" })];
const on: Given = {
	stage: "mountain-trail",
	at: { ann: FROM, ben: `${FROM}-beside`, cart: FROM },
	props: { cart: "goatcart" },
};
const { speed } = models.goatcart.carries;
const cartIn = ({ things }: ReturnType<typeof sceneAt>) => {
	const it = things.get("cart")!;
	if (!("yaw" in it)) throw new Error("somebody has it");
	return it;
};

test("two go along in it side by side, always as fast, and on nobody's feet", () => {
	const { person, move, at } = played([both], on);
	const [ann, ben] = [move("ann", "walk"), move("ben", "walk")];
	expect([ann.from, ann.to]).toEqual([ben.from, ben.to]);
	const long = ann.to - ann.from;
	expect(long).toBeGreaterThan(6);
	expect(long).toBeLessThan(9);
	let gone = 0;
	for (let t = ann.from; t < ann.to; t += 0.1) {
		const [one, other] = [person("ann", t), person("ben", t)];
		expect(one.walk).toBeUndefined();
		expect(other.walk).toBeUndefined();
		expect(far(one.at, other.at)).toBeCloseTo(0.96, 2);
		const cart = cartIn(at(t));
		expect(far(cart.at, one.at)).toBeCloseTo(models.goatcart.carries.ahead, 2);
		expect(cart.afloat).toBeFalse();
		if (t > ann.from + 0.2 && t < ann.to - 0.2)
			expect((cart.rolled![0] - gone) / 0.1).toBeCloseTo(speed, 0);
		gone = cart.rolled![0];
	}
	expect(gone).toBeGreaterThan(20);
	// (Who draws it comes to stand.)
	expect(cartIn(at(ann.to - 0.001)).rolled![1]).toBeCloseTo(0, 1);
});

test("it goes on from where it has come to, and stays where nobody goes along in it", () => {
	const back = [
		goes("ann", FROM),
		goes("ben", `${FROM}-beside`, { beside: "ann" }),
	];
	expect(
		wrong([both], { ...on, next: { begins: "as-left", beats: [back] } }),
	).toEqual([]);
	const left = played([[goes("ben", `${TO}-beside`)]], on);
	expect(
		left.person("ben", left.move("ben", "walk").from + 1).walk,
	).toBeDefined();
	expect(left.at(left.table.to - 0.01).things.get("cart")).toEqual(
		left.at(left.table.from).things.get("cart"),
	);
});

test("it is cut to as it goes, with nobody in its way, and away from again", () => {
	const of = (beats: Loose[][], at: Loose = {}) =>
		wrong(beats, { ...on, at: { ...on.at, ...at } }).map(([, kind]) => kind);
	const says = [{ do: "say", who: "ben", text: "There it is." }];
	expect(of([both])).toEqual([]);
	expect(of([[...both, ...says]])).toEqual([]);
	expect(of([both, says])).toEqual(["rides"]);
	expect(of([says, both])).toEqual(["rides"]);
	expect(of([[both[0]!, goes("ben", "trail-middle")]])).toEqual(["rides"]);
	// (Who comes along beside them is named as such.)
	expect(
		of([[goes("ben", `${TO}-beside`), goes("ann", TO, { beside: "ben" })]]),
	).toEqual(["leads"]);
	const crossed = (ben: string) =>
		wrong([[goes("ann", "right")]], {
			...on,
			stage: "log-yard",
			at: { ann: "left", cart: "left", ben },
		}).map(([, kind]) => kind);
	expect(crossed("centre")).toEqual(["inTheWay"]);
	expect(crossed("back")).toEqual([]);
	// It takes nobody to where they are already.
	const stays = played([[goes("ann", FROM)]], on);
	expect(stays.move("ann", "walk")).not.toHaveProperty("rides");
	expect(stays.at(stays.table.to).things.get("cart")).not.toHaveProperty(
		"rolled",
	);
});

const { size, rolls } = models.goatcart;
const middle = [0, size[1] / 2, 0] as const;
/** What draws it, as it is not seen: each has gone so far up and on. */
const drawnBy = (
	set: (gone: number, left: number) => (readonly [number, number])[],
) =>
	rolling(rolls, middle, {
		object: new Group(),
		ready: Promise.resolve(),
		set: (gone, left = Infinity) => set(gone, left),
		dispose() {},
	});
const goneTo = (
	{ groups }: ReturnType<typeof drawnBy>,
	part: keyof ReturnType<typeof drawnBy>["groups"],
	[x, y, z]: readonly number[],
) =>
	new Vector3(x!, y! - middle[1], z!)
		.applyMatrix4(groups[part].matrix)
		.add(new Vector3(0, middle[1], 0));

test("its wheels go as far round as it goes on, and what it is drawn by goes with those who draw it", () => {
	let now: (readonly [number, number])[] = [
		[0, 0],
		[0, 0],
	];
	const wagon = drawnBy(() => now);
	for (const { matrix } of Object.values(wagon.groups))
		for (const [i, much] of matrix.elements.entries())
			expect(much).toBeCloseTo(new Matrix4().elements[i]!, 9);
	const { axle, round } = rolls.wheels;
	const rim = [axle[0], axle[1] - round, axle[2]];
	wagon.set((Math.PI / 2) * round);
	// (What was below is behind after a quarter of a turn.)
	expect(goneTo(wagon, "wheels", rim).y).toBeCloseTo(axle[1], 6);
	expect(goneTo(wagon, "wheels", rim).z).toBeCloseTo(axle[2] - round, 6);
	now = [
		[0.05, 0.02],
		[-0.03, -0.04],
	];
	wagon.set(5);
	const { at, yoke, pole } = rolls.team;
	for (const [i, [x]] of at.entries()) {
		const over = goneTo(wagon, "yoke", [x, yoke[1], yoke[2]]);
		expect(over.x).toBeCloseTo(x, 2);
		expect(over.y).toBeCloseTo(yoke[1] + now[i]![0], 2);
		expect(over.z).toBeCloseTo(yoke[2] + now[i]![1], 2);
	}
	// (The pole stays where it is hung, and goes through the ring in the middle of the yoke.)
	const hung = goneTo(wagon, "pole", pole);
	for (const [i, much] of hung.toArray().entries())
		expect(much).toBeCloseTo(pole[i]!, 9);
	const [end, ring] = [
		goneTo(wagon, "pole", yoke),
		goneTo(wagon, "yoke", yoke),
	];
	expect(end.y).toBeCloseTo(ring.y, 2);
});

const FEET = ["front_toe_l", "front_toe_r", "hind_toe_l", "hind_toe_r"];
/** A goat as its file has it: its bones, and its skin where those have it. */
async function goatRead() {
	await MeshoptDecoder.ready;
	const io = new NodeIO()
		.registerExtensions(ALL_EXTENSIONS)
		.registerDependencies({ "meshopt.decoder": MeshoptDecoder });
	const { default: path } = await import(
		"../src/props/goats/assets/goats.glb",
		{ with: { type: "file" } }
	);
	const root = (await io.read(path)).getRoot();
	const [skin] = root.listSkins();
	const names = skin!.listJoints().map((it) => it.getName());
	const bones = skin!.listJoints().map((it) => {
		const bone = new Object3D();
		bone.position.fromArray(it.getTranslation());
		return bone;
	});
	const all = new Object3D();
	for (const [i, it] of skin!.listJoints().entries()) {
		const over = names.indexOf(it.getParentNode()?.getName() ?? "");
		(bones[over] ?? all).add(bones[i]!);
	}
	all.updateMatrixWorld(true);
	const places = Object.fromEntries(
		bones.map((it, i) => [
			names[i]!,
			new Vector3().setFromMatrixPosition(it.matrixWorld).toArray() as V,
		]),
	);
	const bound = skin!.getInverseBindMatrices()!;
	const binds = bones.map((_, i) =>
		new Matrix4().fromArray(bound.getElement(i, [])),
	);
	const coat = root
		.listMeshes()[0]!
		.listPrimitives()
		.find((it) => it.getMaterial()!.getName() === "coat")!;
	const [at, of, hold] = ["POSITION", "JOINTS_0", "WEIGHTS_0"].map((it) =>
		coat.getAttribute(it)!,
	) as [Accessor, Accessor, Accessor];
	/** The corners that it stands on. */
	const soles = Array.from({ length: at.getCount() }, (_, v) => {
		const [bone, much] = [of.getElement(v, []), hold.getElement(v, [])];
		const held = much
			.map((it, k) => [bone[k]!, it] as const)
			.filter(([, it]) => it > 0);
		return { own: new Vector3().fromArray(at.getElement(v, [])), held };
	}).filter(
		({ own, held: [first] }) =>
			own.clone().applyMatrix4(binds[first![0]]!).y +
				places[names[first![0]]!]![1] <
			0.03,
	);
	const goat = goatOf(places);
	const root0 = bones[names.indexOf("root")]!;
	const { y } = root0.position;
	return {
		places,
		goat,
		/** Has it be as it is there: where each foot and the lowest of its skin are. */
		posed(...asked: Parameters<typeof goat>) {
			const { turns, up } = goat(...asked);
			for (const [name, turn] of Object.entries(turns))
				bones[names.indexOf(name)]!.rotation.set(...turn);
			root0.position.y = y + up;
			all.updateMatrixWorld(true);
			const to = bones.map((it, i) =>
				it.matrixWorld.clone().multiply(binds[i]!),
			);
			const lowest = () =>
				Math.min(
					...soles.map(({ own, held }) =>
						held.reduce(
							(sum, [bone, much]) =>
								sum + much * own.clone().applyMatrix4(to[bone]!).y,
							0,
						),
					),
				);
			const feet = FEET.map((name) =>
				new Vector3().setFromMatrixPosition(
					bones[names.indexOf(name)]!.matrixWorld,
				),
			);
			return { feet, lowest, turns };
		},
	};
}

test("the goats leap: a foot that is down stays where it is, and all are down where they set out and come to stand", async () => {
	const { posed, places } = await goatRead();
	const stood = FEET.map((name) => places[name]!);
	const STEP = 0.02;
	for (const more of [0, 1])
		for (const all of [0.3, 1.1, 2.6, 7.3, 21.9]) {
			for (const gone of [0, all]) {
				const { feet, lowest } = posed(gone, all - gone, 0, more);
				for (const [i, { y, z }] of feet.entries()) {
					expect(y).toBeCloseTo(stood[i]![1], 3);
					expect(z).toBeCloseTo(stood[i]![2], 3);
				}
				expect(lowest()).toBeCloseTo(0, 1);
			}
			const highest = [0, 0, 0, 0];
			const downs = [0, 0, 0, 0];
			let before: Vector3[] | undefined;
			for (let gone = 0; gone <= all; gone += STEP) {
				const { feet } = posed(gone, all - gone, 0, more);
				for (const [i, foot] of feet.entries()) {
					const up = foot.y - stood[i]![1];
					expect(up).toBeGreaterThan(-0.004);
					highest[i] = Math.max(highest[i]!, up);
					const last = before?.[i];
					if (last && up < 0.002 && last.y - stood[i]![1] < 0.002) {
						downs[i]! += STEP;
						// (On the ground that goes by below it.)
						expect(Math.abs(foot.z + STEP - last.z)).toBeLessThan(0.0015);
					}
				}
				before = feet;
			}
			if (all < 5) continue;
			for (const it of highest) expect(it).toBeGreaterThan(0.12);
			for (const it of downs) expect(it / all).toBeWithin(0.25, 0.45);
		}
});

test("the two do not leap as one, no hoof goes into the ground, and the yoke lies on both all the way", async () => {
	const { posed, goat, places } = await goatRead();
	const { withers } = places;
	const all = 22;
	const wagon = drawnBy((gone, left) =>
		[0, 1].map((more) => {
			const { yoke } = goat(gone, left, 0, more);
			return [yoke[0] - withers![1], yoke[1] - withers![2]] as const;
		}),
	);
	const { at, yoke } = rolls.team;
	let apart = 0;
	for (let gone = 0; gone <= all; gone += 0.37) {
		const [one, other] = [0, 1].map((more) => posed(gone, all - gone, 0, more));
		apart = Math.max(apart, Math.abs(one!.feet[2]!.z - other!.feet[2]!.z));
		wagon.set(gone, all - gone);
		for (const [i, [x, , z]] of at.entries()) {
			const { lowest } = posed(gone, all - gone, 0, i);
			expect(lowest()).toBeGreaterThan(-0.012);
			const [up, on] = goat(gone, all - gone, 0, i).yoke;
			const over = goneTo(wagon, "yoke", [x, yoke[1], yoke[2]]);
			expect(over.y - up).toBeCloseTo(yoke[1] - withers![1], 2);
			expect(over.z - on - z).toBeCloseTo(yoke[2] - withers![2] - z, 2);
		}
	}
	expect(apart).toBeGreaterThan(0.3);
});
