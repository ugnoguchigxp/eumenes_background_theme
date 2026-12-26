/** The studio for programs that write works: a few tools, which do with works what the pages do. */
import { z, type ZodType } from "zod";
import { craft } from "../../../shared/making";
import { registered, type Fault } from "../../../shared/play";
import {
	newWork,
	someEdits,
	type OpenWork,
} from "../../../shared/schemas/works";
import type { AppEnv } from "../../app/env";
import { HttpError } from "../../app/http-error";
import {
	createStructuredLogRecord,
	errorLogFields,
	writeStructuredLog,
} from "../../app/structured-log";
import type { Voices } from "../sounds/voices";
import { exportWork, heardBy, secondsOf } from "../works/playing";
import { formFault, judgedOf, playable, type Works } from "../works/works";

const id = z.string().describe("the id of the work");
const revision = someEdits.shape.revision.describe(
	"the revision of the work that this is meant for, as the last answer gave it",
);
const ONLY_IF_NEWEST =
	'If the work has changed since that revision, nothing is done and "now" is the work as it is.';
const OUTCOME =
	'The answer has the new "revision", "seconds" (how long the work plays), "url" (where a person can watch it) and "faults". While there are faults the work is stored, but plays only as far as the first of them in each scene. Of each fault, "step" is 1 form, 2 names, 3 what can be done at that moment or 4 places; "of" is the id of the part it is about, "why" what is wrong, "may" names that would do, and "fix" edits that would put it right.';

/** The same form, told in half the letters: what comes in it more than once is written once. */
const short = <S extends ZodType>(schema: S) => {
	const input = () => {
		const told = z.toJSONSchema(schema, { io: "input", reused: "ref" });
		// (What Zod calls __schema12 is named more than a hundred times.)
		const text = JSON.stringify(told).replaceAll("__schema", "t");
		return JSON.parse(text) as Record<string, unknown>;
	};
	return {
		"~standard": {
			...schema["~standard"],
			jsonSchema: { input, output: input },
		},
	};
};

const told = ({ step, of, why, may, fix }: Fault) => ({
	step,
	of,
	why,
	may,
	fix,
});
const report = (error: unknown) =>
	writeStructuredLog(
		createStructuredLogRecord("error", "mcp_error", errorLogFields(error)),
	);

type Answer = {
	content: { type: "text"; text: string }[];
	isError?: boolean;
};
const answer = (it: unknown, isError = false): Answer => ({
	content: [
		{ type: "text", text: typeof it === "string" ? it : JSON.stringify(it) },
	],
	...(isError && { isError }),
});
/** What went wrong, told so that whoever called can do better. */
function failure(error: unknown) {
	if (!(error instanceof HttpError) || error.status >= 500) report(error);
	if (!(error instanceof HttpError))
		return answer({ message: "the studio failed" }, true);
	const { message, details } = error;
	const { faults, now } = details;
	return answer({ message, faults: faults?.map(told), now }, true);
}

export async function createMcp(works: Works, env: AppEnv, voices: Voices) {
	const { createMcpHandler, McpServer } =
		await import("@modelcontextprotocol/server");
	const outcome = async (open: OpenWork) => {
		const judged = judgedOf(open);
		return {
			id: open.id,
			revision: open.revision,
			faults: judged.faults.map(told),
			seconds: await secondsOf(judged, heardBy(voices, open.episode)),
			url: `http://localhost:${env.port}/works/${open.id}/play`,
		};
	};

	function serverOf() {
		const server = new McpServer(
			{ name: "theater-studio", version: "1.0.0" },
			{
				instructions:
					"Writes short plays that people watch in 3D. Call list_parts first: it has all that a work may name and the rules for writing one. Then create_work, and edit_work until it has no faults.",
			},
		);
		const tool = <S extends ZodType>(
			name: string,
			description: string,
			schema: S,
			run: (args: z.output<S>) => unknown,
			readOnlyHint = false,
		) =>
			server.registerTool(
				name,
				{
					description,
					inputSchema: short(schema),
					annotations: {
						readOnlyHint,
						destructiveHint: false,
						openWorldHint: false,
					},
				},
				async (args: z.output<S>) => {
					try {
						return answer(await run(args));
					} catch (error) {
						return failure(error);
					}
				},
			);

		tool(
			"list_parts",
			"All that a work may name (stages with their marks, props, traits of people), what can happen in it, and the rules for writing and changing one. Read this before you write.",
			z.strictObject({}),
			() => craft(registered),
			true,
		);
		tool(
			"list_works",
			"All works, the one changed last first: id, title, and how many scenes and faults each has.",
			z.strictObject({}),
			() => ({ works: works.list() }),
			true,
		);
		tool(
			"read_work",
			'A work as it is now, with its "revision", its "faults" and how many "seconds" it plays.',
			z.strictObject({
				id,
				scene: z
					.string()
					.optional()
					.describe("the id of a scene, to be given only that one of them"),
			}),
			async ({ id, scene }) => {
				const open = works.open(id);
				const { work } = open;
				const scenes =
					scene === undefined
						? work.scenes
						: work.scenes.filter(({ id }) => id === scene);
				if (scene !== undefined && !scenes.length) {
					const fault = formFault("scene", `there is no scene ${scene}`);
					const may = work.scenes.map(({ id }) => id);
					throw new HttpError(422, "その場面はありません。", {
						faults: [{ ...fault, may }],
					});
				}
				return { ...(await outcome(open)), work: { ...work, scenes } };
			},
			true,
		);
		tool(
			"create_work",
			`Makes a new work. ${OUTCOME}`,
			newWork.extend({
				work: z
					.record(z.string(), z.unknown())
					.optional()
					.describe(
						'a whole work, in the form that read_work gives, and without "madeWith", which the studio records; if it is left out the work is empty, and edit_work writes it',
					),
			}),
			async ({ work }) => outcome(await works.create(work, "mcp")),
		);
		tool(
			"edit_work",
			`Changes a work by edits, done one after the other, all or none. ${OUTCOME} "made" has the ids of all that was put in. ${ONLY_IF_NEWEST}`,
			someEdits.extend({
				id,
				revision,
				says: someEdits.shape.says.describe(
					"what the edits do, in one short sentence for the history",
				),
				played: someEdits.shape.played.describe(
					"give this if somebody is watching the work: the scene and the last beat of it that have begun. Edits that would change anything up to the end of that beat are refused, so that the work can be written on while it is played",
				),
			}),
			async ({ id, revision, edits, says, played }) => {
				const { made, ...open } = await works.edit(id, revision, edits, {
					by: "mcp",
					says,
					played,
				});
				return { ...(await outcome(open)), made };
			},
		);
		tool(
			"undo_work",
			`Takes a work back to the version that the present one was made from. ${OUTCOME} ${ONLY_IF_NEWEST}`,
			z.strictObject({ id, revision }),
			async ({ id, revision }) =>
				outcome(await works.goTo(id, revision, "before")),
		);
		tool(
			"export_work",
			'Makes a page of a work, one HTML file that plays without the studio, and answers with its "path" on this computer. Only a work without faults can be exported.',
			z.strictObject({ id }),
			async ({ id }) => {
				const open = works.open(id);
				const path = await exportWork(
					id,
					playable(open),
					env.databaseUrl,
					heardBy(voices, open.episode),
				);
				return { id, revision: open.revision, path };
			},
		);
		return server;
	}

	return createMcpHandler(serverOf, { onerror: report });
}
