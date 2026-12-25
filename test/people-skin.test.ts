import { expect, test } from "bun:test";
import { type Asked, settled } from "../scripts/people/asked";
import type { Made } from "../scripts/people/person";
import { rigOf } from "../scripts/people/rig";
import { tailor } from "../scripts/people/wear";
import type { V3 } from "../scripts/people/wear-body";
import { garments } from "../scripts/people/wear-kinds";
import { padded } from "../scripts/people/wear-overs";
import { uncovered } from "./people-cover.fixture";
import { make, model } from "./people.fixture";

const wear = tailor(model, rigOf(model));
const plain = { top: "longTee", over: "none", bottom: "straight" };
const bodies: [name: string, who: Asked][] = [
	["the usual", { sex: 0, body: {} }],
	["the heaviest", { sex: -1, body: { weight: 3.2 } }],
	["the longest", { sex: 1, body: { weight: -3.5, height: 3 } }],
	["the strongest", { sex: 1, body: { muscle: 2.2 } }],
];
const slots = ["top", "over", "bottom"] as const;

for (const [name, who] of bodies) {
	/** The same body for all of them, but for what a stiff shoulder makes of it. */
	const all = new Map<string, Made>();
	for (const slot of slots)
		test(`on ${name} body skin is left out only where cloth lies over it, whatever the ${slot}`, () => {
			// A few corners at the edges look out past the cloth: from under the chin, or up out of a waist.
			const most = { neck: 0, trunk: 0 };
			for (const kind of garments[slot]) {
				const outfit = { ...plain, [slot]: kind.name };
				const person = settled({ seed: 5, age: 30, ...who, wear: outfit });
				const key = JSON.stringify(padded(person));
				const made = all.get(key) ?? make(person);
				all.set(key, made);
				const worn = wear(made, person);
				for (const { at } of worn.pieces)
					expect(at.every(Number.isFinite)).toBe(true);
				const bare = uncovered(
					model,
					made,
					worn,
					outfit.top === "turtleneck",
				).map((v): V3 => [Math.abs(model.at[v * 3]!), model.at[v * 3 + 1]!, 0]);
				const neck = bare.filter(([x, y]) => x < 0.1 && y > 1.44).length;
				// Not between the thighs or in the armpits, where skin faces skin.
				const trunk = bare.filter(
					([x, y]) => y > 0.9 && y <= 1.44 && (x < 0.12 || y < 1.2),
				).length;
				most.neck = Math.max(most.neck, neck);
				most.trunk = Math.max(most.trunk, trunk);
			}
			expect(most.neck).toBeLessThan(14);
			expect(most.trunk).toBeLessThan(14);
		}, 60_000);
}
