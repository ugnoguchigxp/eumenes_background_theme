import {
	videoInfo,
	videoJob,
	type VideoKind,
	type VideoOrientation,
} from "@shared/schemas/videos";
import { client, read } from "../../api";

const source = client.videos[":kind"][":id"];
const job = client.videos.jobs[":job"];

export const videoInfoOf = async (kind: VideoKind, id: string) =>
	read(await source.$get({ param: { kind, id } }), videoInfo);

export const makeVideo = async (
	kind: VideoKind,
	id: string,
	stamp: string,
	orientation: VideoOrientation,
) =>
	read(
		await source.$post({ param: { kind, id }, json: { stamp, orientation } }),
		videoJob,
	);

export const videoStatus = async (id: string) =>
	read(await job.$get({ param: { job: id } }), videoJob);

export const stopVideo = async (id: string) =>
	read(await job.$delete({ param: { job: id } }), videoJob);

export const downloadVideo = (id: string) =>
	`/api/videos/jobs/${encodeURIComponent(id)}/file`;
