/** What the rules have to know of the people and the ground, as those who draw them have it. */
import { join } from "node:path";
import { groundAt as pond } from "../../src/stages/garden-pond/ground";
import { planned, standsAt } from "../../src/algorithms/grounds";
import {
	type PresetName,
	presets,
	sceneryOf,
} from "../../src/stages/grounds/presets";
import { gridOf, standing } from "../../src/stages/river-bank/land";
import { groundAt as platform } from "../../src/stages/station-platform/ground";
import { groundAt as square } from "../../src/stages/stone-square/ground";
import { groundAt as veranda } from "../../src/stages/temple-veranda/ground";
import { groundAt as basin } from "../../src/stages/waterfall-basin/ground";
import { known } from "../../src/play/registered";
import { castOf } from "../play/acting";
import { builtOf } from "../play/acting/built";
import { dresser, readModel } from "../play/acting/people";
import type { Judged } from "./works";
import type { Acting } from "./rules";

const model = join(import.meta.dir, "../people/people.bin");

/** By stage; the floors of the houses are flat. */
export const grounds = {
	"river-bank": standing(gridOf()),
	"old-house": () => 0,
	kitchen: () => 0,
	room: () => 0,
	"garden-pond": pond,
	"station-platform": platform,
	"stone-square": square,
	"temple-veranda": veranda,
	"waterfall-basin": basin,
	...Object.fromEntries(
		Object.entries(presets).map(([name, { layout, look }]) => [
			name,
			standsAt(planned(layout, sceneryOf(name as PresetName), look)),
		]),
	),
};

export async function actingOf() {
	const people = readModel(await Bun.file(model).bytes());
	const { rig, dress } = dresser(people);
	const groundAt: Acting["groundAt"] = (stage, x, z) =>
		known(grounds, stage, "ground of a stage")(x, z);
	return ({ judged: { work } }: Judged): Acting => {
		const cast = work.cast.map(({ id, person }) => {
			const dressed = dress(castOf(person));
			const { at, height } = dressed.made;
			const { body, eyes } = builtOf(rig, dressed);
			// From the chin to the top of the head, on the very corners that are drawn: hair and hats are not in it.
			const head = height - at[people.marks.chin! * 3 + 1]!;
			return { id, body, eyes, head };
		});
		const each = <K extends "body" | "eyes" | "head">(of: K) =>
			Object.fromEntries(cast.map((one) => [one.id, one[of]]));
		return {
			bodies: each("body"),
			eyes: each("eyes"),
			heads: each("head"),
			groundAt,
		} as Acting;
	};
}
