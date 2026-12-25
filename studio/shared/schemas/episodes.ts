import { z } from "zod";

export const episodeId = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const episodeList = z.object({
	episodes: z.array(
		z.object({ id: episodeId, title: z.string(), thumbnail: z.boolean() }),
	),
});
