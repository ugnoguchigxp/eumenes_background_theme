/** Squares, quays and parks as they are to be had by name: which layout each is, and what stands round it. A work changes what it likes of one. */
import {
	type Layout,
	type LayoutName,
	layouts,
	planned,
	type Scenery,
	scenery,
	sidesOf,
} from "../../algorithms/grounds";
import {
	type Choice,
	mended,
	type Range,
	understood,
	type Values,
} from "../../algorithms/values";
import type { StagePlan } from "../../play";
import { opens } from "../../algorithms/bridge";
import { bridged, groundPlans } from "./plan";
import { plansByName } from "../plans";

type Preset = {
	layout: LayoutName;
	means: string;
	values: Partial<Scenery>;
	/** What is drawn by lot is drawn from this: which houses, and how the trees stand. */
	look: number;
};
export const presets = {
	"stone-town": {
		layout: "square",
		means:
			"The square of an old town of stone in the south of Europe, by a fountain, with trees and gas lamps",
		values: { centre: "fountain", benches: 3, planters: 4, tables: 2 },
		look: 7,
	},
	"mud-village": {
		layout: "square",
		means:
			"The bare square of a village of earth houses in a dry land, by its well, with one great tree",
		values: {
			town: "adobe",
			floor: "earth",
			gaps: 0.8,
			trees: "single",
			tree: "oak",
			centre: "well",
			lamps: "corners",
			lamp: "torch",
			benches: 0,
			bins: 0,
			planters: 0,
		},
		look: 4,
	},
	"log-yard": {
		layout: "square",
		means:
			"The yard among the log houses of a farm in the north, with dark evergreens round it and high mountains behind",
		values: {
			town: "log",
			beyond: "mountains",
			floor: "earth",
			gaps: 1,
			trees: "corners",
			tree: "cedar",
			tall: 9,
			centre: "well",
			lamps: "corners",
			lamp: "torch",
			benches: 1,
			bins: 0,
			planters: 0,
		},
		look: 7,
	},
	"city-park": {
		layout: "park",
		means:
			"A park in a town: a path with benches and lamps through the grass, under trees, and behind it a lake",
		values: {
			town: "none",
			beyond: "lake",
			floor: "gravel",
			trees: "scattered",
			tree: "oak",
			tall: 7,
			lamp: "globe",
			lamps: "avenue",
			benches: 3,
		},
		look: 7,
	},
	farmland: {
		layout: "park",
		means:
			"A path through the fields, with one great tree by it and a fence, and no house near",
		values: {
			town: "none",
			beyond: "fields",
			floor: "earth",
			trees: "single",
			tree: "oak",
			tall: 9,
			lamps: "none",
			border: "fence",
			benches: 0,
			bins: 0,
			planters: 0,
		},
		look: 7,
	},
	"stone-quay": {
		layout: "quay",
		means:
			"A quay of stone in an old harbour town, right by the water, with old houses to one side and the sea behind",
		values: {
			houses: "sides",
			beyond: "sea",
			floor: "slabs",
			trees: "none",
			lamps: "row",
			bollards: 6,
			planters: 0,
		},
		look: 7,
	},
	"front-steps": {
		layout: "steps",
		means:
			"White houses of boards at the top of broad steps, in a quiet street where people live, with trees and pots of flowers",
		values: {
			town: "siding",
			floors: 2,
			gaps: 0.9,
			floor: "slabs",
			trees: "corners",
			lamps: "row",
			planters: 6,
			benches: 1,
		},
		look: 3,
	},
	"shopping-street": {
		layout: "street",
		means:
			"A street of small shops in a town of today, with trees, lamps and benches along it, where no cars go",
		values: {
			town: "shops",
			shops: 1,
			beyond: "city",
			floor: "tiles",
			trees: "avenue",
			tall: 5,
			lamp: "modern",
			bins: 2,
			planters: 4,
			bollards: 3,
		},
		look: 7,
	},
	"seaside-town": {
		layout: "square",
		means:
			"A square of white houses that is open to the sea at the back, with a railing along that side",
		values: {
			town: "siding",
			houses: "sides",
			beyond: "sea",
			floor: "slabs",
			border: "fence",
			trees: "row",
			tree: "pine",
			lamp: "globe",
			lamps: "corners",
			tables: 2,
		},
		look: 5,
	},
	"festival-square": {
		layout: "square",
		means:
			"The square of a small Japanese town on the evening of its summer festival, with a stall, stone lanterns and old town houses",
		values: {
			town: "machiya",
			floors: 2,
			gaps: 0,
			beyond: "hills",
			floor: "gravel",
			centre: "stall",
			trees: "corners",
			lamp: "stone",
			lamps: "avenue",
			benches: 2,
			tables: 1,
			planters: 0,
		},
		look: 7,
	},
	"stone-bridge": {
		layout: "river",
		means:
			"A canal between old stone houses, with an arched bridge of stone over it, gas lamps and rowing boats",
		values: {
			houses: "sides",
			water: 6,
			trees: "none",
			lamps: "row",
			bridgeLamps: 2,
			boats: 2,
			planters: 4,
			benches: 1,
		},
		look: 7,
	},
	"edo-canal": {
		layout: "river",
		means:
			"A canal in a town of old Japan: a round red bridge of wood, town houses, flat boats and cherry trees",
		values: {
			town: "machiya",
			houses: "sides",
			floors: 2,
			gaps: 0,
			floor: "gravel",
			water: 5.6,
			bridge: "japanese",
			arch: 0.9,
			bank: "wall",
			trees: "row",
			tree: "cherry",
			tall: 5,
			lamp: "stone",
			lamps: "row",
			boats: 2,
			boat: "wasen",
			bins: 0,
			planters: 0,
		},
		look: 5,
	},
	"water-town": {
		layout: "river",
		means:
			"A town on the water in the south of old China: a white stone bridge with steps, black boats under mats, and tiled houses",
		values: {
			town: "machiya",
			houses: "sides",
			floors: 2,
			gaps: 0.1,
			shops: 0.2,
			floor: "slabs",
			water: 6.4,
			bridge: "chinese",
			arch: 1,
			trees: "corners",
			tree: "maple",
			lamps: "none",
			boats: 2,
			boat: "sampan",
			bins: 0,
			planters: 4,
		},
		look: 9,
	},
	"bascule-bridge": {
		layout: "river",
		means:
			"A waterway in a harbour town of today, with a steel bridge that opens in the middle to let ships through",
		values: {
			town: "offices",
			houses: "sides",
			floors: 5,
			gaps: 0.5,
			beyond: "city",
			floor: "tiles",
			water: 7,
			bridge: "bascule",
			arch: 0.4,
			trees: "row",
			tall: 5,
			lamp: "modern",
			lamps: "row",
			bridgeLamps: 2,
			boats: 1,
			boat: "motor",
			bollards: 4,
		},
		look: 7,
	},
	"dutch-canal": {
		layout: "river",
		means:
			"A canal between brick houses in the Netherlands, with a white wooden bridge that is drawn up for boats",
		values: {
			town: "brick",
			houses: "sides",
			gaps: 0,
			beyond: "fields",
			floor: "tiles",
			water: 6,
			bridge: "dutch",
			trees: "avenue",
			tree: "beech",
			tall: 6,
			lamps: "corners",
			boats: 1,
			boat: "sail",
			benches: 1,
			bollards: 4,
		},
		look: 4,
	},
	"lily-pond": {
		layout: "pond",
		means:
			"A pond in a garden, covered with water lilies, with a green arched bridge at its far end and reeds round it",
		values: {
			town: "none",
			beyond: "forest",
			floor: "gravel",
			water: 18,
			winding: 0.7,
			bank: "reeds",
			lilies: 0.6,
			bridge: "japanese",
			paint: "green",
			arch: 0.9,
			trees: "ring",
			tree: "maple",
			lamps: "none",
			boats: 1,
			planters: 0,
			bins: 0,
		},
		look: 3,
	},
	"forest-pond": {
		layout: "pond",
		means:
			"A quiet pond deep in the woods, with a jetty and a rowing boat, and stones along its bank",
		values: {
			town: "none",
			beyond: "forest",
			floor: "earth",
			water: 24,
			winding: 1,
			bank: "stones",
			lilies: 0.15,
			bridge: "none",
			trees: "scattered",
			tree: "cedar",
			tall: 9,
			lamps: "none",
			boats: 1,
			benches: 0,
			planters: 0,
			bins: 0,
		},
		look: 6,
	},
	"apartment-court": {
		layout: "court",
		means:
			"A court with cobbles between high apartment houses of a big town of a hundred years ago, closed in on all four sides, with a stable in its corner; a horse stands in the middle",
		values: {
			town: "brick",
			houses: "all-round",
			floors: 4,
			gaps: 0,
			shops: 0,
			beyond: "none",
			floor: "cobbles",
			trees: "none",
			lamps: "corners",
			benches: 1,
			bins: 1,
			planters: 1,
		},
		look: 7,
	},
	"canvas-tent": {
		layout: "tent",
		means:
			"In a large tent of canvas put up in the court of a big town, for trials that nobody else is to see; a horse stands in the middle",
		values: {
			town: "brick",
			houses: "back",
			floors: 4,
			gaps: 0,
			shops: 0,
			beyond: "none",
			floor: "cobbles",
			trees: "none",
			lamps: "none",
			benches: 1,
			bins: 0,
			planters: 0,
			tables: 0,
		},
		look: 7,
	},
} as const satisfies Record<string, Preset>;
export type PresetName = keyof typeof presets;
const presetNames = Object.keys(presets) as PresetName[];

/** What only a river or a pond has. */
const watery = [
	"water",
	"winding",
	"bank",
	"lilies",
	"bridge",
	"arch",
	"rail",
	"paint",
	"bridgeLamps",
	"boats",
	"boat",
] as const satisfies readonly (keyof Scenery)[];
/** What may be asked of one: the same of all, less what makes no difference to its layout; and each has its own ways if nothing is asked. */
function valuesOf({ layout, values }: Preset): Values {
	const { rows, stairs, water }: Layout = layouts[layout];
	const river = water?.is === "river";
	/** What a river or a pond has otherwise. */
	const other: Partial<Record<keyof Scenery, Partial<Range | Choice>>> = water
		? {
				water: { least: water.least, most: water.most, usual: water.usual },
				bridge: {
					of: scenery.bridge.of.filter((it) =>
						river ? it !== "none" : !opens(it),
					),
				},
				// (Its own water goes on to where one sees no further.)
				beyond: {
					of: scenery.beyond.of.filter((it) => it !== "sea" && it !== "lake"),
				},
			}
		: {};
	const houses = scenery.houses.of.filter((it) =>
		sidesOf[it].every((side) => rows[side]),
	);
	const all = { ...scenery, houses: { ...scenery.houses, of: houses } };
	return Object.fromEntries(
		Object.entries(all).flatMap(([name, value]) =>
			("of" in value && value.of.length < 2) ||
			(name === "steps" && (!stairs || stairs.least === stairs.most)) ||
			(!water && (watery as readonly string[]).includes(name)) ||
			(river && name === "lilies")
				? []
				: [
						[
							name,
							{
								...value,
								...other[name as keyof Scenery],
								usual:
									values[name as keyof Scenery] ??
									other[name as keyof Scenery]?.usual ??
									value.usual,
							},
						],
					],
		),
	) as Values;
}
const values = Object.fromEntries(
	presetNames.map((name) => [name, valuesOf(presets[name])]),
) as Record<PresetName, Values>;

/** What of its plan is otherwise for what is asked. */
export const planFor = (
	name: PresetName,
	asked: Readonly<Record<string, unknown>> = {},
) => bridged(presets[name].layout, understood(scenery, sceneryOf(name, asked)));
/** All that one is, as it is asked for: what will not do is left as it is without it. */
export const sceneryOf = (
	name: PresetName,
	asked: Readonly<Record<string, unknown>> = {},
) => understood(values[name], mended(values[name], asked)) as Partial<Scenery>;

/** For whoever writes, what is otherwise than one expects of its name. */
const told = (asked: Readonly<Record<string, unknown>>) =>
	Object.entries(asked)
		.map(([name, value]) => `${name} ${value}`)
		.join(", ");
/** What of that finds no room among all the rest, and how much of it is there. */
function instead(
	name: PresetName,
	asked: Readonly<Record<string, unknown>>,
): StagePlan["instead"] {
	const { layout, look } = presets[name];
	const { told } = planned(layout, sceneryOf(name, asked), look);
	const other = told.flatMap(({ what, there }): [string, number | string][] => {
		if (!(what in asked)) return [];
		if (typeof asked[what] === "number") return [[what, there]];
		// (Of trees and lamps, that stand in their way all the same, some may be missing.)
		return there ? [] : [[what, "none"]];
	});
	return other.length ? Object.fromEntries(other) : undefined;
}
/** Those that have been asked for: whoever looks a work through asks for the same again and again. */
const known = new Map<string, StagePlan>();
const KEPT = 40;
export const grounds = plansByName(presetNames, (name) => {
	const { layout, means } = presets[name];
	const plan: StagePlan = {
		...groundPlans[layout],
		...planFor(name),
		means,
		values: values[name],
	};
	return {
		...plan,
		as: (given) => {
			const asked = mended(values[name], given);
			const key = JSON.stringify([name, asked]);
			const before = known.get(key);
			if (before) return before;
			const other = instead(name, asked);
			const own = told(asked);
			const made = {
				...plan,
				...planFor(name, asked),
				...(own && { means: `${plan.means} (${own})` }),
				...(other && { instead: other }),
			};
			if (known.size >= KEPT) known.delete(known.keys().next().value!);
			known.set(key, made);
			return made;
		},
	};
});
