/** Has works written on by a model, as somebody at the page asks. */
import type { z } from "zod";
import { round, type Ask } from "../../../shared/making";
import { registered } from "../../../shared/play";
import { HttpError } from "../../app/http-error";
import {
	createStructuredLogRecord,
	errorLogFields,
	writeStructuredLog,
} from "../../app/structured-log";
import type { askFor } from "../../../shared/schemas/works";
import type { Works } from "./works";

type Asked = z.infer<typeof askFor>;

/** One request at a time, whichever work it is for. What comes back is one version, or nothing. */
export function createWriter(works: Works, ask: Ask, stopping: AbortSignal) {
	let busy = false;
	async function written(
		{ request, selected = [], watched }: Asked,
		work: ReturnType<Works["open"]>["work"],
		signal: AbortSignal,
	) {
		try {
			return await round(
				{ text: request, work, selected, watched },
				registered,
				ask,
				signal,
			);
		} catch (error) {
			// (Nobody reads this: whoever asked has gone.)
			if (signal.aborted) throw new HttpError(499, "やめました。");
			writeStructuredLog(
				createStructuredLogRecord(
					"error",
					"writer_error",
					errorLogFields(error),
				),
			);
			throw new HttpError(
				502,
				"AI から答えをもらえませんでした。claude の命令が使えるかを確かめてください。",
			);
		}
	}
	return async (id: string, asked: Asked, cut: AbortSignal) => {
		const signal = AbortSignal.any([cut, stopping]);
		if (busy)
			throw new HttpError(
				429,
				"AI は、ほかの頼みを書いています。終わってから頼んでください。",
			);
		const now = works.open(id);
		if (now.revision !== asked.revision)
			throw new HttpError(409, "この作品は、ほかの所で先に変わっています。", {
				now,
			});
		busy = true;
		try {
			const { tries, written: done } = await written(asked, now.work, signal);
			if (signal.aborted) throw new HttpError(499, "やめました。");
			if (!done)
				throw new HttpError(
					422,
					"AI の直しでは、作品がつながりませんでした。言い方を変えて頼んでください。",
					{ faults: tries.at(-1)!.faults },
				);
			const { edits, says, without, order } = done;
			const played = asked.watched?.played;
			const open = edits.length
				? await works.edit(id, asked.revision, edits, {
						by: "ai",
						says,
						played,
					})
				: { ...works.open(id), made: [] };
			return { ...open, says, without, ...(order && { order }) };
		} finally {
			busy = false;
		}
	};
}
export type Writer = ReturnType<typeof createWriter>;
