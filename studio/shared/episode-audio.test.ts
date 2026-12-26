import { expect, it } from "bun:test";
import { withEpisodeAudio } from "./episode-audio";
import { linesOf, sample, samples, type Track } from "./play";
import type { EpisodeAudio } from "./schemas/sounds";

it("uses prepared recordings for the corresponding line and keeps other lines playable after an edit", () => {
	const original = structuredClone(sample);
	const scene = original.scenes[0]!;
	const words = scene.beats
		.flatMap(({ events }) => events)
		.filter((it) => it.do === "narrate" || it.do === "say");
	const [first, second] = words;
	const mix: EpisodeAudio = {
		work: original,
		track: {
			clips: {
				first: { data: "first", seconds: 2 },
				second: { data: "second", seconds: 3 },
				room: { data: "room", seconds: 2 },
				steps: { data: "steps", seconds: 0.2 },
			},
			voices: [
				{ event: first!.id, text: first!.text, clip: "first" },
				{ event: second!.id, text: second!.text, clip: "second" },
			],
			scenes: {
				[scene.id]: { around: ["room"], music: [], loud: { room: -2 } },
			},
			deeds: [
				{ event: first!.id, clip: "room" },
				{ event: second!.id, clip: "room" },
			],
			steps: { [scene.stage]: ["steps"] },
			wet: ["steps"],
		},
	};
	const unchanged = withEpisodeAudio(original, undefined, mix)!;
	expect(unchanged.voices.map(({ clip }) => clip)).toEqual([
		"episode/first",
		"episode/second",
	]);
	expect(unchanged.scenes[scene.id]?.loud).toEqual({ "episode/room": -2 });
	const work = structuredClone(original);
	Object.assign(
		work.scenes[0]!.beats.flatMap(({ events }) => events).find(
			({ id }) => id === first!.id,
		)!,
		{ text: "直した声" },
	);
	const fallback: Track = {
		clips: { new: { data: "", seconds: 1 } },
		voices: [{ event: first!.id, text: "直した声", clip: "new" }],
		scenes: {},
		deeds: [],
		steps: {},
		wet: [],
	};
	const changed = withEpisodeAudio(work, fallback, mix)!;
	expect(changed.voices.map(({ clip }) => clip)).toEqual([
		"new",
		"episode/second",
	]);
	expect(changed.deeds.map(({ event }) => event)).toEqual([second!.id]);
	expect(changed.clips["episode/first"]).toBeUndefined();
});

it("takes what the recordings lack from what is heard otherwise", () => {
	const work = structuredClone(sample);
	work.sound = { told: samples[1]!.sound!.told! };
	expect(linesOf(work)).not.toEqual([]);
	const scene = work.scenes[0]!;
	const [first, second] = scene.beats
		.flatMap(({ events }) => events)
		.filter((it) => it.do === "narrate" || it.do === "say");
	const who = first!.do === "say" ? first!.who : undefined;
	const fallback: Track = {
		clips: {
			new: { data: "new", seconds: 1 },
			splash: { data: "splash", seconds: 1 },
			puddle: { data: "puddle", seconds: 1 },
		},
		voices: [{ event: second!.id, text: second!.text, clip: "new" }],
		scenes: {},
		deeds: [{ event: second!.id, clip: "splash" }],
		steps: {},
		wet: ["puddle"],
	};
	expect(withEpisodeAudio(work, fallback, null)).toBe(fallback);
	const heard = withEpisodeAudio(work, fallback, {
		work: structuredClone(work),
		track: {
			clips: { first: { data: "first", seconds: 2 } },
			// (An older page does not say of which event it is.)
			voices: [{ ...(who && { who }), text: first!.text, clip: "first" }],
			scenes: {},
			deeds: [],
			steps: {},
			wet: [],
		},
	})!;
	expect(heard.voices.map(({ event, clip }) => [event, clip])).toEqual([
		[first!.id, "episode/first"],
		[second!.id, "new"],
	]);
	expect(heard.deeds).toEqual(fallback.deeds);
	expect(heard.wet).toEqual(["puddle"]);
	expect(Object.keys(heard.clips).toSorted()).toEqual([
		"episode/first",
		"new",
		"puddle",
		"splash",
	]);
});
