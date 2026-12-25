/**
 * Props that were modelled in Blender (scripts/stage-props), as people on a stage have to do with them: how large they
 * are, where hands go, how they open. Numbers and names alone; ./index.ts draws them.
 *
 * Metres, the foot at y = 0. +z looks at those who watch, and whoever holds the thing stands on the side of -z, their
 * left hand on the side of +x. The size of the files and that hands are on what they show, test/modelled.test.ts looks at.
 */
import { type Choice, mended } from "../../algorithms/values";
import type { V } from "../../algorithms/vector";
import type { PropPlan, Worn } from "../../play/registered";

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
	/**
	 * What comes off by itself once it has been struck, all that is not the rest of it: to where it falls from where it was
	 * (`by`), turned so far about a line through `at`, and with a hop so high on the way. A thing may be in it (`inside`,
	 * `room`), which is seen then. It has been cut through over its middle.
	 */
	falls?: {
		at: V;
		about: V;
		most: number;
		by: V;
		hops: number;
		inside?: V;
		room?: V;
	};
	/** It has its own foot under it, and stands as high as on a table. */
	raised?: true;
	/** One can have it on. */
	wears?: Worn;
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
	bicycle: {
		version: 1,
		label: "自転車",
		means:
			"A bicycle on its stand, its chain come off, with a gas mask hung on its bar; nobody can ride it or take any of it",
		can: [],
		size: [1.54, 0.902, 0.622],
	},
	radiator: {
		version: 1,
		label: "暖房器とカップ",
		means:
			"A radiator with a mug on it that is chained and locked to its pipe; nobody can take any of it",
		can: [],
		size: [0.756, 0.866, 0.252],
	},
	teleprinter: {
		version: 1,
		label: "文字を送る機械",
		means:
			"A machine on a desk of its own that writes to somebody elsewhere, with a long paper out of it; whoever writes stands behind it",
		can: [],
		size: [0.6, 1.034, 0.516],
		raised: true,
	},
	podium: {
		version: 1,
		label: "解答台",
		means:
			"A stand to answer questions behind, as in a game before people, with a lamp on its lid and a hollow under it in which something may lie: whoever opens it stands upright; nobody can carry it",
		can: ["open"],
		of: {
			name: "sign",
			means: "which sign is on its front, each with a colour of its own",
			usual: "ring",
			of: ["ring", "wedge"],
		},
		size: [0.5, 0.796, 0.322],
		opens: {
			at: [0, 0.63, 0.152],
			most: 1.95,
			edge: [0.16, 0.638, -0.155],
			inside: [0, 0.446, 0],
			room: [0.42, 0.3, 0.24],
		},
		raised: true,
	},
	"winding-key": {
		version: 1,
		label: "ぜんまいの鍵",
		means:
			"A key to wind up clockwork with, as large as a face; whoever holds it shows it to those who watch",
		can: ["pickUp", "putDown"],
		size: [0.272, 0.272, 0.056],
		grip: { palm: [0.137, 0.196, 0], into: [-1, 0, 0] },
	},
	feast: {
		version: 1,
		label: "ごちそうの食卓",
		means:
			"A table with an ox roasted whole, eight salmon and three casks of mead, or with what is left when all of it has been eaten; whoever eats stands behind it, nobody can take any of it",
		can: [],
		of: {
			name: "left",
			means: "whether all of it is still there, or only bones and empty casks",
			usual: "all",
			of: ["all", "bones"],
		},
		size: [1.3, 0.952, 0.506],
		raised: true,
	},
	necklace: {
		version: 2,
		label: "首飾り",
		means:
			"A broad collar of gold with stones and drops of amber, fit for a goddess; whoever holds it shows it to those who watch, and one can have it on round the neck",
		can: ["pickUp", "putDown"],
		size: [0.284, 0.316, 0.038],
		grip: { palm: [0.082, 0.284, 0], into: [-1, 0, 0] },
		wears: "neck",
	},
	serpent: {
		version: 1,
		label: "大蛇の首",
		means:
			"One of the eight heads of a huge serpent, come through a gate in a fence to a cask of its own; it drinks, has drunk and sleeps, or has been cut off, without blood. As high as a grown person, and nobody can stand right behind it",
		can: [],
		of: {
			name: "does",
			means:
				"whether it drinks, its eyes open, sleeps beside the empty cask, or has been slain there",
			usual: "drinks",
			of: ["drinks", "sleeps", "slain"],
		},
		size: [1.56, 1.392, 1.66],
	},
	neck: {
		version: 1,
		label: "寝ている首",
		means:
			"One of the heads of a huge serpent, asleep across the way beside its empty cask. Struck by a blade, it takes a moment: in a later beat it is had to comeOpen, and the head comes off, without blood",
		can: ["comeOpen"],
		size: [1.86, 0.54, 1.06],
		falls: {
			at: [-0.32, 0.14, 0.06],
			about: [1, 0, 0],
			most: 1.25,
			by: [-0.14, 0.085, 0.26],
			hops: 0.16,
		},
	},
	tail: {
		version: 2,
		label: "大蛇の尾",
		means:
			"The end of a huge serpent's tail across the way, with small cedars on it. Struck by a blade, it takes a moment: in a later beat it is had to comeOpen, and its tip comes off; a sword that lies in it sticks out then",
		can: ["comeOpen"],
		size: [1.9, 0.64, 0.51],
		falls: {
			at: [-0.42, 0.15, 0.01],
			about: [0, 1, 0],
			most: -1.15,
			by: [-0.46, 0, 0.16],
			hops: 0.26,
			inside: [0.05, 0.165, 0],
			room: [0.92, 0.15, 0.18],
		},
	},
	comb: {
		version: 1,
		label: "くし",
		means:
			"A small comb with an arched back and a blossom on it, of the colours of a girl's kimono; whoever holds it shows it to those who watch, and one can have it in their hair",
		can: ["pickUp", "putDown"],
		size: [0.172, 0.112, 0.022],
		grip: { palm: [0.085, 0.066, 0], into: [-1, 0, 0] },
		wears: "hair",
	},
	chopsticks: {
		version: 1,
		label: "箸",
		means:
			"A pair of lacquered chopsticks; they float, and may come down a river",
		can: ["pickUp", "putDown", "drift"],
		size: [0.262, 0.02, 0.056],
		grip: { palm: [0.118, 0.009, 0], into: [-1, 0, 0] },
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
			([name, { version, means, can, of, size, opens, falls, wears }]) => [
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
					...(wears && { wears, uses: ["put-on", "take-off"] as const }),
					room: () => ({
						size,
						// (Where nothing may be there is no room.)
						...((opens || falls) && {
							in: opens?.room ?? falls?.room ?? [0, 0, 0],
						}),
					}),
				},
			],
		),
	);
