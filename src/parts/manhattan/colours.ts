/** The colours of the city's materials, as one picks them (sRGB), all with a good deal of grey in them; of several, a building has one. */
import type { GlassStuff, WallStuff } from "../../algorithms/manhattan";

type Colour = readonly [number, number, number];
export const wallColours: Record<WallStuff, readonly Colour[]> = {
	brownstone: [
		[0.45, 0.37, 0.33],
		[0.5, 0.41, 0.36],
		[0.53, 0.46, 0.41],
	],
	redbrick: [
		[0.53, 0.41, 0.36],
		[0.48, 0.38, 0.34],
		[0.58, 0.46, 0.4],
		[0.54, 0.44, 0.4],
	],
	buffbrick: [
		[0.66, 0.59, 0.5],
		[0.6, 0.53, 0.45],
		[0.7, 0.64, 0.56],
		[0.62, 0.57, 0.5],
	],
	whitebrick: [
		[0.74, 0.73, 0.69],
		[0.69, 0.68, 0.65],
	],
	limestone: [
		[0.71, 0.67, 0.6],
		[0.66, 0.63, 0.58],
		[0.62, 0.59, 0.53],
	],
	terracotta: [
		[0.72, 0.69, 0.62],
		[0.67, 0.6, 0.52],
	],
	concrete: [
		[0.62, 0.6, 0.57],
		[0.56, 0.55, 0.53],
	],
	granite: [
		[0.58, 0.5, 0.46],
		[0.52, 0.51, 0.5],
		[0.63, 0.59, 0.53],
	],
	bronze: [
		[0.38, 0.34, 0.3],
		[0.32, 0.32, 0.33],
	],
	aluminium: [
		[0.62, 0.65, 0.67],
		[0.52, 0.56, 0.59],
	],
	slab: [
		[0.72, 0.72, 0.7],
		[0.61, 0.62, 0.62],
	],
};
/** What metal and glass there is in a wall takes the light otherwise. */
export const metals: readonly WallStuff[] = ["bronze", "aluminium"];
export const glassColours: Record<GlassStuff, Colour> = {
	dark: [0.23, 0.24, 0.26],
	smoked: [0.25, 0.24, 0.23],
	grey: [0.27, 0.3, 0.32],
	green: [0.3, 0.36, 0.36],
	blue: [0.32, 0.42, 0.49],
	pale: [0.42, 0.5, 0.53],
};
