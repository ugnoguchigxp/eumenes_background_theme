/** What the API and the pages tell each other of what is heard. */
import { z } from "zod";
import { form, name } from "../play";

/** A line as a voice is asked for it. */
export const askedVoice = z.strictObject({
	name,
	pace: z.number().min(0.6).max(1.6),
	high: z.number().min(0.7).max(1.4),
	read: z.string().min(1).max(150),
});
/** POST /api/voices: which of these lines somebody has said already. */
export const askedVoices = z.strictObject({
	lines: z.array(askedVoice).max(2000),
});
/** What a line is heard as: a clip, by the name that GET /api/sounds/:clip has it by. */
export const voice = z.object({ name: z.string(), seconds: z.number() });
export type Voice = z.infer<typeof voice>;
export const voiceList = z.object({
	/** Whether voices can be made here that nobody has said yet: POST /api/voices/one makes one. */
	speaks: z.boolean(),
	/** In the order in which they were asked for. */
	voices: z.array(voice.nullable()),
});

const clips = z.record(
	z.string(),
	z.object({
		data: z.string(),
		seconds: z.number(),
		loops: z.literal(true).optional(),
		alone: z.literal(true).optional(),
	}),
);
const track = z.object({
	clips,
	voices: z.array(
		z.object({
			event: z.string().optional(),
			who: z.string().optional(),
			text: z.string(),
			clip: z.string(),
			loud: z.number().optional(),
		}),
	),
	scenes: z.record(
		z.string(),
		z.object({
			around: z.array(z.string()),
			music: z.array(z.string()),
			loud: z.record(z.string(), z.number()).optional(),
		}),
	),
	deeds: z.array(
		z.object({
			event: z.string(),
			clip: z.string(),
			after: z.number().optional(),
			loud: z.number().optional(),
			nth: z.number().optional(),
		}),
	),
	steps: z.record(z.string(), z.array(z.string())),
	wet: z.array(z.string()),
	prelude: z.number().optional(),
});
export const episodeAudio = z.object({ work: form, track });
export type EpisodeAudio = z.infer<typeof episodeAudio>;
