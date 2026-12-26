/** What a work is heard with: the sounds, the music and the songs that are asked of LARM, the voices, and where each is heard. */
import type { Track } from "../../src/player";
import { readOut } from "../../src/player/reading";
import type { Event, Work } from "../../src/play";
import { spoken } from "./hearing";
import type { Wanted } from "./larm";

export type Sound = Omit<Wanted, "seed"> & {
	/** What people read of it. */
	means: string;
	/** How many are made to choose from. */
	takes: number;
	/** How loud it is in the work: over all of it in LUFS, or what is over at once where it is loudest, in dBFS. */
	loud: number;
	/**
	 * `steady`: it goes on all the time, its end running over into its beginning. `once`: it begins with the first that
	 * is heard of it, and is over after so many seconds. Without either it is as it was made.
	 */
	goes?: "steady" | { once: number };
	/** Only what lies above so many hertz is heard: below it there is but a rumble. */
	above?: number;
	/** The music is silent as long as this is heard. */
	alone?: true;
};
/**
 * `pace`: how fast it is to be, of how fast it was said. `high`: how many times as high, which makes another person of
 * the same voice: 0.85 is somebody large, 1.1 somebody slight. Without a model, LARM's usual one speaks.
 */
export type Voice = {
	model?: string;
	voice: string;
	pace: number;
	high?: number;
};

/** Where a track names an event, words that fit it alone do as well (`eventOf`). */
export type Heard = Omit<Track, "clips" | "voices"> & {
	/** By who speaks; "" tells the story. */
	voices: Readonly<Record<string, Voice>>;
	/** What LARM is given in place of a text that it reads wrongly. */
	readings: Readonly<Record<string, string>>;
	/** Texts that nobody says, for they are sung: in which take of a song, and between which of its seconds. */
	sung?: Readonly<Record<string, { clip: string; from: number; to: number }>>;
};
export type Score = {
	/** What people read. */
	title: string;
	/** The work's file, and where what is made goes; both from the root of this repository. */
	work: string;
	out: string;
	sounds: Readonly<Record<string, Sound>>;
	heard: Heard;
};
/**
 * Where the recordings of a work lie as LARM made them, from the root of this repository: in a folder beside its script,
 * for they are part of it, and git keeps both. Those of a script from elsewhere lie with what is made of them.
 */
export const recordingsOf = ({ work, out }: Pick<Score, "work" | "out">) =>
	work.startsWith("scripts/play/") ? work.replace(/\.json$/, "") : out;

export const place =
	"field recording, natural stereo ambience, no music, no voices";
export const close =
	"isolated sound effect, close perspective, no music, no speech";
/** One foot coming down. Several takes go by turns, so that no two steps sound the same. */
export const step = (means: string, on: string, loud: number): Sound => ({
	means,
	task: "sound-effect",
	prompt: `One single soft footstep ${on}, then silence, dry, ${close}`,
	seconds: 2,
	takes: 3,
	loud,
	goes: { once: 0.34 },
	above: 90,
});
/** The names of all takes of a sound. */
export const takesOf = (name: string, { takes }: Sound) =>
	Array.from({ length: takes }, (_, i) => `${name}-${i + 1}`);

const wordsOf = (event: Event) =>
	Object.entries(event).flatMap(([name, it]) =>
		name !== "text" && typeof it === "string" ? [it] : [],
	);
/**
 * The id of the one event that all these words fit: its scene, what is done, who does it, and to what ("princes open
 * gold"), or, after 「, how what is said begins ("「使った。"). An id stands for itself. So a sound stays where it belongs when
 * a script is written anew and its events are counted otherwise.
 */
export function eventOf(work: Work, said: string): string {
	const all = work.scenes.flatMap(({ id: scene, beats }) =>
		beats.flatMap(({ events }) => events.map((event) => ({ scene, event }))),
	);
	const fits = all.filter(({ scene, event }) => {
		if (said.startsWith("「"))
			return "text" in event && event.text.startsWith(said.slice(1));
		const own = [scene, ...wordsOf(event)];
		return said.split(" ").every((word) => own.includes(word));
	});
	if (fits.length !== 1) throw new Error(`${fits.length} events are "${said}"`);
	return fits[0]!.event.id;
}
/** What the file is called that a text is kept in: the same words said by the same voice are one file, in whatever work. */
const fileOf = (read: string, { model, voice }: Voice) =>
	`voice-${Bun.hash.xxHash32([voice, read, ...(model ? [model] : [])].join(" ")).toString(36)}`;
/** The same as it is heard: two may say the same with one voice, each in their own way. */
export const clipOf = (read: string, voice: Voice) =>
	[
		fileOf(read, voice),
		voice.pace,
		...(voice.high && voice.high !== 1 ? [voice.high] : []),
	].join("-");
/** All that is said in a work, each text once for whoever says it, with the voice and what that is given to read. (Of "……" nothing is heard.) */
export function saidIn(work: Work, { voices, readings, sung = {} }: Heard) {
	const all = new Map<
		string,
		{ who?: string; text: string; read: string; voice: Voice }
	>();
	for (const { beats } of work.scenes)
		for (const event of beats.flatMap(({ events }) => events)) {
			if (event.do !== "say" && event.do !== "narrate") continue;
			const { text } = event;
			if (Object.hasOwn(sung, text)) continue;
			const who = event.do === "say" ? event.who : undefined;
			const read = readOut(readings[text] ?? text);
			if (!spoken(read)) continue;
			const voice = voices[who ?? ""];
			if (!voice) throw new Error(`${who} has no voice`);
			all.set(`${who} ${text}`, {
				...(who && { who }),
				text,
				read,
				voice,
			});
		}
	return [...all.values()].map((it) => ({
		...it,
		name: fileOf(it.read, it.voice),
		clip: clipOf(it.read, it.voice),
	}));
}
