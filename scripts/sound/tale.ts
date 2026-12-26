/** The score of a tale (../play/tales) that says itself who speaks in it, and how: what is left to say is what else is heard. */
import { form } from "../../src/play";
import { feet, inWater } from "./common";
import { type Heard, type Score, type Sound, takesOf } from "./score";
import { writtenIn } from "./written";

type Stage = keyof typeof feet;
export function taleScore(
	name: string,
	json: { title: string },
	{
		walks = [],
		hoofs,
		knocks,
		sounds,
		scenes,
		deeds,
	}: {
		/** The stages on which somebody is heard to walk. */
		walks?: readonly Stage[];
		/** One hoof coming down, if there is a horse in it. */
		hoofs?: Sound;
		/** One knock on a table, if somebody raps on it. */
		knocks?: Sound;
		sounds: Readonly<Record<string, Sound>>;
		scenes: Heard["scenes"];
		/** What is done, what is heard of it, and how many seconds after that. */
		deeds: readonly (readonly [event: string, clip: string, after?: number])[];
	},
): Score {
	const wades = walks.includes("river-bank");
	const steps = walks.map((it) => [feet[it].name, feet[it].sound] as const);
	// Registering the whole shelf need not parse any of its scripts.
	let heard: Heard | undefined;
	return {
		title: json.title,
		work: `scripts/play/tales/${name}.json`,
		out: `verification-reports/sound/${name}`,
		sounds: {
			...sounds,
			...Object.fromEntries(steps),
			...(wades && { "step-water": inWater }),
			...(hoofs && { hoof: hoofs }),
			...(knocks && { knock: knocks }),
		},
		get heard() {
			return (heard ??= {
				...writtenIn(form.parse(json), {
					steps: Object.fromEntries(
						walks.map((it) => [it, takesOf(feet[it].name, feet[it].sound)]),
					),
					wet: wades ? takesOf("step-water", inWater) : [],
				}),
				...(hoofs && { hoofs: takesOf("hoof", hoofs) }),
				...(knocks && { knocks: takesOf("knock", knocks) }),
				scenes,
				deeds: deeds.map(([event, clip, after]) => ({
					event,
					clip,
					...(after !== undefined && { after }),
				})),
			});
		},
	};
}
