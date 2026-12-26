/**
 * What a thing can be made of anew, whatever it was: of fire, water, earth, wind, thunder, darkness or light. The names are
 * those of the visions that paint a whole picture so (../vision/kinds.ts).
 */
export const elements = [
	"flame",
	"water",
	"earth",
	"wind",
	"thunder",
	"dark",
	"light",
] as const;
export type Element = (typeof elements)[number];
