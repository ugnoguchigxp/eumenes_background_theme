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
	/** A second colour for patterns, soles and trimmings. */
	trimColour: string;
	/** One of `patterns`, on the top or the dress. */
	pattern: string;
	/** The same for what is over it, and for the trousers or the skirt. */
	overPattern: string;
	bottomPattern: string;
	/** Tight -1 to wide 1. */
	fit: number;
	/** How far the sleeves of soft clothes are pushed up, 0 to 1: to below the elbow. */
	pushed: number;
	glasses: string;
	frameColour: string;
	earrings: string;
	/** The metal of the earrings, and how big they are, 0 to 1. */
	jewelColour: string;
	jewelSize: number;
	watch: string;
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
	fit: 0,
	pushed: 0,
	glasses: "none",
	frameColour: "#2f2724",
	earrings: "none",
	jewelColour: "#c3a062",
	jewelSize: 0.5,
	watch: "none",
	necklace: "none",
	belt: "none",
	tights: "none",
};
