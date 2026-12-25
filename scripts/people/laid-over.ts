/** What is laid over the clothes when somebody is dressed: capes, aprons and bags. */
import type { Person } from "./asked";
import { apron } from "./aprons";
import { cape, clasp } from "./capes";
import { metals } from "./choices";
import { overBody } from "./over-body";
import type { Made } from "./person";
import type { Piece } from "./piece";
import type { Rig } from "./rig";
import { carried } from "./slung";

/** Each lies on what was laid before it. */
export function layer(rig: Rig) {
	return (made: Made, { wear }: Person, worn: Piece[]) => {
		const out: Piece[] = [];
		const add = (make: (over: ReturnType<typeof overBody>) => Piece[]) =>
			out.push(...make(overBody(rig, made, [...worn, ...out])));
		if (wear.waist !== "none")
			add((over) => apron(over, wear.waist, wear.waistColour));
		if (wear.slung !== "none")
			add((over) => carried(over, wear.slung, wear.slungColour, metals[1]));
		if (wear.shoulders !== "none")
			add((over) => [
				...cape(over, wear.shoulders, wear.shouldersColour, wear.trimColour),
				...clasp(over, wear.shoulders, metals[0]),
			]);
		/** Hair falls over all but what is on the back. */
		const over = out.filter(
			({ name }) => name !== "slung" || wear.slung !== "rucksack",
		);
		return { pieces: out, over };
	};
}
