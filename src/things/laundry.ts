import { meshOf, solid } from "../algorithms/solid";
import { rolled } from "./kit/cloths";
import { alike, thing } from "./kit/thing";

/** The rolls that one cloth is gathered into: how far each is turned, how far it lies from the middle, and how high up. */
const rolls = [
	{ turn: 0.1, off: -0.55, up: 0 },
	{ turn: -0.12, off: 0.55, up: 0 },
	{ turn: 0.04, off: 0, up: 0.72 },
] as const;

export const laundry = thing({
	means: "One piece of washing, gathered up in both hands: a cloth or a shirt",
	values: {
		wide: {
			means: "how far apart the hands are that have it",
			usual: 0.34,
			least: 0.24,
			most: 0.44,
		},
		stuff: {
			means: "what cloth it is",
			usual: "sheet",
			of: ["sheet", "cotton", "cotton-blue", "linen"],
		},
	},
	make({ wide, stuff }, chance) {
		const thick = 0.022 + wide * 0.13;
		const cloth = solid();
		for (const { turn, off, up } of rolls)
			rolled(cloth, {
				turn,
				off: off * thick,
				room: wide / 2,
				thick,
				up: thick * (0.52 + up),
				chance,
			});
		const high = thick * 0.9;
		return {
			parts: [{ name: "cloth", stuff, shape: meshOf(cloth) }],
			grips: {
				both: alike({ palm: [wide * 0.46, high, 0], into: [-1, 0, 0] }),
			},
			uses: { wash: { at: [0, high * 0.6, 0] } },
		};
	},
});
