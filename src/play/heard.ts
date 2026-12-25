/**
 * What a work says of how it is heard: each voice, each sound and the music, where they belong. A sound is written with
 * what makes it, so that it goes wherever that goes. None of it has to be there; without `sound`, a work is silent.
 * What the names stand for is registered (./registered.ts).
 */
import { z } from "zod";

export function heardWith<N extends z.ZodType<string>>(name: N) {
	/** Decibels, against how loud it is by itself. */
	const loud = z.number().min(-24).max(12).optional();
	/** `pace` and `high`: how many times as fast and as high as it is by itself. */
	const voice = z.strictObject({
		name,
		pace: z.number().min(0.6).max(1.6).optional(),
		high: z.number().min(0.7).max(1.4).optional(),
	});
	const some = z.strictObject({ sound: name, loud });
	return {
		/** Of all that happens: what is heard as it is done, or so many seconds later. */
		event: {
			sounds: z
				.array(some.extend({ after: z.number().min(-3).max(10).optional() }))
				.min(1)
				.max(4)
				.optional(),
		},
		/** Of what is said. */
		line: {
			voice: z
				.strictObject({
					/** Seconds of silence before it. All that comes later waits as well. */
					after: z.number().min(0).max(10).optional(),
					loud,
					/** What is read out in its place, where a voice would read it wrongly. (LARM is given no more at once.) */
					read: z.string().trim().min(1).max(150).optional(),
				})
				.optional(),
		},
		person: { voice: voice.optional() },
		/** What goes on all the time. */
		scene: {
			sound: z
				.strictObject({
					around: z.array(some).max(4).optional(),
					music: some.optional(),
				})
				.optional(),
		},
		work: {
			sound: z
				.strictObject({
					/** The voice that tells. */
					told: voice.optional(),
					/** Seconds at the beginning in which nobody is heard yet. */
					prelude: z.number().min(0).max(15).optional(),
				})
				.optional(),
		},
	};
}
