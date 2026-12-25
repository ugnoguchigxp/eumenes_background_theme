/**
 * Where the house's walls, openings and great pieces are, in the stage's metres: the shapes (./house.ts), the light
 * (./shaders.ts) and the tests read the same numbers. The plan that scripts go by is ./plan.ts.
 */

export type V = readonly [x: number, y: number, z: number];
export type Box = { low: V; high: V };

/** Within the walls; at +z it is open. The walls are so thick, and so high. */
export const ROOM = {
	left: -3.75,
	right: 3.75,
	back: -4.5,
	front: 1.7,
	thick: 0.15,
	high: 4.8,
	/** Under the roof, which is not seen, though its shade is. */
	eaves: 2.95,
} as const;

/** From here on the yard lies out from under the eaves. */
export const YARD = 2.15;

/** The doorway in the left wall, from the floor up, between these two places along z. */
export const DOOR = { from: -2.15, to: -1.05, high: 1.9 } as const;
/** The lattice windows: one in the back wall over the stove, one in the right wall. */
export const WINDOWS = {
	back: { from: -2.75, to: -1.25, low: 1.35, high: 2.35 },
	right: { from: -1.25, to: 0.25, low: 1, high: 2 },
} as const;

/** The long table: its top is where things lie at `table` and `beside`. */
export const TABLE = {
	left: -0.75,
	right: 1.75,
	back: -0.25,
	front: 0.37,
	top: 0.6,
	thick: 0.09,
} as const;

/** The raised wooden floor: its edge is where things lie at `step`. */
export const FLOOR = {
	left: -0.45,
	front: -1.9,
	top: 0.4,
	/** The board along its edge is so deep and so thick: under it there is room for toes. */
	edge: { deep: 0.14, thick: 0.09 },
} as const;

/** The hearth let into it. */
export const HEARTH = { x: 1.75, z: -3.15, half: 0.46 } as const;

/** The stove of earth. */
export const STOVE = {
	low: [-2.75, 0, -3.5],
	high: [-1.15, 0.7, -2.88],
} as const satisfies Box;
