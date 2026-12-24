import type { Atmosphere } from "./atmosphere";

/**
 * The light of the day on the figure in front of the picture: what the themes under the local sky
 * works out the same way. Its colour and where it comes from are each theme's own.
 */

/** The light of the day on the figure, a little less by night. */
const dayShare = 0.36;
const nightShare = 0.14;

/** How much of it falls on the figure: overcast days throw less. */
export const figureShare = ({
	night,
	sunStrength,
}: Pick<Atmosphere, "night" | "sunStrength">) =>
	(dayShare + (nightShare - dayShare) * night) *
	(0.45 + 0.55 * Math.min(1, sunStrength / 0.86));

/** How dark the night and a thick cloud leave the figure (0 to 1). */
export const figureDarkness = ({
	night,
	cloud,
	thick,
}: Pick<Atmosphere, "night" | "cloud" | "thick">) =>
	Math.min(1, night * 0.72 + cloud * thick * 0.18);

/** How strong the figure's shadow on the floor is: fainter by night. */
export const figureFloorShadow = ({ night }: Pick<Atmosphere, "night">) =>
	1 - night * 0.45;
