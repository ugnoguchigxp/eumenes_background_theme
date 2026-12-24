import { rockForms, type RockForm } from "../../algorithms/rock";

/** What sets one kind of rock apart from another: its form, and what it looks like close to. */
export type RockKind = RockForm & {
	/** Its colour, that of its patches, and that of its grains and cracks. */
	colour: readonly [number, number, number];
	patches: readonly [number, number, number];
	dark: readonly [number, number, number];
	/** 0 to 1: how much the grains show, bands of colour, cracks, and pits. */
	grain: number;
	bands: number;
	cracks: number;
	pits: number;
	/** How rough it is to the light, 0 (polished) to 1. */
	rough: number;
};

export const rockKinds = {
	granite: {
		...rockForms.granite,
		colour: [0.5, 0.49, 0.47],
		patches: [0.42, 0.4, 0.37],
		dark: [0.2, 0.2, 0.2],
		grain: 1,
		bands: 0,
		cracks: 0.35,
		pits: 0,
		rough: 0.85,
	},
	basalt: {
		...rockForms.basalt,
		colour: [0.27, 0.27, 0.28],
		patches: [0.34, 0.33, 0.31],
		dark: [0.13, 0.13, 0.14],
		grain: 0.25,
		bands: 0,
		cracks: 0.35,
		pits: 0.2,
		rough: 0.7,
	},
	sandstone: {
		...rockForms.sandstone,
		colour: [0.58, 0.52, 0.43],
		patches: [0.52, 0.44, 0.35],
		dark: [0.33, 0.28, 0.23],
		grain: 0.4,
		bands: 1,
		cracks: 0.3,
		pits: 0.1,
		rough: 0.95,
	},
	limestone: {
		...rockForms.limestone,
		colour: [0.57, 0.55, 0.5],
		patches: [0.46, 0.45, 0.41],
		dark: [0.25, 0.25, 0.23],
		grain: 0.15,
		bands: 0.3,
		cracks: 0.3,
		pits: 1,
		rough: 0.9,
	},
	fieldstone: {
		...rockForms.fieldstone,
		colour: [0.5, 0.49, 0.47],
		patches: [0.42, 0.4, 0.37],
		dark: [0.2, 0.2, 0.2],
		grain: 1,
		bands: 0,
		cracks: 0.2,
		pits: 0.15,
		rough: 0.9,
	},
} as const satisfies Record<string, RockKind>;
export type RockName = keyof typeof rockKinds;
