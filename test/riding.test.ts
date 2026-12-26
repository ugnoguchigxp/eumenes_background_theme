/** Who goes along in a wagon: they stand in it all the way, and it goes with them; its wheels turn and what draws it leaps. */
import { expect, test } from "bun:test";
import { Matrix4, Vector3 } from "three";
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

test("its wheels go as far round as it goes on, and feet come down to the ground at every leap", () => {
	const { size, rolls } = models.goatcart;
	const middle = [0, size[1] / 2, 0] as const;
	const { groups, set } = rolling(rolls, middle);
	const now = (part: keyof typeof groups, [x, y, z]: readonly number[]) =>
		new Vector3(x!, y! - middle[1], z!)
			.applyMatrix4(groups[part].matrix)
			.add(new Vector3(0, middle[1], 0));
	set(0);
	for (const { matrix } of Object.values(groups))
		for (const [i, much] of matrix.elements.entries())
			expect(much).toBeCloseTo(new Matrix4().elements[i]!, 9);
	const { axle, round } = rolls.wheels;
	const rim = [axle[0], axle[1] - round, axle[2]];
	set((Math.PI / 2) * round);
	// (What was below is behind after a quarter of a turn.)
	expect(now("wheels", rim).toArray()[1]).toBeCloseTo(axle[1], 6);
	expect(now("wheels", rim).z).toBeCloseTo(axle[2] - round, 6);
	const { stride, hips } = rolls.gallop;
	for (const leg of ["fore-a", "fore-b", "hind-a", "hind-b"] as const) {
		const [, on] = leg.startsWith("fore") ? hips.fore : hips.hind;
		const heights = Array.from({ length: 40 }, (_, i) => {
			set(5 + (i / 40) * stride);
			return now(leg, [0, 0, on]).y;
		});
		expect(Math.min(...heights)).toBeGreaterThan(-0.05);
		expect(Math.min(...heights)).toBeLessThan(0.07);
		expect(Math.max(...heights)).toBeGreaterThan(0.12);
	}
});
