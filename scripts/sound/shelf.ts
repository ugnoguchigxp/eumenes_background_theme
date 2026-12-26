/**
 * What there is to be heard, for whatever work: the sounds that are kept in git (./samples), and who speaks. All that
 * a page may know of it; the files themselves are read by ./kept.ts.
 */
import type { Clip } from "../../src/player";
import type { Registered } from "../../src/play";
import kept from "./samples/momotaro/track.json" with { type: "json" };
import theater from "./theater-voices.json" with { type: "json" };

/** Seconds of each, and whether it goes on all the time. */
export const clips: Readonly<Record<string, Omit<Clip, "data">>> =
	Object.fromEntries(
		Object.entries(kept.clips).map(([name, { seconds, ...rest }]) => [
			name,
			{ seconds, ...("loops" in rest && { loops: true as const }) },
		]),
	);
const { "old-house": earth, ...others } = kept.steps;
/** Feet on each stage or on what is laid there, and in water. */
export const feet: {
	steps: Readonly<Record<string, readonly string[]>>;
	wet: readonly string[];
} = {
	steps: {
		...others,
		"old-house": earth,
		farmland: earth,
		"forest-pond": earth,
		"log-yard": earth,
		"mud-village": earth,
		earth,
		grass: earth,
		sand: earth,
	},
	wet: kept.wet,
};

/** `label` is what people read. */
type Shown<T> = Readonly<Record<string, T & { means: string; label: string }>>;
export const sounds = {
	"river-1": {
		kind: "around",
		means: "a shallow stream over pebbles",
		label: "川の流れ",
	},
	"birds-1": {
		kind: "around",
		means: "birds of a spring morning, far away",
		label: "鳥の声",
	},
	"hearth-1": {
		kind: "around",
		means: "a small wood fire in a quiet house",
		label: "いろりの火",
	},
	"splash-1": {
		kind: "effect",
		means: "something large is lifted out of water",
		label: "水から持ち上げる",
	},
	"puts-1": {
		kind: "effect",
		means: "something heavy and soft is put down on wood",
		label: "台に置く",
	},
	"opens-1": {
		kind: "effect",
		means: "a huge ripe fruit splits open",
		label: "桃が割れる",
	},
	"baby-1": {
		kind: "effect",
		means: "a newborn cries and calms down",
		label: "赤ん坊の声",
	},
	"music-river-1": {
		kind: "music",
		means: "koto and shakuhachi, a bright morning",
		label: "川の朝（琴と尺八）",
	},
	"music-house-1": {
		kind: "music",
		means: "koto and shakuhachi, an evening at home",
		label: "家の夕べ（琴と尺八）",
	},
} as const satisfies Shown<NonNullable<Registered["sounds"]>[string]>;

/** With LARM's usual model, if none is named. */
type Speaker = { voice: string; model?: string; former?: true };
/** Voices of before: works that have them keep them, and to others they are not offered. */
const former: Shown<Speaker> = {
	maid: {
		former: true,
		voice: "maid",
		means: "a woman, clear and even",
		label: "女の人の声（maid）",
	},
	lady: {
		former: true,
		voice: "lady",
		means: "a woman, softer",
		label: "女の人の声（lady）",
	},
	dandy: {
		former: true,
		voice: "dandy",
		means: "a man",
		label: "男の人の声（dandy）",
	},
	fellow: {
		former: true,
		model: "audio8-tts-realistic-0.6b",
		voice: "audio8-ja-02",
		means: "a man, lively",
		label: "男の人の声（audio8）",
	},
	butler: {
		former: true,
		model: "audio8-tts-realistic-0.6b",
		voice: "audio8-ja-butler-v1",
		means: "a man, polite and elderly",
		label: "執事の声（audio8）",
	},
};
/** Who LARM has speak, as it tells itself (./catalog.ts writes that down). Who suits whom: docs/voices.md. */
export const voices: Shown<Speaker> = {
	...Object.fromEntries(
		theater.voices.map(({ id, display_name, age, description }) => [
			id,
			{
				model: theater.model,
				voice: id,
				means: `${age}。${description}`,
				label: display_name,
			},
		]),
	),
	...former,
};
