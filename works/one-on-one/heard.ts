/** What is heard of it: recordings that the tales have already. Each lands where the blow does, whatever lies before it on the tape. */
import { sound } from "../../film/audio";
import { BLOWS, type exchange } from "./exchange";
import { scrapes } from "./scrapes";

const tapes = {
	thud: {
		url: new URL(
			"../../scripts/play/tales/eight-barrels/thud-1.mp3",
			import.meta.url,
		),
		lands: 0.03,
	},
	knock: {
		url: new URL(
			"../../scripts/play/tales/eight-barrels/thud-2.mp3",
			import.meta.url,
		),
		lands: 0.03,
	},
	fall: {
		url: new URL(
			"../../scripts/play/tales/eight-barrels/fall-1.mp3",
			import.meta.url,
		),
		lands: 0.11,
	},
	arm: {
		url: new URL(
			"../../scripts/play/tales/eight-barrels/fall-2.mp3",
			import.meta.url,
		),
		lands: 0.11,
	},
	air: {
		url: new URL(
			"../../scripts/play/tales/not-in-heaven/whoosh-1.mp3",
			import.meta.url,
		),
		lands: 0.57,
		lasts: 0.8,
	},
	rush: {
		url: new URL(
			"../../scripts/play/tales/not-in-heaven/whoosh-2.mp3",
			import.meta.url,
		),
		lands: 0.59,
		lasts: 0.8,
	},
	steps: {
		url: new URL(
			"../../scripts/play/tales/only-the-name/stumble-3.mp3",
			import.meta.url,
		),
		lands: 0.48,
		lasts: 1.5,
	},
};
const heard: readonly (readonly [keyof typeof tapes, number, number])[] = [
	["air", BLOWS.jab, 1],
	["air", BLOWS.straight - 0.06, 0.9],
	["knock", BLOWS.straight, 0.8],
	["thud", BLOWS.straight, 0.35],
	["air", BLOWS.counter - 0.06, 0.8],
	["thud", BLOWS.counter, 0.7],
	["thud", BLOWS.belly, 0.85],
	["knock", BLOWS.belly, 0.6],
	["air", BLOWS.hook - 0.07, 0.9],
	["thud", BLOWS.hook, 1],
	["steps", BLOWS.hook + 0.3, 0.7],
	["rush", BLOWS.swing, 0.9],
	["rush", BLOWS.kick - 0.016, 0.8],
	["thud", BLOWS.kick, 1],
	["knock", BLOWS.kick, 0.9],
	["fall", BLOWS.floor, 0.9],
	["arm", BLOWS.floor + 0.42, 0.25],
];
/** So much of it that the kick, where three of them fall together, stays under full scale. */
const LOUD = 0.52;

/** How loud the wind is; and how many times as fast as it was taken the air goes by the leg in the slow part. */
const WIND = 0.3;
const DEEP = 0.45;
/** One footstep each on trodden earth; the first of them is louder than the others. */
const earth = [
	{
		url: new URL(
			"../../scripts/play/tales/on-one-foot/step-earth-1.mp3",
			import.meta.url,
		),
		gain: 0.45,
	},
	{
		url: new URL(
			"../../scripts/play/tales/on-one-foot/step-earth-2.mp3",
			import.meta.url,
		),
		gain: 1,
	},
	{
		url: new URL(
			"../../scripts/play/tales/on-one-foot/step-earth-3.mp3",
			import.meta.url,
		),
		gain: 1,
	},
];
/** A young man who sighs three times: where the air goes out of him. Cut short it is how one breathes with a blow. */
const sighs = [
	{
		url: new URL(
			"../../scripts/play/tales/only-the-name/sigh-1.mp3",
			import.meta.url,
		),
		from: 0.95,
	},
	{
		url: new URL(
			"../../scripts/play/tales/only-the-name/sigh-2.mp3",
			import.meta.url,
		),
		from: 0.5,
	},
	{
		url: new URL(
			"../../scripts/play/tales/only-the-name/sigh-3.mp3",
			import.meta.url,
		),
		from: 0.68,
	},
] as const;
/** Who breathes out when, how loud, and for how many seconds: Bo is the heavier one, and it is lower with him. */
const breaths: readonly (readonly [
	who: "ash" | "bo",
	at: number,
	gain: number,
	lasts: number,
	sigh: 0 | 1 | 2,
])[] = [
	["bo", BLOWS.jab - 0.05, 0.7, 0.16, 1],
	["bo", BLOWS.straight - 0.05, 0.8, 0.18, 2],
	["ash", BLOWS.straight + 0.03, 0.7, 0.2, 1],
	["ash", BLOWS.counter - 0.05, 0.9, 0.16, 1],
	["ash", BLOWS.belly - 0.05, 0.9, 0.18, 2],
	["bo", BLOWS.belly + 0.03, 1.5, 0.45, 1],
	["ash", BLOWS.hook - 0.05, 1, 0.16, 1],
	["bo", BLOWS.hook + 0.7, 0.9, 0.6, 2],
	["bo", BLOWS.hook + 1.3, 0.8, 0.4, 1],
	["bo", BLOWS.swing - 0.12, 1.3, 0.3, 1],
	["ash", BLOWS.kick - 0.02, 1.2, 0.2, 1],
	["bo", BLOWS.floor + 0.04, 1.2, 0.5, 2],
	["ash", BLOWS.floor + 0.85, 1.1, 1.3, 0],
];
const PITCH = { ash: 1.12, bo: 0.84 } as const;

/** `film`: at which second of the film a second of the fight is. `long`: seconds of the film. */
export function soundtrack(
	film: (second: number) => number,
	fight: Pick<ReturnType<typeof exchange>, "tracks">,
	long: number,
) {
	const [slow, hit] = [film(BLOWS.kick - 0.2), film(BLOWS.kick)];
	const wind = new URL(
		"../../scripts/play/tales/carob-for-grandchildren/dry-1.mp3",
		import.meta.url,
	);
	return sound([
		// An empty square in the heat; it falls away while all goes slowly, and comes back when it is over.
		{
			url: wind,
			start: 0,
			gain: WIND,
			duration: slow + 0.3,
			fades: [0.4, 0.6],
		},
		{
			url: wind,
			start: hit + 0.4,
			offset: hit + 0.4,
			gain: WIND,
			duration: long - hit - 0.4,
			fades: [0.9, 0.3],
		},
		// The same wind, as slow as all the rest: it swells until the kick lands, and is cut off there.
		{
			url: wind,
			start: slow - 0.2,
			offset: 4,
			gain: 2.6 * WIND,
			duration: (hit - slow + 0.2) * DEEP,
			rate: DEEP,
			fades: [0.6, 0.03],
		},
		// The leg through the air, as slow as it is seen.
		{
			url: tapes.rush.url,
			start: hit - 0.07 - tapes.rush.lands / DEEP,
			gain: 0.6,
			duration: 0.8,
			rate: DEEP,
			fades: [0.3, 0.3],
		},
		...heard.map(([name, second, gain]) => {
			const {
				url,
				lands,
				lasts = 1,
			}: (typeof tapes)[typeof name] & { lasts?: number } = tapes[name];
			return {
				url,
				start: film(second) - lands,
				gain: LOUD * gain,
				duration: lasts,
			};
		}),
		...scrapes(fight.tracks).map(({ at, much }, i) => {
			const { url, gain } = earth[i % earth.length]!;
			return {
				url,
				start: Math.max(0, film(at) - 0.05),
				offset: 0.09,
				gain: gain * (0.25 + 0.5 * Math.min(1, much / 0.45)),
				duration: 0.3,
				rate: 0.9 + 0.07 * (i % 4),
				fades: [0, 0.08] as const,
			};
		}),
		...breaths.map(([who, at, gain, lasts, sigh]) => {
			const { url, from } = sighs[sigh];
			const rate = PITCH[who];
			return {
				url,
				start: film(at),
				offset: from,
				gain: 0.6 * gain,
				duration: lasts * rate,
				rate,
				fades: [0.02, Math.min(0.5 * lasts, 0.25)] as const,
			};
		}),
	]);
}
