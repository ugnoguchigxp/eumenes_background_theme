/**
 * Things of a household that lie in files (../parts/household), as people on a stage have to do with them: how large they
 * are and how a hand has them. Numbers alone; ./made-drawn.ts has the files fetched and draws them.
 */
import { block, meshOf, solid } from "../algorithms/solid";
import type { V } from "../algorithms/vector";
import type { heldFiles } from "../parts/household/held-files";
import type { StuffName } from "../parts/household/kinds";
import { alike, type Made, thing } from "../things/kit/thing";
import type { Staged } from "./made";

export type HouseholdFile = keyof typeof heldFiles;

/**
 * How it is held: one hand closes round it from the side; or it lies flat and one hand has it by its face, as far along
 * and so high as is said; or both hands have it at its ends.
 */
export type HeldBy =
	| "round"
	| "both"
	| { flat: readonly [x: number, y: number]; along?: V; about?: number };

function gripsOf([wide, high]: V, held: HeldBy): NonNullable<Made["grips"]> {
	if (held === "both")
		return {
			both: alike({ palm: [wide / 2, high / 2, 0], into: [-1, 0, 0] }),
		};
	if (held === "round")
		return {
			one: { palm: [wide / 2, high * 0.5, 0], into: [-1, 0, 0], about: wide },
		};
	const { flat, along, about = flat[1] } = held;
	const palm = [...flat, 0] as const;
	return { one: { palm, into: [0, -1, 0], about, ...(along && { along }) } };
}

/**
 * `size`: wide, high and deep, of what is in the file. `pours`: what, and where from; `uses`: what else one can do with it;
 * `within`: what it is of where it is bitten off.
 */
export function household(
	file: HouseholdFile,
	{
		means,
		size,
		held,
		pours,
		uses = {},
		within,
	}: {
		means: string;
		size: V;
		held: HeldBy;
		pours?: { at: V; stuff: StuffName };
		uses?: Made["uses"];
		within?: StuffName;
	},
): Staged {
	const [x, high, z] = [size[0] / 2, size[1], size[2] / 2];
	const room = solid();
	block(room, [-x, 0, -z], [x, high, z], 0);
	const shape = meshOf(room);
	return Object.assign(
		thing({
			means,
			values: {},
			make: () => ({
				// (As much as it takes up: what it looks like is in its file.)
				parts: [{ name: "room", stuff: "white-paint", shape }],
				grips: gripsOf(size, held),
				uses: { ...uses, ...(pours && { pour: { at: pours.at } }) },
				...(pours && {
					pours: { ...pours, way: [-0.3, 0.95, 0] as const },
				}),
			}),
		}),
		{
			file,
			...(held !== "both" && { hand: "one" as const }),
			...(within && { within }),
		},
	);
}
