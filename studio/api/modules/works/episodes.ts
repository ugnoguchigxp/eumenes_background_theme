import { join } from "node:path";
import { scores } from "../../../shared/making";
import { form, voices, type Work } from "../../../shared/play";
import { repositoryRoot } from "../../../shared/root";
import { episodeId } from "../../../shared/schemas/episodes";
import { episodeAudio } from "../../../shared/schemas/sounds";

const folderOf = (root: string) => join(root, "scripts/play/tales");
const byTitle = new Intl.Collator("ja");

export const thumbnailPath = (id: string, root = repositoryRoot()) =>
	join(root, "studio/web/assets/episodes", `${id}.webp`);

export async function openEpisode(id: string, root = repositoryRoot()) {
	if (!episodeId.safeParse(id).success) return undefined;
	const file = Bun.file(join(folderOf(root), `${id}.json`));
	if (!(await file.exists())) return undefined;
	return form.parse(await file.json());
}

export async function listEpisodes() {
	const root = repositoryRoot();
	const files = new Bun.Glob("*.json").scanSync(folderOf(root));
	const episodes = await Promise.all(
		Array.from(files, async (file) => {
			const id = file.slice(0, -5);
			const work = await openEpisode(id, root);
			return (
				work && {
					id,
					title: work.title,
					thumbnail: await Bun.file(thumbnailPath(id, root)).exists(),
				}
			);
		}),
	);
	return episodes
		.filter((episode) => episode !== undefined)
		.sort(
			(a, b) => byTitle.compare(a.title, b.title) || a.id.localeCompare(b.id),
		);
}

/** Brings the voices and readings of older scores into the copy that opens in the editor. */
export function episodeDraft(id: string, work: Work): Work {
	const score = Object.hasOwn(scores, id) ? scores[id]?.heard : undefined;
	if (!score) return work;
	const voiceOf = (who: string) => {
		const part = score.voices[who];
		const name =
			part &&
			Object.keys(voices).find(
				(key) =>
					voices[key]?.voice === part.voice &&
					voices[key]?.model === part.model,
			);
		return name && part
			? {
					name,
					pace: part.pace,
					...(part.high !== undefined && { high: part.high }),
				}
			: undefined;
	};
	const told = work.sound?.told ?? voiceOf("");
	return {
		...work,
		...(told && { sound: { ...work.sound, told } }),
		cast: work.cast.map((it) => {
			const voice = it.voice ?? voiceOf(it.id);
			return voice ? { ...it, voice } : it;
		}),
		scenes: work.scenes.map((scene) => ({
			...scene,
			beats: scene.beats.map((beat) => ({
				...beat,
				events: beat.events.map((event) => {
					const read = "text" in event && score.readings[event.text];
					return read && !event.voice?.read
						? { ...event, voice: { ...event.voice, read } }
						: event;
				}),
			})),
		})),
	};
}

/** The mix and the script that accompanied it, as saved together by scripts/sound.ts. */
export async function preparedAudio(id: string, root = repositoryRoot()) {
	if (!episodeId.safeParse(id).success) return undefined;
	const file = Bun.file(
		join(root, "verification-reports/sound", id, "play.html"),
	);
	if (!(await file.exists())) return undefined;
	const page = await file.text();
	const written = (name: "work" | "track") =>
		new RegExp(
			`<script type="application/json" id="${name}">([^]*?)</script>`,
		).exec(page)?.[1];
	const script = written("work");
	const mix = written("track");
	if (!script || !mix) return undefined;
	try {
		const { data } = episodeAudio.safeParse({
			work: JSON.parse(script),
			track: JSON.parse(mix),
		});
		return data && { ...data, work: episodeDraft(id, data.work) };
	} catch {
		// The script or the mix is no longer readable.
		return undefined;
	}
}
