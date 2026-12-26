/** What is heard of it: recordings that the tales have already. */
import { sound } from "../../film/audio";
import { LONG, showings } from "./cuts";

/** `lands`: at which second of the tape it is. */
const tapes = {
	/** A heavy one comes down; what lies flat on the mat; and the arm that beats it. */
	body: {
		url: new URL(
			"../../scripts/play/tales/eight-barrels/fall-1.mp3",
			import.meta.url,
		),
		lands: 0.11,
	},
	flat: {
		url: new URL(
			"../../scripts/play/tales/eight-barrels/flops-1.mp3",
			import.meta.url,
		),
		lands: 0.6,
	},
	slap: {
		url: new URL(
			"../../scripts/play/tales/tesla-at-sunset/clap-1.mp3",
			import.meta.url,
		),
		lands: 0.275,
	},
	feet: {
		url: new URL(
			"../../scripts/play/tales/game-boy-and-proteins/fall-carpet-1.mp3",
			import.meta.url,
		),
		lands: 0.51,
	},
	step: {
		url: new URL(
			"../../scripts/play/tales/game-boy-and-proteins/fall-carpet-2.mp3",
			import.meta.url,
		),
		lands: 0.51,
	},
	cloth: {
		url: new URL(
			"../../scripts/play/tales/thor-the-bride/cloth-1.mp3",
			import.meta.url,
		),
		lands: 0.85,
	},
	silk: {
		url: new URL(
			"../../scripts/play/tales/thor-the-bride/cloth-2.mp3",
			import.meta.url,
		),
		lands: 0.7,
	},
	/** A young man breathes out hard. */
	breath: {
		url: new URL(
			"../../scripts/play/tales/only-the-name/sigh-2.mp3",
			import.meta.url,
		),
		lands: 0.5,
	},
};
type Heard = readonly [
	name: keyof typeof tapes,
	at: number,
	gain: number,
	/** Seconds of the film before and after that moment. */
	span: readonly [before: number, after: number],
	rate?: number,
];
/** All of it stays under full scale, where he comes down too. */
const LOUD = 0.55;

export function soundtrack() {
	const all = showings.flatMap(({ thrown, slow, from, film, starts }) => {
		const { steps, enters, lifts, lands, sits, onFeet } = thrown;
		const slowly = slow ? 0.5 : 1;
		const heard: Heard[] = [
			...steps.map((at, i): Heard => [
				i % 2 ? "step" : "feet",
				at,
				slow ? 0.35 : 0.5,
				[0.03, 0.25],
				(1.15 - 0.1 * (i % 3)) * slowly,
			]),
			["cloth", enters + 0.1, 5, [0.25, 0.3], 0.9 * slowly],
			["silk", lifts + 0.05, 7, [0.3, 0.35], 0.8 * slowly],
			["breath", lifts - 0.04, 0.9, [0, 0.22], 1.1],
			["cloth", lands - 0.06, 6, [0.2, 0.25], 1],
			...(sits
				? [["flat", sits, 0.3, [0.03, 0.3], slow ? 0.6 : 0.9] as const]
				: []),
			...(onFeet
				? ([
						["feet", lands, 1.5, [0.03, 0.4], 0.8],
						["body", lands, 0.4, [0.03, 0.35], 1.15],
						["breath", lands + 0.1, 0.8, [0, 0.3], 1],
					] as const)
				: ([
						["body", lands, 0.8, [0.03, 0.5], 0.9],
						["flat", lands, 0.6, [0.03, 0.3], 0.85],
						["slap", lands + 0.004, 0.5, [0.02, 0.3], 0.8],
						["breath", lands + 0.03, 1.1, [0, 0.4], 0.82],
					] as const)),
		];
		return heard
			.filter(([, at]) => at >= from)
			.map(([name, at, gain, [before, after], rate = 1]) => {
				const { url, lands } = tapes[name];
				const lead = Math.min(before, lands / rate, film(at) - starts);
				return {
					url,
					start: film(at) - lead,
					offset: lands - lead * rate,
					gain: LOUD * gain,
					duration: (lead + after) * rate,
					rate,
					fades: [0.6 * lead, 0.5 * after] as const,
				};
			});
	});
	return sound([
		// A quiet garden, outside.
		{
			url: new URL(
				"../../scripts/play/tales/sugar-water/garden-1.mp3",
				import.meta.url,
			),
			start: 0,
			gain: 1.6,
			duration: LONG,
			fades: [0.5, 0.6],
		},
		...all,
	]);
}
