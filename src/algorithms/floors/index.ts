/** What floors are made of, as numbers: see ./surface.ts for what a floor is, and the others for how each layer of it is worked out. */
export { type Laying, type LayingName, layings, tableOf } from "./laying";
export { groundOf, type LandName, lands } from "./land";
export {
	carpet,
	checks,
	colourIn,
	kilim,
	type Pattern,
	patterns,
	type Plan,
	stripes,
} from "./plans";
export {
	flat,
	folded,
	type Line,
	lineOf,
	outlineOf,
	rolled,
	rollOf,
	sheetOf,
	upStairs,
} from "./sheet";
export {
	beyond,
	inFrom,
	type Pile,
	type Stamp,
	type Surface,
	stamps,
	TONES,
	tones,
} from "./surface";
export {
	printOf,
	REACH,
	type Soft,
	type Step,
	trodden,
	walked,
	yields,
} from "./treads";
export { fringeOf, type Lying, lyingOn, seamOf } from "./trim";
export { type Grid, gridOf, heightIn, type Water, waterOn } from "./water";
