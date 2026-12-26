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
	/** What one walks on by a railway: asphalt; slabs, small squares or large ones; studs and bars that feet can feel. */
	"asphalt",
	"paving",
	"tactile",
	/** Broken stone under the rails. */
	"ballast",
	/** Plates in waves, and folded into deep troughs, that run down a roof. */
	"corrugated",
	"folded",
	/** Glazed tiles on a wall. */
	"tile",
	/** Old paint on iron, with rust coming through it: the more, the higher its seed. */
	"rusty",
	/** What one sees through: a pane, clear or milky, and wire (../../parts/grounds/panes.ts). */
	"pane",
	"mesh",
	/**
	 * A board with marks on it that nobody can read. Its grain counts marks: 0 to 1 is one, along and up; from 50 up there are none.
	 * Its seed is `hand` (brushed, round, heavy, fine: 0 to 3) and 4 more if it has a light in it, times 32, and what it says, 0 to 31.
	 */
	"lettered",
] as const;
export type HouseStuff = (typeof stuffs)[number];
