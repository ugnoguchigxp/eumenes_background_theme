/**
 * Props that a function makes (../../src/things): one entry is one prop. How it is held, how it opens and how it is painted
 * follow from what the function gives; `most` is how large people can still hold it, in metres.
 */
import type { PropPlan } from "../../src/play/registered";
import { heldOf, onStage, roomOf } from "../../src/props/made";
import { chest } from "../../src/things/chest";
import type { Making } from "../../src/things/kit/thing";
import { kettle } from "../../src/things/kettle";
import { stool } from "../../src/things/stool";

type Made = Pick<PropPlan, "version" | "can" | "alike"> & {
	/** What people read. */
	label: string;
	make: Making;
};
const both = ["pickUp", "putDown"] as const;

export const made: Readonly<Record<string, Made>> = {
	chest: {
		version: 1,
		label: "木の箱",
		can: [...both, "open"],
		alike: true,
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
};

/** The same as whoever writes a script and whoever checks it have to know them. */
export const plans: Readonly<Record<string, PropPlan>> = Object.fromEntries(
	Object.entries(made).map(([name, { version, can, alike, make }]) => [
		name,
		{
			version,
			can,
			...(alike && { alike }),
			means: make.means,
			values: make.values,
			room: (asked) => roomOf(heldOf(make, asked)),
		},
	]),
);
