import { z } from "zod";

export const id = z.string().regex(/^[a-z0-9]{1,40}$/);
/** Times are in ISO 8601, in UTC. */
export const when = z.string();

/** GET /api/works */
export const workList = z.object({
	works: z.array(
		z.object({
			id,
			title: z.string(),
			scenes: z.number(),
			/** How many things are wrong with it. */
			faults: z.number(),
			updatedAt: when,
		}),
	),
});
