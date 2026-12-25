/** The light of each time of day in and about the house: the sun and sky of a day in April (../../parts/climate). */
import type { Atmosphere } from "../../parts/climate/atmosphere";
import type { Hour } from "../../play";
import { lightAt as outOfDoors, madeOut, type Own } from "../hours";

type Rgb = [number, number, number];
/** So much light has to fall on people in here for the darkest face to be made out. */
const LEAST = 0.76;
/** (Eyes get used to what light there is by the numbers below.) */
const own: Own = { sunset: 0, night: { sky: 1, moon: 1 } };

/**
 * For each time: from where the sun or the moon comes if not from where it stands (at night it stands overhead, and
 * would not reach into a house; an evening's comes in low at the open front, as far as the back wall); how strongly it
 * lies on what it strikes, and what is left of its colours by then; the sky's light at the openings, how it leans in
 * colour, and that thrown back; how used to the light one's eyes are, and how bright it is out of doors; the flames and
 * the embers; and the lamps of whoever is there.
 */
const hours = {
	morning: {
		sun: undefined,
		strikes: 1.6,
		glow: [1, 1, 1] as Rgb,
		open: 2.5,
		tint: [0.97, 0.99, 1.04] as Rgb,
		bounce: 0.17,
		exposure: 1.05,
		outdoors: 0.95,
		burns: 0.45,
		fire: 0.35,
		people: { sun: 0.75, ambient: 1.05 },
	},
	day: {
		sun: undefined,
		strikes: 1.6,
		glow: [1, 1, 1] as Rgb,
		open: 2.6,
		tint: [1, 1, 1] as Rgb,
		bounce: 0.2,
		exposure: 1,
		outdoors: 1,
		burns: 0.3,
		fire: 0.2,
		people: { sun: 0.75, ambient: 1.1 },
	},
	evening: {
		sun: [-0.5, 0.2, 0.84] as Rgb,
		strikes: 2.1,
		glow: [1, 0.9, 0.71] as Rgb,
		open: 1.9,
		tint: [1.32, 0.94, 0.52] as Rgb,
		bounce: 0.15,
		exposure: 1.05,
		outdoors: 0.8,
		burns: 0.8,
		fire: 1,
		people: { sun: 0.7, ambient: 0.95 },
	},
	night: {
		sun: [-0.55, 0.45, 0.7] as Rgb,
		strikes: 3,
		glow: [1, 1, 1] as Rgb,
		open: 1.2,
		tint: [0.9, 0.98, 1.15] as Rgb,
		bounce: 0.06,
		exposure: 1.6,
		outdoors: 0.3,
		burns: 1,
		fire: 2.6,
		people: { sun: 6.5, ambient: 3.2 },
	},
} as const;

const times = (by: number, [r, g, b]: Rgb): Rgb => [r * by, g * by, b * by];

export function lightAt(hour: Hour) {
	const { outside } = outOfDoors(hour, own);
	const {
		sun: moved,
		strikes,
		glow,
		open,
		tint,
		bounce,
		...now
	} = hours[hour.time];
	const [red, green, blue] = outside.sunColour;
	const sunColour: Rgb = [red * glow[0], green * glow[1], blue * glow[2]];
	const long = moved ? Math.hypot(...moved) : 1;
	const sun = moved ? times(1 / long, moved) : outside.sun;
	const [sr, sg, sb] = outside.skyAmbient;
	/** What throws the shadows: the sun, or the moon at night. */
	const shadowing: Atmosphere = {
		...outside,
		sun,
		night: 0,
		cloud: hour.weather === "clear" ? 0 : outside.cloud,
	};
	return {
		outside,
		shadowing,
		sun,
		strength: outside.sunStrength * strikes,
		sunColour,
		/** What the sky and the sunlit yard send in: whiter than the sky's own. */
		open: times(open, [
			sr * 1.1 * tint[0],
			sg * 1.02 * tint[1],
			sb * 0.95 * tint[2],
		]),
		/** Thrown about by earth and wood, and warmed by them. */
		bounce: times(bounce, [1.15, 0.95, 0.76]),
		exposure: now.exposure,
		/** How bright it is out there. */
		outdoors: now.outdoors,
		burns: now.burns,
		fire: now.fire,
		people: madeOut(
			{
				sunColour,
				sunStrength: outside.sunStrength * now.people.sun,
				skyAmbient: times(now.people.ambient, outside.skyAmbient),
			},
			LEAST,
		),
	};
}
export type Light = ReturnType<typeof lightAt>;
