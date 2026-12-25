import { join } from "node:path";
import { happens, type Work } from "../../../shared/play";
import { repositoryRoot } from "../../../shared/root";
import type { OpenWork } from "../../../shared/schemas/works";
import {
	createStructuredLogRecord,
	errorLogFields,
	writeStructuredLog,
} from "../../app/structured-log";
import { judgedOf, type Works } from "./works";

/** Uses the same Chromium camera as the episode catalog. */
export async function takeThumbnail(work: Work, stopping: AbortSignal) {
	const script = join(repositoryRoot(), "studio/scripts/episode-thumbnails.ts");
	const child = Bun.spawn([process.execPath, script, "--work"], {
		stdin: Buffer.from(JSON.stringify(work)),
		stdout: "pipe",
		stderr: "pipe",
		signal: AbortSignal.any([stopping, AbortSignal.timeout(65_000)]),
	});
	const [image, why, code] = await Promise.all([
		new Response(child.stdout).bytes(),
		new Response(child.stderr).text(),
		child.exited,
	]);
	const webp = Buffer.from(image);
	if (
		code ||
		webp.toString("ascii", 0, 4) !== "RIFF" ||
		webp.toString("ascii", 8, 12) !== "WEBP"
	)
		throw new Error(
			why.trim().slice(0, 600) || "サムネイルを撮影できませんでした。",
		);
	return webp;
}

/** Keeps one photograph per work and draws only one at a time. */
export function createThumbnails(
	works: Pick<Works, "thumbnail" | "keepThumbnail">,
	take: (work: Work) => Promise<Buffer>,
) {
	const waiting = new Map<string, Promise<Buffer | undefined>>();
	let last = Promise.resolve();
	return async (open: OpenWork) => {
		const { id, version, draft } = open;
		if (draft) return undefined;
		const kept = works.thumbnail(id, version);
		if (kept) return kept;
		const key = `${id}/${version}`;
		const pending = waiting.get(key);
		if (pending) return pending;
		const { work, faults } = judgedOf(open);
		if (faults.length || !happens(work)) return undefined;
		const picture = last
			.then(async () => {
				const image = await take(work);
				return (await works.keepThumbnail(id, version, image))
					? image
					: undefined;
			})
			.catch((error: unknown) => {
				writeStructuredLog(
					createStructuredLogRecord("error", "thumbnail_error", {
						workId: id,
						...errorLogFields(error),
					}),
				);
				return undefined;
			})
			.finally(() => waiting.delete(key));
		waiting.set(key, picture);
		last = picture.then(() => {});
		return picture;
	};
}
