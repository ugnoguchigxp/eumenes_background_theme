/** The ways of the API to works, with their answers read. */
import { episodeAudio } from "@shared/schemas/sounds";
import {
	askedWork,
	editedWork,
	openWork,
	pageSize,
	versionList,
	workRevision,
} from "@shared/schemas/works";
import { client, read } from "../../api";
import type { Server } from "../editor/session";

const one = client.works[":id"];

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
