/** What a hole in the ground may be, in numbers and names alone; ./shape.ts says how it looks, and ./index.ts draws it. */
import type { Values } from "../../algorithms/values";
import type { PropPlan } from "../../play/registered";

/** How far the earth that lies round it goes to either side of its middle, how high, and how far before and behind it. */
export const SIZE = [1.04, 0.24, 0.88] as const;
/** How much room there is on its floor, and how high that is. */
export const ROOM = [0.6, 0.3, 0.34] as const;

export const asks = {
	ground: {
		means:
			"what it is dug in: earth, or the snow that lies on that, of which lumps are in what is flung out",
		usual: "earth",
		of: ["earth", "snow"],
	},
} as const satisfies Values;

export const dughole: PropPlan = {
	version: 1,
	means:
		"A place in the ground where something is buried: a patch of loose earth, until somebody at its mark digs there with a shovel and it is a hole with earth thrown up round it. What is in it can be picked up then; it begins open if something has been dug up there already. Whatever else is at its mark lies beside it",
	can: ["comeOpen"],
	alike: true,
	uses: ["dig"],
	values: asks,
	room: () => ({ size: SIZE, in: ROOM }),
};
