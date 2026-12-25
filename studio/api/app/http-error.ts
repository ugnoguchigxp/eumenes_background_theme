import type { Problem } from "../../shared/schemas/works";

export class HttpError extends Error {
	constructor(
		public readonly status: number,
		message: string,
		/** What the answer says besides the message. */
		public readonly details: Omit<Problem, "message"> = {},
	) {
		super(message);
		this.name = "HttpError";
	}
}
