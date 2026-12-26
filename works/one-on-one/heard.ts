/** What is heard of it: recordings that the tales have already. Each lands where the blow does, whatever lies before it on the tape. */
import { sound } from "../../film/audio";
import { BLOWS } from "./exchange";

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
	["air", BLOWS.straight - 0.06, 0.7],
	["knock", BLOWS.straight, 0.45],
	["air", BLOWS.counter - 0.06, 0.8],
	["thud", BLOWS.counter, 0.7],
	["thud", BLOWS.belly, 0.85],
	["knock", BLOWS.belly, 0.6],
	["air", BLOWS.hook - 0.07, 0.9],
	["thud", BLOWS.hook, 1],
	["steps", BLOWS.hook + 0.3, 0.7],
	["steps", BLOWS.swing - 0.5, 0.6],
	["rush", BLOWS.swing, 0.9],
	["rush", BLOWS.kick - 0.08, 0.8],
	["thud", BLOWS.kick, 1],
	["knock", BLOWS.kick, 0.9],
	["fall", BLOWS.floor, 0.9],
	["arm", BLOWS.floor + 0.42, 0.25],
];
/** So much of it that the kick, where three of them fall together, stays under full scale. */
const LOUD = 0.52;
/** `film`: at which second of the film a second of the fight is. */
export const soundtrack = (film: (second: number) => number) =>
	sound(
		heard.map(([name, second, gain]) => {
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
	);
