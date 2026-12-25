/**
 * What a work is heard with that says how (../../src/play/heard.ts): the sounds and voices that are kept in git
 * (./samples), and whatever voices somebody else has. `root` is the folder of this repository.
 */
import { join } from "node:path";
import type { Clip, Track } from "../../src/player";
import { linesOf, trackOf, type Asked } from "../../src/player/track";
import { own } from "../../src/play/registered";
import type { Work } from "../../src/play";
import { clipOf } from "./score";
import { clips, feet, sounds, voices } from "./shelf";

export const sampleFile = (root: string, clip: string) =>
	join(root, "scripts/sound/samples/momotaro", `${clip}.mp3`);

/** (They are read once: whatever is heard of a work, most of it is this.) */
const read = new Map<string, Promise<Clip>>();
/** A sound or a voice that is kept, by its name. */
export async function sample(
	root: string,
	name: string,
): Promise<Clip | undefined> {
	const known = own(clips, name);
	if (!known) return undefined;
	const file = sampleFile(root, name);
	let clip = read.get(file);
	if (!clip) {
		clip = Bun.file(file)
			.bytes()
			.then((bytes) => ({ data: bytes.toBase64(), ...known }));
		read.set(file, clip);
		clip.catch(() => read.delete(file));
	}
	return clip;
}

/** What the file is called that a line is kept in, whoever keeps it; nothing if nobody has such a voice. */
export function voiceFile({ name, pace, high, read }: Asked) {
	const voice = own(voices, name);
	return voice && clipOf(read, { ...voice, pace, high });
}

/** `more` has voices that are not kept here, by the names of their files. */
export async function trackFor(
	work: Work,
	root: string,
	more: (name: string) => Promise<Clip | undefined> = async () => undefined,
): Promise<Track | undefined> {
	const said = new Map<string, Clip>();
	for (const { asked } of linesOf(work)) {
		const name = voiceFile(asked);
		if (name === undefined || said.has(name)) continue;
		const clip = (await sample(root, name)) ?? (await more(name));
		if (clip) said.set(name, clip);
	}
	const { steps, wet } = feet;
	const names = [
		...Object.keys(sounds),
		...Object.values(steps).flat(),
		...wet,
	];
	const shelf = await Promise.all(
		names.map(async (name) => [name, (await sample(root, name))!] as const),
	);
	return trackOf(
		work,
		{ sounds },
		{ ...feet, clips: Object.fromEntries(shelf) },
		(asked) => {
			const name = voiceFile(asked);
			const clip = name !== undefined && said.get(name);
			return clip ? { name, clip } : undefined;
		},
	);
}
