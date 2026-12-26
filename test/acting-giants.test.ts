/** Who is asked for as several times as large goes, falls and looks as others do, only so much further. */
import { expect, test } from "bun:test";
import { join } from "node:path";
import { Color, Matrix4, Object3D, Vector3 } from "three";
import { skinOf } from "../scripts/people/paint";
import { readModel } from "../scripts/people/model";
import { bodiesOf, castOf } from "../scripts/play/acting";
import { footfallsOf } from "../scripts/play/acting/footfalls";
import { large } from "../scripts/play/acting/giants";
import { misasked } from "../scripts/play/asked";
import type { PersonNow, Step } from "../src/play";
import type { Around, PersonDrawn } from "../src/player";
import { asked } from "./acting.fixture";

const file = join(import.meta.dir, "../scripts/people/people.bin");
const model = readModel(await Bun.file(file).bytes());
const [who, TIMES] = [asked[0]! as Readonly<Record<string, unknown>>, 3];
const giant = { ...who, times: TIMES };

test("a giant is asked for by a number, and nobody is one unless they are", () => {
	expect(misasked(giant)).toEqual([]);
	expect(misasked({ ...who, times: 9 })).toHaveLength(1);
	expect(castOf(giant).times).toBe(TIMES);
	expect("times" in castOf(who)).toBeFalse();
});

test("a giant goes as many times as far, with as many steps", () => {
	const bodyOf = bodiesOf(model);
	const [small, tall] = [bodyOf(who), bodyOf(giant)];
	for (const name of ["speed", "reach", "front", "tall"] as const)
		expect(tall[name]! / small[name]!).toBeCloseTo(TIMES);
	const way = Array.from({ length: 61 }, (_, i): Step => {
		const pace = small.speed * Math.min(1, i / 8, (60 - i) / 8);
		return { when: i / 10, at: [0, 0], yaw: 0, gone: 0, pace };
	});
	for (const [i, step] of way.entries()) {
		const was = way[i - 1];
		if (was) step.gone = was.gone + (was.pace + step.pace) / 20;
		step.at = [0, step.gone];
	}
	const far = way.map((step) => ({
		...step,
		at: [step.at[0] * TIMES, step.at[1] * TIMES] as const,
		gone: step.gone * TIMES,
		pace: step.pace * TIMES,
	}));
	const footfalls = footfallsOf(model);
	const near = footfalls(who)(way, () => 0);
	const wide = footfalls(giant)(far, () => 0);
	expect(near.length).toBeGreaterThan(4);
	expect(wide.map(({ left }) => left)).toEqual(near.map(({ left }) => left));
	for (const [i, { second, at }] of wide.entries()) {
		expect(second).toBeCloseTo(near[i]!.second);
		expect(at[1]).toBeCloseTo(near[i]!.at[1] * TIMES);
	}
});

test("a giant stands where they are, and sees what is there where it is", () => {
	const there = new Vector3(4, 1.6, -2);
	const ground = (x: number, z: number) => 0.1 * x - 0.05 * z;
	const at = [2, 5] as const;
	/** Where what somebody small is told of comes to be on the stage, once it is drawn as large. */
	const seen: Vector3[] = [];
	const one = {
		object: new Object3D(),
		body: bodiesOf(model)(who),
		eyes: 1.6,
		stand(now: PersonNow, _: number, around: Around) {
			expect(now.at).toEqual(at);
			seen.push(
				around.seen("there"),
				new Vector3(2.5, around.groundAt(2.5, 5), 5),
				new Vector3(2, around.groundAt(2, 5), 5),
			);
		},
		hands: (into: Matrix4) => into.makeTranslation(2, 1, 5),
		bulks: () => [{ from: [0, 0, 0], to: [0, 1, 0], round: 0.1 }],
		head: () => ({ at: [0, 4, 0], round: 0.12, skin: 0.5 }),
		dispose() {},
	} as unknown as PersonDrawn;
	const drawn = large(one, TIMES);
	drawn.stand({ at, yaw: 0 }, 0, {
		seen: () => there.clone(),
		groundAt: ground,
	} as unknown as Around);
	drawn.object.updateMatrixWorld(true);
	const [thing, beside, foot] = seen.map((it) =>
		it.applyMatrix4(drawn.object.matrixWorld),
	) as [Vector3, Vector3, Vector3];
	expect(thing.distanceTo(there)).toBeLessThan(1e-9);
	expect(beside.y).toBeCloseTo(ground(beside.x, beside.z));
	expect(foot.toArray().map((it) => +it.toFixed(6))).toEqual([
		2,
		+ground(2, 5).toFixed(6),
		5,
	]);
	const hand = new Vector3().setFromMatrixPosition(drawn.hands(new Matrix4()));
	expect(hand.y - ground(2, 5)).toBeCloseTo(TIMES * (1 - ground(2, 5)));
	expect(drawn.eyes).toBeCloseTo(4.8);
	expect(drawn.head().round).toBeCloseTo(0.36);
	expect(large(one)).toBe(one);
});

test("a colour is laid over the skin that leaves it as light as it was", () => {
	const light = ({ r, g, b }: Color) => 0.3 * r + 0.59 * g + 0.11 * b;
	const own = skinOf(0.3, 0);
	const blue = skinOf(0.3, 0, 1, 210);
	expect(skinOf(0.3, 0, 0, 210).equals(own)).toBeTrue();
	expect(light(blue)).toBeCloseTo(light(own));
	expect(own.r).toBeGreaterThan(own.b);
	expect(blue.b).toBeGreaterThan(blue.r);
});
