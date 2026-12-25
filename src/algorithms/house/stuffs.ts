/** What the outside of a house is made of, and what lies and stands on the ground before it. How each looks is for whoever draws it. */
export const stuffs = [
	/** Cut stone in courses; stones as they were found, in thick mortar. */
	"ashlar",
	"rubble",
	/** Lime or paint on a smooth wall; earth with straw in it, by hand. */
	"plaster",
	"earth",
	"brick",
	/** Boards lying one over the next, and standing side by side; a beam. */
	"siding",
	"planks",
	"timber",
	/** Round tiles of burnt clay in rows down the slope; flat ones; smoked ones of Japan; slates. */
	"clay",
	"flat-tile",
	"smoked-tile",
	"slate",
	"concrete",
	/** Painted wood, as of a door; the slats of a shutter; painted iron. */
	"paint",
	"slats",
	"iron",
	/** A pane, with a room behind it that has its lamp lit by night, or not. */
	"glass",
	/** Paper on a lattice, lit from behind by night. */
	"paper",
	"cloth",
	/** Marks that nobody can read. */
	"sign",
	"dark",
	/** Leaves in a box or a pot. */
	"leaves",
	/** What gives light when it is dark. */
	"lamp",
	/** A whole front seen from far off, its windows only drawn on it. */
	"facade",
	/** What runs in a fountain. */
	"water",
] as const;
export type HouseStuff = (typeof stuffs)[number];
