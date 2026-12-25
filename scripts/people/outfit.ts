/** What somebody has on, by name and colour. */
export interface Outfit {
	/** Names out of the lists of ./wear.ts, ./shoes.ts and ./extras.ts; "none" for nothing. */
	top: string;
	over: string;
	bottom: string;
	shoes: string;
	topColour: string;
	overColour: string;
	bottomColour: string;
	shoeColour: string;
	/** A second colour for soles and trimmings. */
	trimColour: string;
	/** One of `patterns`, on the top or the dress. */
	pattern: string;
	/** The same for what is over it, and for the trousers or the skirt. */
	overPattern: string;
	bottomPattern: string;
	/** The second colour of all patterns; when nobody names one, that of the trimmings. */
	patternColour: string;
	/** Times as large as usual, and 0 fine to 1 bold. What is woven or knitted has its own size. */
	patternSize: number;
	patternBold: number;
	/** One of `blockings`: where the top, and what is over it, is of a second cloth. */
	blocks: string;
	blocksColour: string;
	overBlocks: string;
	overBlocksColour: string;
	/** One of `marks`: a sign on the breast of whatever is outermost there. */
	mark: string;
	/** Laid over it all: over the shoulders, tied round the waist, and what hangs by a strap. */
	shoulders: string;
	shouldersColour: string;
	waist: string;
	waistColour: string;
	slung: string;
	slungColour: string;
	/** Tight -1 to wide 1. */
	fit: number;
	/** Above 0.5 whatever buttons in front stands open: the coat, or without one the shirt. */
	undone: number;
	/** Above 0.5 the trousers are rolled up over the ankle. */
	rolled: number;
	/** How far the sleeves of soft clothes are pushed up, 0 to 1: to below the elbow. */
	pushed: number;
	glasses: string;
	frameColour: string;
	earrings: string;
	/** The metal of the earrings, and how big they are, 0 to 1. */
	jewelColour: string;
	jewelSize: number;
	watch: string;
	gloves: string;
	glovesColour: string;
	necklace: string;
	belt: string;
	/** One of `tights` of ./choices.ts, on the bare legs. */
	tights: string;
}
export const plainWear: Outfit = {
	top: "none",
	over: "none",
	bottom: "none",
	shoes: "none",
	topColour: "#5b6b78",
	overColour: "#6f6a5c",
	bottomColour: "#4b5058",
	shoeColour: "#4a3a30",
	trimColour: "#d9d3c6",
	pattern: "plain",
	overPattern: "plain",
	bottomPattern: "plain",
	patternColour: "#d9d3c6",
	patternSize: 1,
	patternBold: 0.5,
	blocks: "none",
	blocksColour: "#8a8781",
	overBlocks: "none",
	overBlocksColour: "#8a8781",
	mark: "none",
	shoulders: "none",
	shouldersColour: "#7a353f",
	waist: "none",
	waistColour: "#ece9e1",
	slung: "none",
	slungColour: "#6d5238",
	fit: 0,
	pushed: 0,
	undone: 0,
	rolled: 0,
	glasses: "none",
	frameColour: "#2f2724",
	earrings: "none",
	jewelColour: "#c3a062",
	jewelSize: 0.5,
	watch: "none",
	gloves: "none",
	glovesColour: "#ece9e1",
	necklace: "none",
	belt: "none",
	tights: "none",
};
