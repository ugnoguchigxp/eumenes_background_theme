/** What may be asked of what stands round a square: none of it moves where one stands or goes. */
import { type StyleName, styles } from "../house/styles";
import type { Asked, Values } from "../values";
import { patterns } from "./layouts/kind";

export const floors = [
	"cobbles",
	"slabs",
	"tiles",
	"asphalt",
	"earth",
	"gravel",
	"grass",
	"sand",
] as const;
export type Floor = (typeof floors)[number];
export const beyonds = [
	"none",
	"hills",
	"mountains",
	"sea",
	"lake",
	"forest",
	"fields",
	"city",
] as const;
export type Beyond = (typeof beyonds)[number];
/** How far the crown of a tree goes round, and how high up it begins, for each metre that it is high. */
export const crowns = {
	keyaki: [0.4, 0.36],
	oak: [0.41, 0.22],
	beech: [0.28, 0.48],
	cherry: [0.55, 0.33],
	maple: [0.48, 0.3],
	ginkgo: [0.25, 0.22],
	birch: [0.23, 0.24],
	pine: [0.31, 0.5],
	cedar: [0.23, 0.26],
} as const satisfies Record<string, readonly [round: number, low: number]>;

const many = (what: string, usual: number) => ({
	means: `how many ${what}`,
	usual,
	least: 0,
	most: 6,
	whole: true as const,
});

export const scenery = {
	town: {
		means:
			"what houses stand round it: of cut stone, of timber and plaster, of logs, of earth, town houses of old Japan, of brick, white houses of boards, small shops of today, high offices, or none",
		usual: "stone",
		of: ["none", ...(Object.keys(styles) as StyleName[])],
	},
	houses: {
		means: "on which sides of it they stand",
		usual: "back-and-sides",
		of: ["back", "back-and-sides", "sides", "left", "right"],
	},
	floors: {
		means:
			"how many floors the houses have at the most; never more than such houses have",
		usual: 3,
		least: 1,
		most: 12,
		whole: true,
	},
	gaps: {
		means:
			"how much room there is between the houses, from 0, wall to wall, to 1",
		usual: 0.25,
		least: 0,
		most: 1,
	},
	shops: {
		means:
			"how many of the houses have a shop on the ground floor, from 0 to 1; those of logs and of earth have none",
		usual: 0.35,
		least: 0,
		most: 1,
	},
	beyond: {
		means: "what one sees behind it all",
		usual: "hills",
		of: beyonds,
	},
	floor: { means: "what one walks on", usual: "cobbles", of: floors },
	border: {
		means: "what goes along its edge where no houses stand",
		usual: "none",
		of: ["none", "wall", "fence", "hedge", "balustrade"],
	},
	steps: {
		means: "how many metres its back is higher than its front, up low steps",
		usual: 0,
		least: 0,
		most: 0.48,
	},
	centre: {
		means: "what stands in its middle, behind those who act",
		usual: "none",
		of: ["none", "fountain", "well", "clock", "monument", "tree", "stall"],
	},
	trees: {
		means:
			"how its trees stand: in two rows, in one, at the corners, in a ring, close together, here and there, a single one, or none",
		usual: "avenue",
		of: ["none", ...patterns],
	},
	tree: {
		means: "what trees they are",
		usual: "keyaki",
		of: Object.keys(crowns) as (keyof typeof crowns)[],
	},
	tall: {
		means: "how high its trees are, in metres",
		usual: 5.6,
		least: 2.5,
		most: 12,
	},
	lamps: {
		means: "how its lamps stand",
		usual: "avenue",
		of: ["none", "row", "avenue", "corners"],
	},
	lamp: {
		means:
			"what lamps they are: gas lamps, globes, plain modern ones, stone lanterns, or torches",
		usual: "gas",
		of: ["gas", "globe", "modern", "stone", "torch"],
	},
	benches: many("benches there are besides the one that one can sit on", 2),
	bins: many("bins for rubbish there are", 1),
	planters: many("pots with plants there are", 2),
	bollards: many("posts there are that keep carts out", 0),
	tables: many("tables with stools there are, as before a café", 0),
} as const satisfies Values;
export type Scenery = Asked<typeof scenery>;
