/**
 * Props that a function makes (../../src/things): one entry is one prop. How it is held, how it opens and how it is painted
 * follow from what the function gives; `most` is how large people can still hold it, in metres.
 */
import type { PropPlan } from "../../src/play/registered";
import { uses, type Use } from "../../src/play";
import { heldOf, onStage, roomOf, type Staged } from "../../src/props/made";
import { barrel } from "../../src/things/barrel";
import { basket } from "../../src/things/basket";
import { chest } from "../../src/things/chest";
import { hammer } from "../../src/things/hammer";
import { kettle } from "../../src/things/kettle";
import { knife } from "../../src/things/knife";
import { letter } from "../../src/things/letter";
import { mug } from "../../src/things/mug";
import { phone } from "../../src/things/phone";
import { staff } from "../../src/things/staff";
import { stool } from "../../src/things/stool";
import { sword } from "../../src/things/sword";
import { tub } from "../../src/things/tub";

type Made = Pick<PropPlan, "version" | "can" | "alike" | "seenInto"> & {
	/** What people read. */
	label: string;
	make: Staged;
};
const both = ["pickUp", "putDown"] as const;

export const made: Readonly<Record<string, Made>> = {
	chest: {
		version: 2,
		label: "箱",
		can: [...both, "open"],
		alike: true,
		seenInto: true,
		make: onStage(chest, { most: { wide: 0.65, deep: 0.36, high: 0.45 } }),
	},
	stool: {
		version: 1,
		label: "腰掛け",
		can: both,
		make: onStage(stool, {
			means: "A wooden stool, without a back; nobody here can sit down on it",
			most: { wide: 0.4, high: 0.6 },
		}),
	},
	kettle: { version: 1, label: "やかん", can: both, make: onStage(kettle) },
	tub: {
		version: 1,
		label: "たらい",
		can: both,
		make: onStage(tub, {
			means:
				"A low round tub of wooden boards, to carry washing in; nobody here can wash in it",
			most: { wide: 0.4 },
		}),
	},
	letter: {
		version: 1,
		label: "紙",
		can: both,
		make: onStage(letter, { most: { wide: 0.4, deep: 0.34 } }),
	},
	sword: {
		version: 1,
		label: "刀",
		can: both,
		make: onStage(sword, {
			means:
				"A sword that lies on both hands, in its sheath or bare: curved like a samurai's, or straight like those of old tales; nobody here can draw it or strike with it",
			most: { long: 1.1 },
		}),
	},
	staff: {
		version: 1,
		label: "棒",
		can: both,
		make: onStage(staff, { most: { long: 1.2 } }),
	},
	barrel: {
		version: 1,
		label: "樽",
		can: both,
		make: onStage(barrel, { most: { wide: 0.4, high: 0.6 } }),
	},
	basket: {
		version: 1,
		label: "かご",
		can: both,
		make: onStage(basket, {
			means:
				"A round basket of wicker, to carry food or a harvest in, and to give; what lies in it stays there",
			most: { wide: 0.44 },
		}),
	},
	hammer: {
		version: 2,
		label: "槌",
		can: both,
		make: onStage(hammer, {
			hand: "one",
			means:
				"A hammer, held in one hand: of iron for a smith or a god of thunder, a wooden mallet, or a golden one that grants wishes",
			most: { long: 0.7 },
		}),
	},
	mug: {
		version: 2,
		label: "カップ",
		can: both,
		make: onStage(mug, {
			hand: "one",
			means: "A mug, or without its ear a tea cup, held in one hand",
		}),
	},
	knife: {
		version: 1,
		label: "包丁",
		can: both,
		make: onStage(knife, { hand: "one" }),
	},
	phone: {
		version: 1,
		label: "電話",
		can: both,
		make: onStage(phone, { hand: "one" }),
	},
};

/** What it is good for on a stage: of what the thing says of itself, all that a script can say. */
function usesOf(make: Staged): { uses?: Use[] } {
	const own = heldOf(make).uses ?? {};
	const known = uses.filter((how) => Object.hasOwn(own, how));
	return known.length ? { uses: known } : {};
}

/** The same as whoever writes a script and whoever checks it have to know them. */
export const plans: Readonly<Record<string, PropPlan>> = Object.fromEntries(
	Object.entries(made).map(
		([name, { version, can, alike, seenInto, make }]) => [
			name,
			{
				version,
				can,
				...(alike && { alike }),
				...(seenInto && { seenInto }),
				...usesOf(make),
				means: make.means,
				values: make.values,
				room: (asked) => roomOf(heldOf(make, asked)),
			},
		],
	),
);
