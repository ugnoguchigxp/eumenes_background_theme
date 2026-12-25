import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { askedVoice, askedVoices } from "../../shared/schemas/sounds";
import { HttpError } from "../app/http-error";
import { patient } from "../middleware/patient";
import type { Voices } from "../modules/sounds/voices";
import { sent, unread } from "./sent";

const LARGEST = 1024 * 1024;

/** The sounds and voices, as files. */
export const createSoundsRoute = (voices: Voices) =>
	new Hono().get("/:clip", async (c) => {
		const file = await voices.file(c.req.param("clip"));
		if (!file) throw new HttpError(404, "この音はありません。");
		return c.body(await file.arrayBuffer(), 200, {
			"Cache-Control": "no-store",
			"Content-Type": "audio/mpeg",
		});
	});

export function createVoicesRoute(voices: Voices) {
	const route = new Hono()
		.use(
			bodyLimit({
				maxSize: LARGEST,
				onError: () => {
					throw new HttpError(413, "送られた物が大き過ぎます（1 MB まで）。");
				},
			}),
		)
		.post("/", sent(askedVoices), async (c) => {
			const { lines } = c.req.valid("json");
			const found = await Promise.all(lines.map((it) => voices.find(it)));
			return c.json({
				speaks: voices.speaks,
				voices: found.map((it) => it ?? null),
			});
		})
		.post("/one", patient, sent(askedVoice), async (c) =>
			c.json(await voices.make(c.req.valid("json"))),
		);
	route.onError(unread);
	return route;
}
