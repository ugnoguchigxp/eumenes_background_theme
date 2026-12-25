import { zValidator } from "@hono/zod-validator";
import { HTTPException } from "hono/http-exception";
import type { ZodType } from "zod";
import { HttpError } from "../app/http-error";
import { formFault } from "../modules/works/works";

/** What is sent as JSON has to be of this form. */
export const sent = <S extends ZodType>(schema: S) =>
	zValidator("json", schema, (result) => {
		if (!result.success)
			throw new HttpError(422, "送られた物の形が合いません。", {
				faults: result.error.issues.map(({ path, message }) =>
					formFault(path.join(".") || "the request", message),
				),
			});
	});

/** Says in our own words that something could not be read as JSON; all else is thrown on. */
export const unread = (error: Error): never => {
	// (The validator throws this of its own when it cannot read the JSON.)
	if (error instanceof HTTPException && error.status === 400)
		throw new HttpError(400, "送られた物を JSON として読めません。");
	throw error;
};
