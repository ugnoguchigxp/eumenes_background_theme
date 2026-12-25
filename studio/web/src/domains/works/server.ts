/** The ways of the API to works, with their answers read. */
import { episodeList } from "@shared/schemas/episodes";
import { episodeAudio } from "@shared/schemas/sounds";
import {
	askedWork,
	editedWork,
	openWork,
	pageSize,
	versionList,
	workList,
	workRevision,
} from "@shared/schemas/works";
import { client, read } from "../../api";
import type { Server } from "../editor/session";

const one = client.works[":id"];

export const listWorks = async () =>
	(await read(await client.works.$get(), workList)).works;
export const listEpisodes = async () =>
	(await read(await client.episodes.$get(), episodeList)).episodes;
export const openEpisode = async (id: string, signal: AbortSignal) =>
	read(
		await client.episodes[":id"].work.$post(
			{ param: { id } },
			{ init: { signal } },
		),
		openWork,
	);
export const loadEpisodeAudio = async (id: string, signal: AbortSignal) =>
	read(
		await one.audio.$get({ param: { id } }, { init: { signal } }),
		episodeAudio.nullable(),
	);
export const saveWork = async (id: string) =>
	read(await one.save.$post({ param: { id } }), openWork);
/** Makes a work: an empty one if none is given. */
export const createWork = async (work?: unknown) =>
	read(
		await client.works.$post({ json: work === undefined ? {} : { work } }),
		openWork,
	);
export const removeWork = async (id: string) => {
	const answer = await one.$delete({ param: { id } });
	// (It has nothing to say but that it is done.)
	if (!answer.ok) await read(answer, openWork);
};
export const sizeOf = async (id: string) =>
	read(await one.page.size.$get({ param: { id } }), pageSize);
export const versionsOf = async (id: string) =>
	read(await one.versions.$get({ param: { id } }), versionList);

export function serverOf(id: string): Server {
	const param = { id };
	return {
		open: async () => read(await one.$get({ param }), openWork),
		revision: async () =>
			(await read(await one.revision.$get({ param }), workRevision)).revision,
		edit: async (json) =>
			read(await one.edits.$post({ param, json }), editedWork),
		goTo: async (json) => read(await one.head.$post({ param, json }), openWork),
		ask: async (json, signal) =>
			read(
				await one.ask.$post({ param, json }, { init: { signal } }),
				askedWork,
			),
	};
}
