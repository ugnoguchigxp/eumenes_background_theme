/** What a work is heard with, out of what it says of that itself (../play/heard.ts) and what there is to be heard. */
import { madeOf } from "../play/own-stages";
import { own, type Registered } from "../play/registered";
import type { Work } from "../play";
import type { Clip, Track } from "./cues";
import { readOut } from "./reading";

export type { Track };

/** What there is to be heard, whatever the work: sounds by their registered names, and feet on each stage. */
export type Shelf = Pick<Track, "clips" | "steps" | "wet">;
/** A line as a voice is asked for it. */
export type Asked = { name: string; pace: number; high: number; read: string };
/** A line that has a voice, by the event that says it. */
export type Line = {
	event: string;
	who?: string;
	text: string;
	asked: Asked;
};

type Voice = NonNullable<Work["cast"][number]["voice"]>;
/** All lines of a work whose speakers have a voice. */
export function linesOf({ cast, scenes, sound }: Work): Line[] {
	const voices = new Map<string | undefined, Voice | undefined>([
		...cast.map(({ id, voice }) => [id, voice] as const),
		[undefined, sound?.told],
	]);
	return scenes.flatMap(({ beats }) =>
		beats.flatMap(({ events }) =>
			events.flatMap((event): Line[] => {
				if (event.do !== "say" && event.do !== "narrate") return [];
				const who = event.do === "say" ? event.who : undefined;
				const voice = voices.get(who);
				const { id, text } = event;
				const read = readOut(event.voice?.read ?? text);
				if (!voice || !read.trim()) return [];
				const { name, pace = 1, high = 1 } = voice;
				const asked = { name, pace, high, read };
				return [{ event: id, ...(who !== undefined && { who }), text, asked }];
			}),
		),
	);
}

/** What feet are heard as on each stage of a work, out of how they sound on stages and on what is laid there: that sounds the same wherever it is laid. */
export const stepsIn = (
	work: Pick<Work, "scenes" | "stages">,
	steps: Track["steps"],
): Track["steps"] =>
	Object.fromEntries(
		work.scenes.flatMap(({ stage }) => {
			const { like, values } = madeOf(work, stage);
			// (Out of doors, and in a room.)
			const laid = own(steps, `${values?.floor ?? values?.floorStuff ?? like}`);
			return laid ? [[stage, laid]] : [];
		}),
	);

/**
 * Nothing, if nothing is said in the work of how it is heard: then it is silent. `voiced` has the clip of a line, if
 * somebody has said it yet. What is not on the shelf is not heard, and hinders nothing.
 */
export function trackOf(
	work: Work,
	{ sounds = {} }: Pick<Registered, "sounds">,
	shelf: Shelf,
	voiced: (asked: Asked) => { name: string; clip: Clip } | undefined,
): Track | undefined {
	const clips: Record<string, Clip> = {};
	type Kind = NonNullable<Registered["sounds"]>[string]["kind"];
	/** Whether it is there to be heard so; if it is, it goes along. */
	const has = (name: string, kind: Kind) => {
		const clip = own(shelf.clips, name);
		if (!clip || own(sounds, name)?.kind !== kind) return false;
		clips[name] = clip;
		return true;
	};
	const said = new Map(linesOf(work).map((it) => [it.event, it]));
	const voices: Track["voices"][number][] = [];
	const deeds: Track["deeds"][number][] = [];
	const scenes: Record<string, Track["scenes"][string]> = {};
	let says = work.sound !== undefined;
	for (const { id, sound, beats } of work.scenes) {
		says ||= sound !== undefined;
		const { around = [], music } = sound ?? {};
		const near = around.filter((it) => has(it.sound, "around"));
		const played = music && has(music.sound, "music") ? [music] : [];
		const louds = [...near, ...played].flatMap(({ sound, loud }) =>
			loud ? [[sound, loud] as const] : [],
		);
		if (near.length || played.length)
			scenes[id] = {
				around: near.map(({ sound }) => sound),
				music: played.map(({ sound }) => sound),
				...(louds.length && { loud: Object.fromEntries(louds) }),
			};
		for (const event of beats.flatMap(({ events }) => events)) {
			says ||= event.sounds !== undefined;
			for (const [nth, { sound, after, loud }] of (
				event.sounds ?? []
			).entries())
				if (has(sound, "effect"))
					deeds.push({
						event: event.id,
						clip: sound,
						nth,
						...(after && { after }),
						...(loud && { loud }),
					});
			const line = said.get(event.id);
			const voice = line && voiced(line.asked);
			if (!voice || !("text" in event)) continue;
			clips[voice.name] = voice.clip;
			const { who, text } = line;
			const loud = event.voice?.loud;
			voices.push({
				event: event.id,
				...(who !== undefined && { who }),
				text,
				clip: voice.name,
				...(loud && { loud }),
			});
		}
	}
	if (!says && !said.size) return undefined;
	const steps = stepsIn(work, shelf.steps);
	const wet = Object.keys(steps).length ? shelf.wet : [];
	for (const name of [...Object.values(steps).flat(), ...wet])
		clips[name] = shelf.clips[name]!;
	return {
		clips,
		voices,
		scenes,
		deeds,
		steps,
		wet,
		prelude: work.sound?.prelude ?? 0,
	};
}
