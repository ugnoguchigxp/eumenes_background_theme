/** The kinds of sounds that most works ask for (./score.ts). */
import { close, place, type Sound } from "./score";

/** What goes on all the time where a scene is. */
export const around = (means: string, prompt: string, loud = -36): Sound => ({
	means,
	task: "sound-effect",
	prompt: `${prompt}, ${place}`,
	seconds: 30,
	takes: 2,
	loud,
	goes: "steady",
});
/** Something that is over at once. */
export const once = (
	means: string,
	prompt: string,
	seconds: number,
	loud: number,
	more: Partial<Sound> = {},
): Sound => ({
	means,
	task: "sound-effect",
	prompt: `${prompt}, ${close}`,
	seconds: Math.ceil(seconds + 0.6),
	takes: 2,
	loud,
	goes: { once: seconds },
	above: 70,
	...more,
});
/** A few notes that say what to think of it, played by what a work is played with. */
export const stings =
	(by: string) =>
	(means: string, prompt: string, seconds: number, loud: number): Sound => ({
		means,
		task: "music",
		prompt: `${prompt}, very short musical sting, ${by}, no vocals`,
		seconds: Math.ceil(seconds + 1),
		takes: 2,
		loud,
		goes: { once: seconds },
		above: 60,
		alone: true,
	});
/** What goes on under a scene: longer than that is, or nothing is heard at its end. (LARM makes 120 seconds at the most.) */
export const music = (
	means: string,
	prompt: string,
	seconds: number,
	bpm: number,
): Sound => ({
	means,
	task: "music",
	prompt,
	seconds,
	bpm,
	takes: 1,
	loud: -29,
});
