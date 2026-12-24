import { counted, positive, seeded, within } from "../limits";
import type { Lot } from "./building";
import { forms, skinNames, uses } from "./kinds";
import { sides } from "./law";

/** The years this law and these skins are of. */
export const YEARS = [1974, 2016] as const;

function oneOf(what: string, value: unknown, of: readonly string[]) {
	if (!of.includes(value as string))
		throw new RangeError(`${what} is one of ${of.join(", ")}, not ${value}`);
}

/** Stops a lot that no sound building comes of. */
export function check(lot: Lot, seed: number) {
	seeded(seed);
	within("width", lot.width, 6, 250);
	within("depth", lot.depth, 12, 250);
	counted("year", lot.year, ...YEARS);
	counted("floors", lot.floors, 1, 110);
	oneOf("use", lot.use, uses);
	if (lot.form !== undefined) oneOf("form", lot.form, forms);
	if (lot.skin !== undefined) oneOf("skin", lot.skin, skinNames);
	if (typeof lot.streets?.front !== "number")
		throw new RangeError(
			"streets.front is a width: a lot has a street before it",
		);
	for (const side of sides) {
		const street = lot.streets[side];
		if (street === undefined) continue;
		positive(`streets.${side}`, street);
		within(`streets.${side}`, street, 6, 60);
	}
}
