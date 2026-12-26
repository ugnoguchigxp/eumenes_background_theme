/** The same saved script, version and audio source for watching and for exporting a video. */
import { createHash } from "node:crypto";
import { check, registered, type Judgement } from "../../../shared/play";
import type { VideoKind } from "../../../shared/schemas/videos";
import { HttpError } from "../../app/http-error";
import type { Voices } from "../sounds/voices";
import { episodeDraft, openEpisode } from "./episodes";
import { heardBy } from "./playing";
import { judgedOf, type Works } from "./works";

export type WatchSource = { kind: VideoKind; id: string };
type Watched = Pick<Judgement, "work" | "faults"> & {
	editor: string;
	version?: number;
	key: string;
	voices: Pick<Voices, "track">;
};

export async function watchSource(
	{ kind, id }: WatchSource,
	works: Pick<Works, "open" | "idInPlaceOf">,
	voices: Pick<Voices, "track">,
): Promise<Watched> {
	if (kind === "episodes") {
		const original = await openEpisode(id);
		if (!original) throw new HttpError(404, "このエピソードはありません。");
		const linked = works.idInPlaceOf(id);
		if (linked)
			return watchSource({ kind: "works", id: linked }, works, voices);
		const work = episodeDraft(id, original);
		const { faults } = check(work, registered);
		return {
			work,
			faults,
			editor: `/episodes/${id}/edit`,
			key: `episodes/${id}`,
			voices: heardBy(voices, id),
		};
	}
	const open = works.open(id);
	return {
		...judgedOf(open),
		editor: `/works/${open.id}`,
		key: open.episode ? `episodes/${open.episode}` : `works/${open.id}`,
		version: open.version,
		voices: heardBy(voices, open.episode),
	};
}

/** An export started from a stale playback page should ask for a refresh. */
export const watchStamp = ({ work, key, version }: Watched) =>
	createHash("sha256")
		.update(JSON.stringify([key, version, work]))
		.digest("hex");
