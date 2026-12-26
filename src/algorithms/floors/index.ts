/** What floors are made of, as numbers: see ./surface.ts for what a floor is, and the others for how each layer of it is worked out. */
export { type Laying, type LayingName, layings, tableOf } from "./laying";
export { groundOf, type LandName, lands } from "./land";
export {
	carpet,
	checks,
	colourIn,
	kilim,
	type Pattern,
	type Plan,
	stripes,
} from "./plans";
export {
	flat,
	folded,
	type Line,
	outlineOf,
	PLAIN,
	rolled,
	rollOf,
	sheetOf,
	upStairs,
} from "./sheet";
export {
	beyond,
	inFrom,
	type Laid,
	type Pile,
	type Stamp,
	type Surface,
	stamps,
	TONES,
	tones,
} from "./surface";
export { seenAt } from "./seen";
export {
	printOf,
	REACH,
	type Soft,
	type Step,
	treading,
	trodden,
	walked,
	yields,
} from "./treads";
export { fringeOf, lyingOn, seamOf } from "./trim";
export { gridOf, heightIn, puddlesOver, type Water, waterOn } from "./water";
