/**
 * What is heard of a work, and when. All of it is read off the timetables, so that a sound stays with what makes it
 * when somebody takes longer to say something: no second is written down anywhere.
 */
import { knocksIn, type Step, type Timetable, treadsOf } from "../play";
import { reading, type Span, type Timing } from "../play/timetable";
import type { Tread } from "./drawn";

/** `data` is an MP3 file in base64. One that `loops` ends as it begins. */
export type Clip = {
	data: string;
	seconds: number;
	loops?: true;
	/** The music is silent as long as this is heard. */
	alone?: true;
};
export type Track = {
	clips: Readonly<Record<string, Clip>>;
	/**
	 * Who says what; nobody, if it is told. With an `event`, it is meant for that alone. Here and below, `loud` is by how
	 * many decibels something is louder than its clip is by itself.
	 */
	voices: readonly {
		event?: string;
		who?: string;
		text: string;
		clip: string;
		loud?: number;
	}[];
	/** What goes on all the time in a scene, and the pieces of music of which one is played. */
	scenes: Readonly<
		Record<
			string,
			{
				around: readonly string[];
				music: readonly string[];
				/** By the names of the clips. */
				loud?: Readonly<Record<string, number>>;
			}
		>
	>;
	/**
	 * What is heard when something is done: when hands are on a thing or leave it, it begins to open, or a spell leaves the hand, and with all else
	 * when it begins; or so many seconds after that. `nth`: which of the event's own sounds it is.
	 */
	deeds: readonly {
		event: string;
		clip: string;
		after?: number;
		loud?: number;
		nth?: number;
	}[];
	/** Feet on each stage, and in water. */
	steps: Readonly<Record<string, readonly string[]>>;
	wet: readonly string[];
	/** The feet of whatever is alive and no person, as a horse, wherever it is. */
	hoofs?: readonly string[];
	/** Knuckles on a table. */
	knocks?: readonly string[];
	/** Seconds at the beginning in which nobody is heard yet; three if it is not said. */
	prelude?: number;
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
	/** Decibels by which it is louder than its clip is by itself. */
	loud?: number;
	/** The event that it belongs to, and which of that event's sounds it is. */
	event?: string;
	nth?: number;
};
/** A foot that comes down, and whether in water; `stood`: it was there before anybody went, and nothing is heard of it. */
type Fall = Tread & { wet: boolean; stood?: true };
/** When somebody's feet come down on a way, and where. */
export type Feet = (
	table: Timetable,
	who: string,
	way: readonly Step[],
) => Fall[];

/** Seconds of silence after somebody has said something. */
const REST = 0.25;
/** Seconds at the beginning in which one hears only where one is, and the music. */
const PRELUDE = 3;
const saidBy = (
	track: Pick<Track, "voices">,
	text: string,
	who?: string,
	event?: string,
) =>
	track.voices.find((it) => it.event !== undefined && it.event === event) ??
	track.voices.find(
		(it) => it.event === undefined && it.text === text && it.who === who,
	);

/** What a work's timetables go by when it is heard. A text without a voice takes as long as one reads it. */
export const timingOf = (
	track: Pick<Track, "clips" | "voices" | "prelude">,
): Required<Pick<Timing, "saying" | "prelude">> => ({
	saying(text, who, event) {
		const voice = saidBy(track, text, who, event);
		return voice ? track.clips[voice.clip]!.seconds + REST : reading(text);
	},
	prelude: track.prelude ?? PRELUDE,
});

export function cuesOf(
	tables: readonly Timetable[],
	track: Track,
	/** (Where they come down is nothing to be heard.) */
	feet: (
		...asked: Parameters<Feet>
	) => Pick<Fall, "second" | "wet" | "stood">[],
): Cue[] {
	const cues: Cue[] = [];
	/** What went on in the scene before goes on without a break. */
	function through(
		table: Timetable,
		cue: Pick<Cue, "clip" | "kind" | "piece" | "loud">,
	) {
		const { from, to } = table;
		const before = cues.find(
			(it) =>
				it.soft &&
				it.clip === cue.clip &&
				it.to === from &&
				it.loud === cue.loud,
		);
		if (before) before.to = to;
		else cues.push({ ...cue, from, to, soft: true });
	}
	const once = (
		clip: string,
		kind: Cue["kind"],
		from: number,
		own?: Pick<Cue, "loud" | "event" | "nth">,
	) =>
		cues.push({
			clip,
			kind,
			from,
			to: from + track.clips[clip]!.seconds,
			...own,
		});

	for (const table of tables) {
		const { around, music, loud } = track.scenes[table.scene] ?? {
			around: [],
			music: [],
		};
		const louder = (clip: string) => {
			const by = loud?.[clip];
			return by ? { loud: by } : {};
		};
		for (const clip of around)
			through(table, { clip, kind: "effect", ...louder(clip) });
		for (const [piece, clip] of music.entries())
			through(table, { clip, kind: "music", piece, ...louder(clip) });
		for (const { from, who, text, event } of table.words) {
			const voice = saidBy(track, text, who, event);
			if (!voice) continue;
			const { clip, loud } = voice;
			once(clip, "voice", from, { event, ...(loud && { loud }) });
		}
		const moves = [...table.people.values()].flatMap(({ moves }) => moves);
		for (const { event, clip, after = 0, loud, nth } of track.deeds) {
			const own = table.events.find(({ id }) => id === event);
			// (It ends with what hands do for it. Somebody else may have theirs on something meanwhile.)
			const its = (it: Span) =>
				!!own && it.from >= own.from && it.to === own.to;
			const has = moves.find((it) => "has" in it && its(it));
			const spell = table.casts.find((it) => it.event === event);
			// (What opens by itself has nobody's hands on it.)
			const when =
				spell?.leaves ??
				(has && "has" in has ? has.has : undefined) ??
				[...table.opens.values()].find(its)?.from ??
				own?.from;
			if (when !== undefined)
				once(clip, "effect", when + after, {
					event,
					...(loud && { loud }),
					...(nth !== undefined && { nth }),
				});
		}
		const dry = track.steps[table.stage] ?? [];
		for (const [who, { moves }] of table.people)
			for (const move of moves) {
				if (move.act !== "walk" || move.rides !== undefined) continue;
				const falls = feet(table, who, move.steps).filter(
					({ stood }) => !stood,
				);
				for (const [i, { second, wet }] of falls.entries()) {
					const clips = wet ? track.wet : dry;
					if (clips.length) once(clips[i % clips.length]!, "effect", second);
				}
			}
		const { hoofs = [], knocks = [] } = track;
		if (knocks.length)
			for (const move of moves)
				if (move.act === "gesture" && move.how === "rap")
					for (const [i, second] of knocksIn(move.to - move.from).entries())
						once(knocks[i % knocks.length]!, "effect", move.from + second);
		if (hoofs.length)
			for (const life of table.lives.values())
				for (const [i, second] of treadsOf(life).entries())
					once(hoofs[i % hoofs.length]!, "effect", second);
	}
	return cues.toSorted((a, b) => a.from - b.from);
}
