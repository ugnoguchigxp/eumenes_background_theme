import type { Atmosphere } from "../climate/atmosphere";
import { mix, smooth, type V } from "../vector";

/** How the hours look in a garden, where one stands among leaves, moss and pale stone and sees no further than its trees. */

type Colour = [number, number, number];
const times = (a: V, b: V): Colour => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
const between = (a: V, b: V, t: number): Colour => [
	mix(a[0], b[0], t),
	mix(a[1], b[1], t),
	mix(a[2], b[2], t),
];
const none: V = [1, 1, 1];

/** The sun's colour by the clear sky's: the lower it stands, the warmer. */
const high: V = [1.03, 0.99, 0.92];
const low: V = [1.06, 0.94, 0.76];
/** What the sky throws into its shade, and what the ground and the leaves throw back: by day, and by night. */
const skyBy: readonly [V, V] = [
	[1.05, 1.06, 1.05],
	[1.75, 2, 2.45],
];
const groundBy: readonly [V, V] = [
	[1.42, 1.38, 1.14],
	[1.7, 1.8, 2.1],
];
/** When the sun is low the sky over the trees is still bright: so much more of it comes into the shade. */
const LOW_SKY = 0.6;
/** Under clouds all the light there is comes from the sky, and one's eye opens to it: by so much more. */
const DULL_SKY = 0.45;
/** By day pale stone and sand lie all about, and throw the sun into every shade: by so much more than in the open country. */
const SUNLIT = 0.27;
const BOUNCED = 0.28;
/** Without a moon the stars' light comes from high up on one side: enough to tell a roof from the sky. */
const STARS: V = [0.42, 0.78, 0.46];
const STARLIGHT = 0.32;
const starry: V = [0.6, 0.72, 0.98];
/** Metres that one sees through a garden's air on a clear day, and through its fog. */
const CLEAR = 1050;
const FOGGY = 74;

/** The light in a garden, for what it is in the open country at that hour and in that weather. */
export function gardenLight(light: Atmosphere): Atmosphere {
	const { night, sun, sunStrength, fog } = light;
	const open = 1 - light.cloud * light.thick;
	const dark = smooth(0.9, 1, night);
	const sinking = smooth(0.6, 0.12, sun[1]);
	const own = between(high, low, sinking);
	const lifted =
		1 +
		(LOW_SKY * sinking * open +
			DULL_SKY * (1 - open) +
			BOUNCED * open * (1 - sinking)) *
			(1 - night);
	/** What the moon falls short of the stars. */
	const stars =
		dark * Math.max(0, STARLIGHT * (0.4 + 0.6 * open) - sunStrength);
	const share = stars / (stars + sunStrength || 1);
	const way = between(sun, STARS, share);
	const long = Math.hypot(...way);
	return {
		...light,
		sun: [way[0] / long, way[1] / long, way[2] / long],
		sunColour: between(
			times(light.sunColour, between(own, none, dark)),
			starry,
			share,
		),
		sunStrength: sunStrength * (1 + SUNLIT * open * (1 - night)) + stars,
		skyAmbient: times(
			light.skyAmbient,
			between(...skyBy, night).map((v) => v * lifted) as Colour,
		),
		groundAmbient: times(
			light.groundAmbient,
			between(...groundBy, night).map((v) => v * lifted) as Colour,
		),
		visibility: mix(
			Math.min(light.visibility, CLEAR),
			FOGGY,
			smooth(0.25, 1, fog),
		),
	};
}
