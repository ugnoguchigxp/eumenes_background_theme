/**
 * Props that were modelled in Blender (scripts/stage-props), as people on a stage have to do with them: how large they
 * are, where hands go, how they open. Numbers and names alone; ./index.ts draws them.
 *
 * Metres, the foot at y = 0. +z looks at those who watch, and whoever holds the thing stands on the side of -z, their
 * left hand on the side of +x. The size of the files and that hands are on what they show, test/modelled.test.ts looks at.
 */
import { type Choice, mended } from "../../algorithms/values";
import type { V } from "../../algorithms/vector";
import type { PropPlan } from "../../play/registered";

export type Model = Pick<PropPlan, "version" | "means" | "can"> & {
	/** What people read. */
	label: string;
	/** A file for each word that may stand there, called by the model's own name and that word; without it there is one. */
	of?: Choice & { name: string };
	/** Of the largest of them, shut. */
	size: V;
	/** Where the left palm lies, and which way the thing is from there; the right one is across from it. */
	grip?: { palm: V; into: V };
	/** A lid that turns about the line along x through `at`, up to `most` radians; the left hand takes it at `edge`. */
	opens?: { at: V; most: number; edge: V; inside: V; room: V };
	/** It has its own foot under it, and stands as high as on a table. */
	raised?: true;
};

export const models = {
	casket: {
		version: 1,
		label: "飾り箱",
		means:
			"A casket on a stand of its own, with a cloth and a plate that says something of it: whoever opens it stands upright; nobody can carry it",
		can: ["open"],
		of: {
			name: "stuff",
			means: "what metal it is of, each made in a way of its own",
			usual: "gold",
			of: ["gold", "silver", "lead"],
		},
		size: [0.553, 0.833, 0.369],
		opens: {
			at: [0, 0.63, 0.147],
			most: 1.95,
			edge: [0.16, 0.638, -0.15],
			inside: [0, 0.446, 0],
			room: [0.42, 0.3, 0.24],
		},
		raised: true,
	},
	skull: {
		version: 1,
		label: "どくろ",
		means:
			"A skull with a letter rolled up in one eye; it looks at those who watch, whoever holds it",
		can: ["pickUp", "putDown"],
		size: [0.145, 0.209, 0.236],
		grip: { palm: [0.066, 0.115, -0.03], into: [-1, 0, 0] },
	},
	portrait: {
		version: 1,
		label: "絵姿",
		means:
			"A small painting in a frame, large enough for a face; whoever holds it shows it to those who watch",
		can: ["pickUp", "putDown"],
		of: {
			name: "shows",
			means: "whom it shows, and in what frame",
			usual: "lady",
			of: ["lady", "fool"],
		},
		size: [0.23, 0.29, 0.036],
		grip: { palm: [0.115, 0.12, 0], into: [-1, 0, 0] },
	},
	scales: {
		version: 1,
		label: "天秤の台",
		means:
			"Scales with a weight of one pound, and a knife, on a small table with a dark cloth, as in a court; nobody can take any of it",
		can: [],
		size: [0.606, 1.147, 0.487],
		raised: true,
	},
} as const satisfies Record<string, Model>;
export type ModelName = keyof typeof models;

/** What the file is called that one of them is drawn from. */
export function fileOf(
	name: ModelName,
	asked: Readonly<Record<string, unknown>> = {},
) {
	const { of }: Model = models[name];
	if (!of) return name;
	const word = mended({ [of.name]: of }, asked)[of.name] ?? of.usual;
	return `${name}-${word}`;
}

/** The same as whoever writes a script and whoever checks it have to know them. */
export const modelPlans: Readonly<Record<string, PropPlan>> =
	Object.fromEntries(
		Object.entries<Model>(models).map(
			([name, { version, means, can, of, size, opens }]) => [
				name,
				{
					version,
					means,
					can,
					...(of && {
						values: {
							[of.name]: { means: of.means, usual: of.usual, of: of.of },
						},
					}),
					room: () => ({ size, ...(opens && { in: opens.room }) }),
				},
			],
		),
	);
