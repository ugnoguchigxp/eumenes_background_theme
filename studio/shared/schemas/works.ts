/** What the API and the pages tell each other of works. */
import { z } from "zod";
import {
	editForm,
	form,
	name,
	orderForm,
	playedForm,
	type Fault,
} from "../play";
import { episodeId } from "./episodes";

const id = z.string().regex(/^[a-z0-9]{1,40}$/);
/** Who made a version: a person at the page, the page's writer, or a program that came by MCP. */
const maker = z.enum(["person", "ai", "mcp"]);
export type Maker = z.infer<typeof maker>;
/** Words to a version: what it is about. */
const says = z.string().max(200);
/** Times are in ISO 8601, in UTC. */
const when = z.string();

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
/** One work as it is now: GET /api/works/:id, and the answer to all that changes it. */
export const openWork = z.object({
	id,
	episode: episodeId.optional(),
	draft: z.boolean().optional(),
	/** One more each time that the work becomes another, forward or back. Whoever changes it says which they saw. */
	revision: z.number(),
	/** The version that it is now. */
	version: z.number(),
	work: form,
	/** Whether there is one to go back to, and one to go forward to. */
	before: z.boolean(),
	after: z.boolean(),
	updatedAt: when,
});
export type OpenWork = z.infer<typeof openWork>;

/** POST /api/works: an empty one if none is given. */
export const newWork = z.strictObject({ work: z.unknown().optional() });

const revision = z.int().min(1);
/** POST /api/works/:id/edits */
export const someEdits = z.strictObject({
	revision,
	edits: z.array(editForm).min(1).max(200),
	says: says.optional(),
	/** Another for each lot of edits, and the same when one is sent again: it is done once, whoever changed the work since. */
	key: z.string().min(1).max(40).optional(),
	/** How far it has been played: what of it has been seen stays as it is, or nothing is done. */
	played: playedForm.optional(),
});
export const editedWork = openWork.extend({
	/** The ids of all that was put in; none if it had been done before (see `key`). */
	made: z.array(z.string()),
});

/** POST /api/works/:id/head: to the version it was made from, to the newest made from it, or to any by its number. */
export const goTo = z.strictObject({
	revision,
	to: z.union([z.enum(["before", "after"]), z.int().min(1)]),
});

/** GET /api/works/:id/revision: asked for again and again, to see whether somebody else has changed it. */
export const workRevision = z.object({ revision: z.number() });

/** GET /api/works/:id/versions, the newest first. */
export const versionList = z.object({
	head: z.number(),
	versions: z.array(
		z.object({
			id: z.number(),
			/** The version it was made from. */
			parent: z.number().nullable(),
			by: maker,
			says,
			madeAt: when,
		}),
	),
});

/** POST /api/works/:id/ask: has the work written on, or changed. */
export const askFor = z.strictObject({
	revision,
	request: z.string().trim().min(1).max(1000),
	/** Ids of parts: what "this" means in the request. */
	selected: z.array(z.string().max(40)).max(40).optional(),
	/** There if it is being watched: how far it has been played, and the shot it is seen in. */
	watched: z
		.strictObject({
			played: playedForm.optional(),
			shot: name.optional(),
		})
		.optional(),
});
export type Watched = NonNullable<z.infer<typeof askFor>["watched"]>;
export const askedWork = editedWork.extend({
	/** What was done, in a sentence. */
	says,
	/** What was asked for and is not to be had. */
	without: z.array(z.string()),
	/** What the show is to do. */
	order: orderForm.optional(),
});

/** GET /api/works/:id/page/size: letters, in bytes, of the page that is exported. */
export const pageSize = z.object({
	/** Of the work alone. */
	work: z.number(),
	/** Of what plays it: the same for every work. */
	rest: z.number(),
});

const fault = z.custom<Fault>(
	(it) => typeof it === "object" && it !== null && "kind" in it,
);
/**
 * Any answer that is no success. 409: somebody was faster, and `now` is the work as it is. 422: what was sent would
 * spoil the work, or cannot be done with it, and `faults` say why.
 */
export const problem = z.object({
	message: z.string(),
	faults: z.array(fault).optional(),
	now: openWork.optional(),
});
export type Problem = z.infer<typeof problem>;
