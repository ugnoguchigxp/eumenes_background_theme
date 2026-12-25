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
import { mended, understood, type Values } from "../../algorithms/values";
import type { StagePlan } from "../../play";
import { groundPlans } from "./plan";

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
} as const satisfies Record<string, Preset>;
export type PresetName = keyof typeof presets;
const presetNames = Object.keys(presets) as PresetName[];

/** What may be asked of one: the same of all, less what makes no difference to its layout; and each has its own ways if nothing is asked. */
function valuesOf({ layout, values }: Preset): Values {
	const { rows, stairs }: Layout = layouts[layout];
	const houses = scenery.houses.of.filter((it) =>
		sidesOf[it].every((side) => rows[side]),
	);
	const all = { ...scenery, houses: { ...scenery.houses, of: houses } };
	return Object.fromEntries(
		Object.entries(all).flatMap(([name, value]) =>
			("of" in value && value.of.length < 2) ||
			(name === "steps" && (!stairs || stairs.least === stairs.most))
				? []
				: [
						[
							name,
							{ ...value, usual: values[name as keyof Scenery] ?? value.usual },
						],
					],
		),
	) as Values;
}
const values = Object.fromEntries(
	presetNames.map((name) => [name, valuesOf(presets[name])]),
) as Record<PresetName, Values>;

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
export const grounds = Object.fromEntries(
	presetNames.map((name): [PresetName, StagePlan] => {
		const { layout, means } = presets[name];
		const plan: StagePlan = {
			...groundPlans[layout],
			means,
			values: values[name],
		};
		return [
			name,
			{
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
						...(own && { means: `${plan.means} (${own})` }),
						...(other && { instead: other }),
					};
					if (known.size >= KEPT) known.delete(known.keys().next().value!);
					known.set(key, made);
					return made;
				},
			},
		];
	}),
) as Record<PresetName, StagePlan>;
