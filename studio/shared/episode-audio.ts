import { linesOf, type Event, type Track, type Work } from "./play";
import type { EpisodeAudio } from "./schemas/sounds";

const byId = <T extends { id: string }>(all: readonly T[]) =>
	new Map(all.map((item) => [item.id, item]));
const eventsOf = ({ scenes }: Work) =>
	scenes.flatMap(({ beats }) => beats.flatMap(({ events }) => events));
const spoken = (it: Event) => it.do === "say" || it.do === "narrate";
const same = (a: unknown, b: unknown) =>
	JSON.stringify(a) === JSON.stringify(b);
const prepared = (clip: string) => `episode/${clip}`;

function voicesOf(
	work: Work,
	{ work: original, track }: EpisodeAudio,
	fallback?: Track,
) {
	const originalEvents = eventsOf(original).filter(spoken);
	const originalReading = new Map(
		linesOf(original).map(({ event, asked }) => [event, asked]),
	);
	const reading = new Map(
		linesOf(work).map(({ event, asked }) => [event, asked]),
	);
	return eventsOf(work)
		.filter(spoken)
		.flatMap((event) => {
			const who = event.do === "say" ? event.who : undefined;
			const matches = originalEvents.filter(
				(it) =>
					it.text === event.text &&
					(it.do === "say" ? it.who : undefined) === who,
			);
			const old = matches.find(({ id }) => id === event.id) ?? matches[0];
			const clip =
				old && same(reading.get(event.id), originalReading.get(old.id))
					? track.voices.find((it) =>
							it.event
								? it.event === old.id
								: it.who === who && it.text === event.text,
						)
					: undefined;
			if (clip && track.clips[clip.clip])
				return [
					{
						...clip,
						event: event.id,
						clip: prepared(clip.clip),
						loud: event.voice?.loud ?? clip.loud,
					},
				];
			return fallback?.voices.filter((it) => it.event === event.id) ?? [];
		});
}

/** Keeps prepared sound attached to the words and scenes it belongs to while a work is edited. */
export function withEpisodeAudio(
	work: Work,
	fallback: Track | undefined,
	audio: EpisodeAudio | null | undefined,
): Track | undefined {
	if (!audio || !work.scenes.length) return fallback;
	const { work: original, track } = audio;
	const originalScenes = byId(original.scenes);
	const originalEvents = byId(eventsOf(original));
	const events = byId(eventsOf(work));
	const voices = voicesOf(work, audio, fallback);
	const scenes = { ...fallback?.scenes };
	for (const { id, stage, sound } of work.scenes) {
		const before = originalScenes.get(id);
		const mix = track.scenes[id];
		if (mix && before?.stage === stage && same(before.sound, sound))
			scenes[id] = {
				around: mix.around.map(prepared),
				music: mix.music.map(prepared),
				...(mix.loud && {
					loud: Object.fromEntries(
						Object.entries(mix.loud).map(([id, loud]) => [prepared(id), loud]),
					),
				}),
			};
	}
	const deeds = track.deeds
		.filter(
			({ event }) =>
				events.has(event) && same(events.get(event), originalEvents.get(event)),
		)
		.map((it) => ({ ...it, clip: prepared(it.clip) }));
	const scored = new Set(deeds.map(({ event }) => event));
	deeds.push(
		...(fallback?.deeds.filter(({ event }) => !scored.has(event)) ?? []),
	);
	const stages = new Set(work.scenes.map(({ stage }) => stage));
	const steps = {
		...fallback?.steps,
		...Object.fromEntries(
			Object.entries(track.steps)
				.filter(([stage]) => stages.has(stage))
				.map(([stage, steps]) => [stage, steps.map(prepared)]),
		),
	};
	const wet = track.wet.length
		? track.wet.map(prepared)
		: (fallback?.wet ?? []);
	const all = new Set([
		...[...voices, ...deeds].map(({ clip }) => clip),
		...Object.values(scenes).flatMap(({ around, music }) => [
			...around,
			...music,
		]),
		...Object.values(steps).flat(),
		...wet,
	]);
	const available = {
		...fallback?.clips,
		...Object.fromEntries(
			Object.entries(track.clips).map(([id, clip]) => [prepared(id), clip]),
		),
	};
	const clips = Object.fromEntries(
		Array.from(all, (name) => [name, available[name]!]),
	);
	const prelude = work.sound?.prelude ?? track.prelude ?? fallback?.prelude;
	return {
		clips,
		voices,
		scenes,
		deeds,
		steps,
		wet,
		...(prelude !== undefined && { prelude }),
	};
}
