import type { V } from "../vector";

/**
 * The dry garden of a temple, looked at from its veranda. A court has its own axes, as one sees it from there:
 * `right` along the veranda to one's right hand, 0 at the court's middle, and `away` from the veranda's edge.
 * Metres.
 */
export type Place = (right: number, up: number, away: number) => V;
/** Places that are given as they lie in the land. */
export const asItIs: Place = (x, y, z) => [x, y, z];
/** Where a court lies: its axes' origin, and which way `away` goes over the land, an angle from +x towards +z. */
export const placeAt =
	([x, y, z]: V, heading: number): Place =>
	(right, up, away) => {
		const [c, s] = [Math.cos(heading), Math.sin(heading)];
		return [x + c * away - s * right, y + up, z + s * away + c * right];
	};

/** The rake's teeth: how many, how far apart, and how deep they draw; and how many rings go round an island. */
export const rake = { teeth: 10, apart: 0.063, deep: 0.014, rings: 5 } as const;

/**
 * A court of stones: how wide it is along the veranda and how deep, from where to where its sand lies, and how far that
 * goes to either side. Between the sand and the walls runs a channel, as under the eaves (`drain`: from where to where
 * that lies), each with a kerb so `kerb` wide.
 */
export const court = {
	wide: 46,
	deep: 10,
	sand: [1.3, 9.5],
	side: 22.55,
	drain: [0.55, 1.15],
	kerb: 0.12,
} as const;

/**
 * The veranda, by the mean of what was measured at thirteen temples (Harada and others): how wide it is and how
 * high over the ground, the eaves' height over that and how far they reach out, and from post to post.
 */
export const veranda = {
	wide: 3,
	/** How far it goes on past the court on either side. */
	past: 1.8,
	up: 0.8,
	eaves: 3.67,
	over: 0.8,
	bay: 5.2,
	/** The underside of the beam that the posts bear, and of the roof's boards where they meet the house. */
	beam: 3.37,
	ceiling: 4.29,
} as const;

/**
 * Upright stones, ones that lie, and flat ones: how wide and how thick for the height of an upright one, how high and
 * how thick for the length of the others.
 */
export const stoneForms = {
	tall: { wide: [0.56, 0.74], thick: [0.42, 0.56] },
	low: { high: [0.36, 0.46], thick: [0.55, 0.66] },
	flat: { high: [0.18, 0.24], thick: [0.7, 0.8] },
} as const;
export type StoneForm = keyof typeof stoneForms;
