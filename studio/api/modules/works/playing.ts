/** How long works take, and pages made of them. */
import fs from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { withEpisodeAudio } from "../../../shared/episode-audio";
import { bodiesOf, pageOf, readModel, timingOf } from "../../../shared/making";
import {
	emptyWork,
	registered,
	timetables,
	type Judgement,
	type Work,
} from "../../../shared/play";
import { repositoryRoot } from "../../../shared/root";
import type { Voices } from "../sounds/voices";
import { preparedAudio } from "./episodes";

type BodyOf = ReturnType<typeof bodiesOf>;
type Body = ReturnType<BodyOf>;
type Person = Parameters<BodyOf>[0];

/** What is known of people takes half a second to read: it is read once, when somebody is first asked for. */
let reading: Promise<BodyOf> | undefined;
function bodyOf() {
	reading ??= fs
		.readFile(join(repositoryRoot(), "scripts/people/people.bin"))
		.then((bytes) => bodiesOf(readModel(bytes)))
		.catch((error) => {
			reading = undefined;
			throw error;
		});
	return reading;
}

/** Whoever has been asked for of late. (To find out how one moves takes more than half a second.) */
const known = new Map<string, Body>();
const KEPT = 500;

/** How each of the cast moves, by their id: what `timetables` asks for. */
export async function bodiesFor({ cast }: Work): Promise<Record<string, Body>> {
	const bodies: Record<string, Body> = {};
	for (const { id, person } of cast) {
		const key = JSON.stringify(person);
		const body = known.get(key) ?? (await bodyOf())(person as Person);
		known.delete(key);
		known.set(key, body);
		if (known.size > KEPT) known.delete(known.keys().next().value!);
		bodies[id] = body;
	}
	return bodies;
}

type Heard = Pick<Voices, "track">;

export function heardBy(voices: Heard, episode?: string): Heard {
	if (!episode) return voices;
	const audio = preparedAudio(episode);
	return {
		async track(work) {
			const [ordinary, ready] = await Promise.all([voices.track(work), audio]);
			return withEpisodeAudio(work, ordinary, ready);
		},
	};
}
/** Seconds that a work plays for, as far as it can be played, with the voices that it has. */
export async function secondsOf(judged: Judgement, voices: Heard) {
	const bodies = await bodiesFor(judged.work);
	const track = await voices.track(judged.work);
	const timing = { bodies, ...(track && timingOf(track)) };
	return timetables(judged, registered, timing).at(-1)?.to ?? 0;
}

/** A page that plays a work without the studio. The first of them takes seconds to make. */
export const pageFor = async (work: Work, voices: Heard, header?: string) =>
	pageOf(work, repositoryRoot(), await voices.track(work), header);

/** How much of that page is the work's own, and how much is in the page of any. */
export async function sizesOf(work: Work, voices: Heard) {
	const [whole, rest] = (
		await Promise.all([work, emptyWork()].map((it) => pageFor(it, voices)))
	).map((page) => Buffer.byteLength(page)) as [number, number];
	return { work: whole - rest, rest };
}

/** Puts a work into a page of its own, in a folder beside the database, and says where that is. */
export async function exportWork(
	id: string,
	work: Work,
	databaseUrl: string,
	voices: Heard,
) {
	const folder = join(dirname(resolve(databaseUrl)), "exports");
	const path = join(folder, `${id}.html`);
	const page = await pageFor(work, voices);
	await fs.mkdir(folder, { recursive: true });
	await Bun.write(path, page);
	return path;
}
