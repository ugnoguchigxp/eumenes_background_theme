/**
 * The light on a stage at an hour and in a weather: the sun and sky of the chosen season (April by default), as eyes
 * see it that have got used to it.
 */
import {
	type Atmosphere,
	atmosphere,
	type Inputs,
	inputsOf,
} from "../parts/climate/atmosphere";
import type { Hour } from "../play";
import type { ScenerySeason } from "../parts/climate/choice";

/** A day in April. (Of the date only the moon and what grows hang on it.) */
const DAY = new Date(Date.UTC(2026, 3, 12, 3));
/** The sun of an evening, a hand's breadth over the land: it goes down on the right of who looks along -z. */
const LOW = { elevation: 5, turn: 0.93 } as const;
/** So much cloud is out in a clear evening's sky, for the sun to colour. */
const TINGED = { cloud: 0.3, thick: 0.4 } as const;
/** When the season is left to the weather, snow means winter. */
const WINTER = 3.5;

/** What is a stage's own in its light. */
export type Own = {
	/** Degrees round from LOW to where its evening's sun goes down. */
	sunset: number;
	/** On its land, not on people, lies so many times more of the sky's light than there is as eyes see it on a clear day, if not just as much. */
	day?: number;
	/** DULL for this place, if not the same. */
	dull?: number;
	/** So much light has to fall on people by day, and at night, for the darkest face to be made out (`madeOut`). */
	least?: readonly [day: number, night: number];
	/** So much of it has to be the sky's: where houses stand round, people are in their shade for half the day. */
	shade?: number;
	/** And by night, of the sky's and of the moon's. */
	night: { sky: number; moon: number };
	/** Where its nights stand in the moon's month, if not where the day's own does. */
	moon?: number;
	/** Its lamps are lit on an evening as if so much of the night had come, 0 to 1. */
	lamps?: number;
};

/** The sky's light on a clear evening: on the land eyes are used to so many times more of it, and it is redder. */
const DUSK = { more: 1.6, tint: [1.28, 0.97, 0.78] } as const;
/** On an evening without a sun there is less light than by day. */
const DIM = 0.85;
/** Under a closed sky eyes open by day: they see so much more of the light for each share of the sun that is missing. */
const DULL = 0.56;
/** A night under one is no lighter than a clear one: it is so much darker. */
const BLACK = 0.35;

/** Snow throws back what light there is: on a night with it eyes need so much less more, and the blue is paler. */
const WHITE = { less: 0.2, paler: 0.8 } as const;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The light there is out of doors (`outside`), as it is seen on the land (`seen`) and on `people`, and the `least` that they need of it. */
export function lightAt(
	{ time, weather }: Hour,
	{ sunset, day = 1, dull = DULL, night, moon, lamps = 0, least = [0, 0] }: Own,
	season: ScenerySeason = "auto",
) {
	const inputs: Inputs = inputsOf(DAY, {
		time,
		season: season === "auto" ? "spring" : season,
		weather,
	});
	const evening = time === "evening";
	/** How much of the sun gets through. */
	const through = inputs.weather.sun;
	if (season === "auto" && weather === "snow") inputs.season = WINTER;
	if (evening) {
		Object.assign(inputs, LOW, { turned: sunset });
		if (weather === "clear") Object.assign(inputs.weather, TINGED);
	}
	if (time === "night" && moon !== undefined) inputs.month = moon;
	const outside = atmosphere(inputs);
	const dark = outside.night;
	/** (On people there lies no more than there is: more would wash out the light and shade they are drawn with.) */
	const sky = (land: boolean) =>
		mix(land ? 1 + (day - 1) * through : 1, night.sky, dark) *
		(1 + mix(dull, -BLACK, dark) * (1 - through)) *
		(evening ? mix(DIM, land ? DUSK.more : 1, through) : 1);
	const white = dark * inputs.weather.cover;
	const more = (light: Atmosphere["skyAmbient"], by: number) => {
		const grey = (light[0] + light[1] + light[2]) / 3;
		return light.map(
			(c, i) =>
				mix(c, grey, WHITE.paler * white) *
				by *
				(1 - WHITE.less * white) *
				(evening ? mix(1, DUSK.tint[i]!, through) : 1),
		) as Atmosphere["skyAmbient"];
	};
	const lit = (by: number): Atmosphere => ({
		...outside,
		skyAmbient: more(outside.skyAmbient, by),
		groundAmbient: more(outside.groundAmbient, by),
		night: evening ? Math.max(dark, lamps) : dark,
		// (No path of light lies on the water under a closed sky.)
		glint: outside.glint * through * through,
		sunStrength: outside.sunStrength * (time === "night" ? night.moon : 1),
	});
	return {
		outside,
		seen: lit(sky(true)),
		people: lit(sky(false)),
		least: mix(...least, dark),
	};
}

type Falling = Pick<Atmosphere, "sunColour" | "sunStrength" | "skyAmbient">;
const bright = ([r, g, b]: Atmosphere["skyAmbient"]) =>
	0.21 * r + 0.72 * g + 0.07 * b;
/** That light, with as much more of the sky's as it takes for `least` to fall on somebody, and for `shade` to do so without the sun. */
export function madeOut<T extends Falling>(
	light: T,
	least: number,
	shade = 0,
): T {
	const { sunColour, sunStrength, skyAmbient } = light;
	const lacks = Math.max(shade, least - bright(sunColour) * sunStrength);
	const more = Math.max(1, lacks / bright(skyAmbient));
	const [r, g, b] = skyAmbient;
	return { ...light, skyAmbient: [r * more, g * more, b * more] };
}

/** `of` for each hour and weather, worked out once. */
export function perHour<T>(of: (hour: Hour) => T) {
	const known = new Map<string, T>();
	return ({ time, weather }: Hour): T => {
		const key = `${time} ${weather}`;
		let own = known.get(key);
		if (own === undefined) known.set(key, (own = of({ time, weather })));
		return own;
	};
}
