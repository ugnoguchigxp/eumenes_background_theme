import type { AppType } from "@api/app/hono";
import { hc } from "hono/client";
import type { ZodType } from "zod";
import type { Problem } from "@shared/schemas/works";

/** The API answered, but not with what was asked for: `problem` is what it said of it. */
export class ApiStatusError extends Error {
	override name = "ApiStatusError";
	constructor(
		readonly status: number,
		readonly problem: Problem,
	) {
		super(problem.message);
	}
}

/** The API answered with something that is not of the agreed form. */
export class ApiResponseFormatError extends Error {
	override name = "ApiResponseFormatError";
	constructor() {
		super("Invalid API response.");
	}
}

/** Each way of the API, typed as the server has it: `client.works.$get()`. */
export const client = hc<AppType>("/api");

async function problemOf(
	response: Pick<Response, "status" | "json">,
): Promise<Problem> {
	// Only an error can carry a conflicting copy of the whole work.
	const { problem } = await import("@shared/schemas/works");
	// (An answer that is not JSON has only its status to tell.)
	const said = problem.safeParse(await response.json().catch(() => undefined));
	return said.data ?? { message: `Request failed: ${response.status}` };
}

export async function checkStatus(
	response: Pick<Response, "ok" | "status" | "json">,
) {
	if (!response.ok)
		throw new ApiStatusError(response.status, await problemOf(response));
}

/** What an answer of `client` holds, once it is known to be of the form that both sides agreed on (shared/schemas). */
export async function read<T>(
	response: Pick<Response, "ok" | "status" | "json">,
	schema: ZodType<T>,
): Promise<T> {
	await checkStatus(response);
	const body: unknown = await response.json().catch((error: unknown) => {
		if (error instanceof SyntaxError) throw new ApiResponseFormatError();
		throw error;
	});
	const result = schema.safeParse(body);
	if (!result.success) throw new ApiResponseFormatError();
	return result.data;
}
