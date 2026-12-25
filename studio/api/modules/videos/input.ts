import {
	happens,
	linesOf,
	nameOf,
	type Track,
	type Work,
} from "../../../shared/play";
import { watchSource, watchStamp, type WatchSource } from "../works/watching";

/** Studio can export with the available sound even if some authored cues have no clip yet. */
function missing(work: Work, track?: Track) {
	const missingVoices = linesOf(work).filter(
		({ event, who, text }) =>
			!track?.voices.some(
				(line) =>
					line.event === event ||
					(line.event === undefined && line.who === who && line.text === text),
			),
	).length;
	const sounds = new Set<string>();
	for (const scene of work.scenes) {
		const here = track?.scenes[scene.id];
		for (const { sound } of scene.sound?.around ?? [])
			if (!here?.around.includes(sound)) sounds.add(sound);
		const music = scene.sound?.music?.sound;
		if (music && !here?.music.includes(music)) sounds.add(music);
		for (const { events } of scene.beats)
			for (const event of events)
				for (const [nth, { sound }] of (event.sounds ?? []).entries())
					if (
						!track?.deeds.some(
							(cue) =>
								cue.event === event.id &&
								cue.clip === sound &&
								(cue.nth === undefined || cue.nth === nth),
						)
					)
						sounds.add(sound);
	}
	return { missingVoices, missingSounds: [...sounds].map(nameOf) };
}

export async function videoInput(
	source: WatchSource,
	works: Parameters<typeof watchSource>[1],
	voices: Parameters<typeof watchSource>[2],
	toolsProblem?: string,
) {
	const opened = await watchSource(source, works, voices);
	const { key, version, work, faults } = opened;
	const problem = faults.length
		? "間違いが残っているので、書き出せません。"
		: !happens(work)
			? "書き出す場面がありません。"
			: toolsProblem;
	const track = problem ? undefined : await opened.voices.track(work);
	return {
		key,
		work,
		track,
		faults,
		info: {
			title: work.title || "（題がありません）",
			stamp: watchStamp(opened),
			version,
			problem,
			...(problem
				? { missingVoices: 0, missingSounds: [] }
				: missing(work, track)),
		},
	};
}
