/** What the rules have to know of the people and the ground, as those who draw them have it. */
import { join } from "node:path";
import { groundAt as grove } from "../../src/stages/bamboo-path/ground";
import { groundAt as pond } from "../../src/stages/garden-pond/ground";
import { planned, standsAt } from "../../src/algorithms/grounds";
import {
	type PresetName,
	presets,
	sceneryOf,
} from "../../src/stages/grounds/presets";
import { gridOf, standing } from "../../src/stages/river-bank/land";
import {
	groundAt as station,
	stationStages,
} from "../../src/stages/station/plan";
import { groundAt as trail } from "../../src/stages/mountain-trail/ground";
import { groundAt as shops } from "../../src/stages/steam-street/ground";
import { groundAt as square } from "../../src/stages/stone-square/ground";
import { groundAt as veranda } from "../../src/stages/temple-veranda/ground";
import { groundAt as basin } from "../../src/stages/waterfall-basin/ground";
import { known } from "../../src/play/registered";
import { castOf } from "../play/acting";
import { builtOf } from "../play/acting/built";
import { largeBody } from "../play/acting/giants";
import { dresser, readModel } from "../play/acting/people";
import type { Judged } from "./works";
import type { Acting } from "./rules";

const model = join(import.meta.dir, "../people/people.bin");

/** By stage; the floors of the houses are flat. */
type Ground = (
	x: number,
	z: number,
	/** What is asked of the stage. */
	values?: Readonly<Record<string, unknown>>,
) => number;
export const grounds = {
	"river-bank": standing(gridOf()),
	"old-house": () => 0,
	kitchen: () => 0,
	room: () => 0,
	cockpit: () => 0,
	"garden-pond": pond,
	"stone-square": square,
	"temple-veranda": veranda,
	"waterfall-basin": basin,
	"mountain-trail": trail,
	"bamboo-path": grove,
	"steam-street": shops,
	...Object.fromEntries(
		stationStages.map((name): [string, Ground] => [
			name,
			(x, z, values) => station(name, x, z, values),
		]),
	),
	...Object.fromEntries(
		Object.entries(presets).map(([name, { layout, look }]) => [
			name,
			standsAt(planned(layout, sceneryOf(name as PresetName), look)),
		]),
	),
} satisfies Readonly<Record<string, Ground>>;
const all: Readonly<Record<string, Ground>> = grounds;

export async function actingOf() {
	const people = readModel(await Bun.file(model).bytes());
	const { rig, dress } = dresser(people);
	const groundAt: Acting["groundAt"] = (stage, x, z, values) =>
		known(all, stage, "ground of a stage")(x, z, values);
	return ({ judged: { work } }: Judged): Acting => {
		const cast = work.cast.map(({ id, person }) => {
			const asked = castOf(person);
			const { times = 1 } = asked;
			const dressed = dress(asked);
			const { at, height } = dressed.made;
			const { body, eyes } = builtOf(rig, dressed);
			// From the chin to the top of the head, on the very corners that are drawn: hair and hats are not in it.
			const head = height - at[people.marks.chin! * 3 + 1]!;
			return {
				id,
				body: largeBody(body, times),
				eyes: eyes * times,
				head: head * times,
			};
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
