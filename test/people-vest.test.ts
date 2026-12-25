/** What has no sleeves hangs down from under the arms, and does not stand out from them as a shelf does. */
import { expect, test } from "bun:test";
import { settled } from "../scripts/people/asked";
import { dresser } from "../scripts/people/dress";
import { anatomy, fitted } from "../scripts/people/wear-body";
import { garments } from "../scripts/people/wear-kinds";
import { Cloth } from "../scripts/people/wear-mesh";
import { torso } from "../scripts/people/wear-torso";
import { model } from "./people.fixture";

const { rig, dress } = dresser(model);
const bodies = [
	{ seed: 83, sex: -1, age: 82, body: { height: -1.5 } },
	{ seed: 21, sex: -1, age: 40, body: { height: -2.4 } },
	{ seed: 12, sex: 1, age: 30, body: {} },
	{ seed: 5, sex: -1, age: 50, body: { weight: 3 } },
];

test("a vest has no ledge under its arms, however small or stout they are", () => {
	const steep = bodies.flatMap((who) =>
		["knitVest", "waistcoat", "vest"].map((over) => {
			const wear = { top: "sweater", over, bottom: "straight" };
			const { made, pieces } = dress(settled({ ...who, wear }));
			const { at } = pieces.find(({ name }) => name === over)!;
			const arm = made.joints[rig.names.indexOf("left_arm") * 3 + 1]!;
			/** Half as wide as it is about so far below the shoulder. */
			const wide = (down: number) => {
				let most = 0;
				for (let v = 0; v < at.length; v += 3)
					if (Math.abs(arm - down - at[v + 1]!) < 0.015)
						most = Math.max(most, Math.abs(at[v]!));
				return most;
			};
			let most = 0;
			for (let down = 0.04; down < 0.3; down += 0.01)
				most = Math.max(most, wide(down + 0.04) - wide(down));
			return { over, seed: who.seed, most: +most.toFixed(3) };
		}),
	);
	expect(steep.filter(({ most }) => most > 0.05)).toEqual([]);
});

test("the foot of its armhole is round: lowest right under the arm, where it goes furthest out", () => {
	const body = anatomy(model, rig);
	for (const who of bodies)
		for (const over of ["knitVest", "waistcoat", "vest"]) {
			const { made } = dress(settled(who));
			const cloth = new Cloth();
			const { top } = garments.over.find(({ name }) => name === over)!;
			const [[corner, ...rest]] = torso(cloth, fitted(body, made), top!).holes;
			const at = (v: number) => cloth.at.slice(v * 3, v * 3 + 2);
			const [x, y] = at(corner!) as [number, number];
			const [out, low] = rest
				.map((v) => at(v) as [number, number])
				.reduce((a, b) => (b[1] < a[1] ? b : a));
			expect([over, who.seed, y - low > 0.025, out > x]).toEqual([
				over,
				who.seed,
				true,
				true,
			]);
		}
});
