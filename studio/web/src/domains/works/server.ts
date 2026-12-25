/** The ways of the API to works, with their answers read. */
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
