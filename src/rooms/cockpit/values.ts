/** What may be asked of a cockpit. The style says what is usual for all that is not asked for, as with a room (../values.ts). */
import {
	type Asked,
	type Choice,
	type Range,
	understood,
} from "../../algorithms/values";
import type { RoomStuff } from "../../parts/rooms/kinds";
import { covers } from "../../things/kit/soft";

const linings = [
	"grey-body",
	"white-body",
	"beige-plastic",
	"slate-wall",
	"sage-wall",
	"paint-green",
] as const satisfies readonly RoomStuff[];
const trims = [
	"dark-plastic",
	"black-steel",
	"grey-body",
	"beige-deep",
	"slate-green",
] as const satisfies readonly RoomStuff[];
const floors = [
	"carpet-floor",
	"painted-floor",
	"slab-floor",
] as const satisfies readonly RoomStuff[];

const styleNames = ["jet", "classic"] as const;
export const cockpitValues = {
	style: {
		means:
			"what kind of aeroplane it is of: a jet of today with screens, or an old one with round dials",
		usual: "jet",
		of: styleNames,
	},
	wide: {
		means: "how wide it is behind the seats",
		usual: 3.3,
		least: 3,
		most: 3.8,
	},
	sideWindows: {
		means: "whether there are windows beside the two seats too",
		usual: "yes",
		of: ["yes", "no"],
	},
	panel: {
		means: "what there is on the panel: a few plain screens, or round dials",
		usual: "screens",
		of: ["screens", "dials"],
	},
	lining: { means: "what its walls are of", usual: "grey-body", of: linings },
	trim: {
		means: "what the panel and the consoles are of",
		usual: "dark-plastic",
		of: trims,
	},
	floor: { means: "what its floor is of", usual: "carpet-floor", of: floors },
	cover: {
		means: "what its seats are covered with",
		usual: "nap-blue",
		of: covers,
	},
	light: {
		means: "the colour of its lamps",
		usual: "white",
		of: ["white", "warm", "blue", "red"],
	},
	doorOpen: {
		means: "how far the door to the cabin stands open, 0 to 1",
		usual: 0,
		least: 0,
		most: 1,
	},
} as const satisfies Readonly<Record<string, Range | Choice>>;
export type CockpitValues = Asked<typeof cockpitValues>;

/** What is usual in each style, if not as the table says. */
export const cockpitStyles: Readonly<
	Record<(typeof styleNames)[number], Partial<CockpitValues>>
> = {
	jet: {},
	classic: {
		panel: "dials",
		lining: "sage-wall",
		trim: "black-steel",
		floor: "painted-floor",
		cover: "brown-leather",
		light: "warm",
	},
};

/** All of the values, with the usual of its style for what is not asked for. */
export function cockpitAsked(asked: Readonly<Record<string, unknown>> = {}) {
	const said = Object.fromEntries(
		Object.entries(asked).filter(([, given]) => given !== undefined),
	);
	const { style } = understood(cockpitValues, said);
	return understood(cockpitValues, { ...cockpitStyles[style], ...said });
}
