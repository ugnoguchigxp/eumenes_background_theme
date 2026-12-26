import { episodeList } from "@shared/schemas/episodes";
import { workList } from "@shared/schemas/work-list";
import { checkStatus, client, read } from "../../api";

export const listWorks = async () =>
	(await read(await client.works.$get(), workList)).works;
export const listEpisodes = async () =>
	(await read(await client.episodes.$get(), episodeList)).episodes;

/** The complete work and its schema are first needed when making one. */
export async function createWork(
	source?: { sample: number } | { work: unknown },
) {
	const { openWork } = await import("@shared/schemas/works");
	const json =
		source && "sample" in source
			? { work: (await import("@shared/play")).samples[source.sample]! }
			: (source ?? {});
	return read(await client.works.$post({ json }), openWork);
}

export const removeWork = async (id: string) =>
	checkStatus(await client.works[":id"].$delete({ param: { id } }));
