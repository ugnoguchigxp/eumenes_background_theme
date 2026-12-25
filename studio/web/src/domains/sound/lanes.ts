/** What a work's time is made of, to be drawn as bars one beside the other, and how one of them is put elsewhere. */
import {
	type Cue,
	type Edit,
	type Event,
	type NameOf,
	type Timetable,
	type Work,
} from "@shared/play";

/** Seconds, as far as a work may say: before a voice, and before or after what a sound belongs to. */
export const BOUNDS = { voice: [0, 10], effect: [-3, 10] } as const;
/** Decibels. */
export const LOUD = [-24, 12] as const;

/** A voice or a sound that can be put elsewhere. */
export type Item = {
	key: string;
	kind: "voice" | "effect";
	/** The event that it belongs to, and which of that event's sounds it is. */
	event: string;
	nth?: number;
	label: string;
	/** Seconds of the work. */
	from: number;
	to: number;
	/** Its scene can be played: then it has its place in the time of the work. */
	played: boolean;
	/** What it is heard with; without it a line is only read. */
	clip?: string;
	/** What the work says of it. */
	after: number;
	loud: number;
};
export const eventsOf = ({ scenes }: Work) =>
	new Map(
		scenes.flatMap(({ beats }) =>
			beats.flatMap(({ events }) => events.map((it) => [it.id, it] as const)),
		),
	);

export function itemsIn(
	work: Work,
	tables: readonly Timetable[],
	cues: readonly Cue[],
	nameOf: NameOf,
): Item[] {
	const words = new Map(
		tables.flatMap((it) => it.words.map((said) => [said.event, said] as const)),
	);
	const begins = new Map(
		tables.flatMap((it) =>
			it.events.map(({ id, from }) => [id, from] as const),
		),
	);
	const cueOf = (kind: Item["kind"], event: string, nth?: number) =>
		cues.find((it) => it.kind === kind && it.event === event && it.nth === nth);
	return [...eventsOf(work).values()].flatMap((event): Item[] => {
		const { id, sounds = [] } = event;
		const said = words.get(id);
		const effects = sounds.map(({ sound, after = 0, loud = 0 }, nth): Item => {
			const cue = cueOf("effect", id, nth);
			// (One that nobody has is not heard, and has to be there to be taken out.)
			const from = cue?.from ?? (begins.get(id) ?? 0) + after;
			return {
				key: `effect-${id}-${nth}`,
				kind: "effect",
				event: id,
				nth,
				label: nameOf(sound),
				from,
				to: cue?.to ?? from + 1,
				played: begins.has(id),
				...(cue && { clip: cue.clip }),
				after,
				loud,
			};
		});
		if (!said || !("text" in event)) return effects;
		const { who, text, from, to } = said;
		const { after = 0, loud = 0 } = event.voice ?? {};
		const cue = cueOf("voice", id);
		const voice: Item = {
			key: `voice-${id}`,
			kind: "voice",
			event: id,
			label: `${who === undefined ? "語り" : nameOf(who)}「${text}」`,
			from,
			to: cue?.to ?? to,
			played: true,
			...(cue && { clip: cue.clip }),
			after,
			loud,
		};
		return [voice, ...effects];
	});
}

/** When hands are on a thing or leave it, and when something begins to open: what a sound is likely to belong to. */
export function marksIn(tables: readonly Timetable[]) {
	const deeds = { pickUp: "手が届く", putDown: "置く", take: "受け取る" };
	return tables
		.flatMap(({ people, opens, from }) => [
			...[...people.values()].flatMap(({ moves }) =>
				moves.flatMap((it) =>
					"has" in it && it.act in deeds
						? [{ at: it.has, label: deeds[it.act as keyof typeof deeds] }]
						: [],
				),
			),
			// (What is open to begin with has done so before.)
			...[...opens.values()].flatMap((it) =>
				it.from > from ? [{ at: it.from, label: "開き始め" }] : [],
			),
		])
		.toSorted((a, b) => a.at - b.at);
}
/** While somebody walks. */
export const walksIn = (tables: readonly Timetable[]) =>
	tables.flatMap(({ people }) =>
		[...people.values()].flatMap(({ moves }) =>
			moves.flatMap(({ act, from, to }) =>
				act === "walk" ? [{ from, to }] : [],
			),
		),
	);

/** Two digits are finer than anybody hears. */
const round = (it: number) => Math.round(it * 100) / 100;
/** The nearest that the work may say to moving `it` by so many seconds. */
export function movedTo({ kind, after }: Item, by: number) {
	const [least, most] = BOUNDS[kind];
	return round(Math.min(most, Math.max(least, after + by)));
}
type Said = { after?: number; loud?: number; read?: string };
/** Nothing is said of what is as usual. */
const only = <T extends object>(it: T): T | undefined => {
	const kept = Object.entries(it).filter(
		([, value]) => value !== undefined && value !== 0 && value !== "",
	);
	return kept.length ? (Object.fromEntries(kept) as T) : undefined;
};
/** Has the work say something else of a voice or a sound. */
export function saying(work: Work, item: Item, set: Said): Edit {
	const { event: id, kind, nth } = item;
	const event = eventsOf(work).get(id)!;
	if (kind === "voice") {
		const { voice } = event as Extract<Event, { do: "say" }>;
		return change(id, { voice: only({ ...voice, ...set }) ?? null });
	}
	return change(id, {
		sounds: event.sounds!.map((it, i) =>
			i === nth ? only({ ...it, ...set }) : it,
		),
	});
}
/** Puts another list of sounds in the place of an event's. */
export const sounding = (
	event: Event,
	next: (sounds: NonNullable<Event["sounds"]>) => object[],
): Edit => {
	const sounds = next(event.sounds ?? []);
	return change(event.id, { sounds: sounds.length ? sounds : null });
};
const change = (id: string, set: Record<string, unknown>): Edit => ({
	op: "change",
	id,
	set,
});
