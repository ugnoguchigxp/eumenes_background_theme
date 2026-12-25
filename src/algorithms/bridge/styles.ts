/** The kinds of bridge that there are, each as its own part of the world builds it: what carries it, what it is of, and what one holds on to. */
import type { HouseStuff } from "../house/stuffs";
import type { Rgb } from "../house/pieces";

export type Stuff = { stuff: HouseStuff; tint: Rgb };
/** What keeps one from falling off: what goes along both of its sides. */
export const rails = [
	"none",
	"kerb",
	"iron-bars",
	"lattice",
	"rails",
	"balusters",
	"stone-panels",
	"wall",
] as const;
export type Rail = (typeof rails)[number];
/** The colours that one may be painted in, all of them long in the weather; `bare` is what it is of. */
export const paints = {
	bare: undefined,
	red: [0.47, 0.265, 0.225],
	green: [0.27, 0.36, 0.31],
	white: [0.72, 0.71, 0.67],
	black: [0.2, 0.2, 0.205],
} as const satisfies Record<string, Rgb | undefined>;
export type Paint = keyof typeof paints;

export type BridgeStyle = {
	/**
	 * `vault`: of stone, over a round opening; `ribs`: iron bows under a deck; `beams`: on posts in the water; `girder`: in one
	 * piece from bank to bank; `leaves`: two that go up; `draw`: one that is drawn up by arms over a gate.
	 */
	carried: "vault" | "ribs" | "beams" | "girder" | "leaves" | "draw";
	body: Stuff;
	/** The stones round the opening of a vault. */
	ring?: Stuff;
	deck: Stuff;
	rail: Exclude<Rail, "none">;
	/** What the rail is of; and what it is of if it is of iron or wood, and one like it is asked for on a bridge of stone. */
	hold: Stuff;
	paint: Paint;
	/** One goes up it by steps, if it is high in the middle. */
	stepped?: true;
	/** What is on top of the posts of its rail. */
	cap?: "onion" | "lotus" | "ball";
	/** How high its middle may be at the most, if not as high as any. */
	most?: number;
};

const wood: Stuff = { stuff: "timber", tint: [0.44, 0.37, 0.29] };
const iron: Stuff = { stuff: "iron", tint: [0.33, 0.34, 0.35] };
const steel: Stuff = { stuff: "iron", tint: [0.5, 0.52, 0.53] };
const planks: Stuff = { stuff: "planks", tint: [0.5, 0.44, 0.36] };

export const bridgeStyles = {
	stone: {
		carried: "vault",
		body: { stuff: "ashlar", tint: [0.55, 0.52, 0.45] },
		ring: { stuff: "plaster", tint: [0.6, 0.57, 0.5] },
		deck: { stuff: "ashlar", tint: [0.5, 0.48, 0.43] },
		rail: "wall",
		hold: { stuff: "ashlar", tint: [0.57, 0.54, 0.47] },
		paint: "bare",
	},
	brick: {
		carried: "vault",
		body: { stuff: "brick", tint: [0.52, 0.34, 0.27] },
		ring: { stuff: "brick", tint: [0.46, 0.29, 0.23] },
		deck: { stuff: "ashlar", tint: [0.44, 0.43, 0.41] },
		rail: "wall",
		hold: { stuff: "brick", tint: [0.52, 0.34, 0.27] },
		paint: "bare",
	},
	iron: {
		carried: "ribs",
		body: iron,
		deck: planks,
		rail: "lattice",
		hold: iron,
		paint: "green",
	},
	chinese: {
		carried: "vault",
		body: { stuff: "ashlar", tint: [0.55, 0.54, 0.5] },
		ring: { stuff: "plaster", tint: [0.58, 0.57, 0.53] },
		deck: { stuff: "ashlar", tint: [0.54, 0.53, 0.49] },
		rail: "stone-panels",
		hold: { stuff: "plaster", tint: [0.6, 0.59, 0.55] },
		paint: "bare",
		stepped: true,
		cap: "lotus",
	},
	japanese: {
		carried: "beams",
		body: wood,
		deck: planks,
		rail: "rails",
		hold: wood,
		paint: "red",
		cap: "onion",
	},
	plank: {
		carried: "beams",
		body: wood,
		deck: planks,
		rail: "rails",
		hold: wood,
		paint: "bare",
	},
	modern: {
		carried: "girder",
		body: { stuff: "concrete", tint: [0.56, 0.56, 0.54] },
		deck: { stuff: "concrete", tint: [0.5, 0.5, 0.49] },
		rail: "iron-bars",
		hold: steel,
		paint: "bare",
	},
	bascule: {
		carried: "leaves",
		body: steel,
		deck: { stuff: "iron", tint: [0.4, 0.41, 0.42] },
		rail: "iron-bars",
		hold: steel,
		paint: "bare",
		most: 0.3,
	},
	dutch: {
		carried: "draw",
		body: wood,
		deck: planks,
		rail: "rails",
		hold: wood,
		paint: "white",
		most: 0.3,
	},
} as const satisfies Record<string, BridgeStyle>;
export type BridgeName = keyof typeof bridgeStyles;
export const bridgeNames = Object.keys(bridgeStyles) as BridgeName[];
/** Whether one goes up to let a ship through. */
export const opens = (name: string) => {
	const own = (bridgeStyles as Record<string, BridgeStyle>)[name];
	return own?.carried === "leaves" || own?.carried === "draw";
};
