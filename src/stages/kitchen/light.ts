/** The light of each time of day in the kitchen: the sun and sky of a day in April (../../parts/climate), and the lamp under the ceiling. */
import type { Atmosphere } from "../../parts/climate/atmosphere";
import type { Hour } from "../../play";
import { lightAt as outOfDoors, madeOut, type Own, perHour } from "../hours";
import type { RoomLight } from "../room";

type Rgb = readonly [number, number, number];
/** So much light has to fall on people in here for the darkest face to be made out: without the lamp, and with it, which gives them its own. */
const LEAST = { off: 0.72, on: 0.34 };
const own: Own = { sunset: 0, night: { sky: 1, moon: 1 } };
/** The colour of white walls beside wood. */
const WALLS: Rgb = [1.08, 1, 0.9];
/** The colour of the lamp. */
const LAMP: Rgb = [1, 0.83, 0.62];

/**
 * For each time: from where the sun comes in at the tall windows behind whoever looks on, or the moon at night; how
 * strongly it lies on what it strikes; the sky's light at the windows, how it leans in colour, and that thrown back;
 * how bright it is out of doors; how used to the light one's eyes are without the lamp and with it; how strong the
 * lamp is to such eyes; and the light on whoever is there.
 */
const hours = {
	morning: {
		sun: [0.52, 0.4, 0.76] as Rgb,
		strikes: 1.5,
		open: 2.5,
		tint: [1.02, 0.99, 0.98] as Rgb,
		bounce: 0.55,
		outdoors: 0.95,
		exposure: [1.18, 1.08] as const,
		lamp: 0.55,
		people: { sun: 0.8, ambient: 1.35, lamp: 0.3 },
	},
	day: {
		sun: [-0.3, 0.72, 0.62] as Rgb,
		strikes: 1.5,
		open: 2.6,
		tint: [1, 1, 1] as Rgb,
		bounce: 0.62,
		outdoors: 1,
		exposure: [1.14, 1.05] as const,
		lamp: 0.5,
		people: { sun: 0.8, ambient: 1.35, lamp: 0.3 },
	},
	evening: {
		sun: [-0.52, 0.27, 0.81] as Rgb,
		strikes: 1.7,
		open: 1.7,
		tint: [1.22, 0.94, 0.66] as Rgb,
		bounce: 0.27,
		outdoors: 0.72,
		exposure: [1.1, 0.95] as const,
		lamp: 1.5,
		people: { sun: 0.8, ambient: 1.05, lamp: 0.24 },
	},
	night: {
		sun: [-0.45, 0.55, 0.7] as Rgb,
		strikes: 2.6,
		open: 1.2,
		tint: [0.9, 0.98, 1.15] as Rgb,
		bounce: 0.05,
		outdoors: 0.28,
		exposure: [1.6, 0.95] as const,
		lamp: 2.3,
		people: { sun: 3.5, ambient: 2.2, lamp: 0.42 },
	},
};

const times = (by: number, [r, g, b]: Rgb): Rgb => [r * by, g * by, b * by];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (a: Rgb, b: Rgb, t: number) =>
	a.map((c, i) => mix(c, b[i]!, t)) as [number, number, number];

export type Light = RoomLight & {
	/** The lamp's light, on the room and on people. */
	lamp: Rgb;
	shown: Rgb;
};

const at = perHour((hour) => {
	const { outside } = outOfDoors(hour, own);
	const now = hours[hour.time];
	const sun = times(1 / Math.hypot(...now.sun), now.sun) as [
		number,
		number,
		number,
	];
	const [sr, sg, sb] = outside.skyAmbient;
	const shadowing: Atmosphere = {
		...outside,
		sun,
		night: 0,
		cloud: hour.weather === "clear" ? 0 : outside.cloud,
	};
	const people = {
		sunColour: outside.sunColour,
		sunStrength: outside.sunStrength * now.people.sun,
		// (In a room that light comes from the walls as well, and is less blue by them.)
		skyAmbient: between(
			times(now.people.ambient, outside.skyAmbient),
			times((now.people.ambient * (sr + sg + sb)) / 3, WALLS),
			0.7,
		),
	};
	const open = times(now.open, [
		sr * 1.06 * now.tint[0],
		sg * 1.02 * now.tint[1],
		sb * 0.97 * now.tint[2],
	]);
	return {
		outside,
		shadowing,
		sun,
		strength: outside.sunStrength * now.strikes,
		sunColour: outside.sunColour,
		open,
		/** White walls throw back a good part of all that comes in, and the wood warms it. */
		bounce: times(now.bounce, [open[0] * 1.08, open[1], open[2] * 0.88]),
		outdoors: now.outdoors,
		off: madeOut(people, LEAST.off),
		on: madeOut(people, LEAST.on),
		exposure: now.exposure,
		lamp: now.lamp,
		onPeople: now.people.lamp,
	};
});

/** `much`: how far the lamp has come on, 0 to 1. */
export function lightAt(hour: Hour, much: number): Light {
	const { off, on, exposure, lamp, onPeople, bounce, ...all } = at(hour);
	const strong = times(lamp * much, LAMP);
	return {
		...all,
		exposure: mix(exposure[0], exposure[1], much),
		bounce: between(
			bounce,
			bounce.map((c, i) => c + 0.13 * lamp * LAMP[i]!) as unknown as Rgb,
			much,
		),
		lamp: strong,
		shown: times(onPeople, strong),
		people: {
			...off,
			skyAmbient: between(off.skyAmbient, on.skyAmbient, much),
		},
	};
}
