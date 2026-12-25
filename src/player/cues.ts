/**
 * What is heard of a work, and when. All of it is read off the timetables, so that a sound stays with what makes it
 * when somebody takes longer to say something: no second is written down anywhere.
 */
import type { Step, Timetable } from "../play";
import { reading, type Span, type Timing } from "../play/timetable";

/** `data` is an Opus file in base64. One that `loops` ends as it begins. */
export type Clip = {
	data: string;
	seconds: number;
	loops?: true;
	/** The music is silent as long as this is heard. */
	alone?: true;
};
export type Track = {
	clips: Readonly<Record<string, Clip>>;
	/** Who says what; nobody, if it is told. */
	voices: readonly { who?: string; text: string; clip: string }[];
	/** What goes on all the time in a scene, and the pieces of music of which one is played. */
	scenes: Readonly<
		Record<string, { around: readonly string[]; music: readonly string[] }>
	>;
	/**
	 * What is heard when something is done: when hands are on a thing or leave it, or it begins to open, and with all else
	 * when it begins; or so many seconds after that.
	 */
	deeds: readonly { event: string; clip: string; after?: number }[];
	/** Feet on each stage, and in water. */
	steps: Readonly<Record<string, readonly string[]>>;
	wet: readonly string[];
};
export type Cue = {
	clip: string;
	kind: "voice" | "effect" | "music";
	/** Seconds of the work. What is no loop may be over before `to`. */
	from: number;
	to: number;
	/** It comes and goes softly. */
	soft?: true;
	/** Which of the pieces of music it is. */
	piece?: number;
};
/** When somebody's feet come down on a way, and whether in water. */
export type Feet = (
	table: Timetable,
	who: string,
	way: readonly Step[],
) => { second: number; wet: boolean }[];

/** Seconds of silence after somebody has said something. */
const REST = 0.25;
/** Seconds at the beginning in which one hears only where one is, and the music. */
const PRELUDE = 3;
const saidBy = (track: Track, text: string, who?: string) =>
	track.voices.find((it) => it.text === text && it.who === who)?.clip;

/** What a work's timetables go by when it is heard. A text without a voice takes as long as one reads it. */
export const timingOf = (
	track: Track,
): Required<Pick<Timing, "saying" | "prelude">> => ({
	saying(text, who) {
		const clip = saidBy(track, text, who);
		return clip ? track.clips[clip]!.seconds + REST : reading(text);
	},
	prelude: PRELUDE,
});

export function cuesOf(
	tables: readonly Timetable[],
	track: Track,
	feet: Feet,
): Cue[] {
	const cues: Cue[] = [];
	/** What went on in the scene before goes on without a break. */
	function through(
		table: Timetable,
		cue: Pick<Cue, "clip" | "kind" | "piece">,
	) {
		const { from, to } = table;
		const before = cues.find(
			(it) => it.soft && it.clip === cue.clip && it.to === from,
		);
		if (before) before.to = to;
		else cues.push({ ...cue, from, to, soft: true });
	}
	const once = (clip: string, kind: Cue["kind"], from: number) =>
		cues.push({ clip, kind, from, to: from + track.clips[clip]!.seconds });

	for (const table of tables) {
		const { around, music } = track.scenes[table.scene] ?? {
			around: [],
			music: [],
		};
		for (const clip of around) through(table, { clip, kind: "effect" });
		for (const [piece, clip] of music.entries())
			through(table, { clip, kind: "music", piece });
		for (const { from, who, text } of table.words) {
			const clip = saidBy(track, text, who);
			if (clip) once(clip, "voice", from);
		}
		const moves = [...table.people.values()].flatMap(({ moves }) => moves);
		for (const { event, clip, after = 0 } of track.deeds) {
			const own = table.events.find(({ id }) => id === event);
			// (It ends with what hands do for it. Somebody else may have theirs on something meanwhile.)
			const its = (it: Span) =>
				!!own && it.from >= own.from && it.to === own.to;
			const has = moves.find((it) => "has" in it && its(it));
			// (What opens by itself has nobody's hands on it.)
			const when =
				(has && "has" in has ? has.has : undefined) ??
				[...table.opens.values()].find(its)?.from ??
				own?.from;
			if (when !== undefined) once(clip, "effect", when + after);
		}
		const dry = track.steps[table.stage] ?? [];
		for (const [who, { moves }] of table.people)
			for (const move of moves) {
				if (move.act !== "walk") continue;
				for (const [i, { second, wet }] of feet(
					table,
					who,
					move.steps,
				).entries()) {
					const clips = wet ? track.wet : dry;
					if (clips.length) once(clips[i % clips.length]!, "effect", second);
				}
			}
	}
	return cues.toSorted((a, b) => a.from - b.from);
}
