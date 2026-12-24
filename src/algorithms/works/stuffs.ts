/** What people have put by a path, and what is left of old trees: planks, logs, ropes, chains, laid stone and brick. */
export const stuffs = [
	"plank",
	"bark",
	"bleached",
	"stone",
	"brick",
	"rope",
	"iron",
	"whitewash",
	"lamp",
	"roof",
	"steel",
	"painted",
	"concrete",
	"vermilion",
	/** Concrete standing in the sea, whose face lies as high as its `seed` says: wet over it, and green with weed. */
	"mole",
	/** Wood under a veranda's roof, worn smooth: rain, snow and moss never get at it. */
	"polished",
	/** The same, as a whole floor of boards (`boards`): one beam as broad as the floor. */
	"floor",
	/** A wall of rammed earth, `EARTHEN` metres high, stained where oil and rain have run out of it. */
	"earthen",
	/** Roof tiles burnt in smoke. */
	"tile",
	/** Paper over a `lattice` of wood, under the same roof: a bar crosses it in its middle either way. */
	"paper",
	/** Stone cut to measure and kept clean: hardly any moss. */
	"dressed",
	/** A roof of cypress bark laid thick, one sheet a finger's breadth behind the next: its cut edge shows them all. */
	"shingle",
	/** Bamboo gone dry, a knot to every `KNOT` along it. */
	"bamboo",
	/** Split bamboo set upright side by side, `SLAT` wide each: a whole fence of it as one board. */
	"slats",
	/** The white plaster of a hall's walls, under its eaves. */
	"plaster",
	/** The earth that a small house's walls are made of, chopped straw in it. */
	"loam",
	"fall",
] as const;
export type Stuff = (typeof stuffs)[number];
