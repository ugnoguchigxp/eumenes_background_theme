/**
 * How a work is changed, whoever does it: people at their cards and programs give the same few commands, each about
 * one part of it by its id. All that are given together are done or none is. What a work then lacks to be played is
 * for ./check.ts to say: here it only has to keep its form.
 */
import { z } from "zod";
import { partsOf, read, type Fault } from "./check";
import type { Registered } from "./registered";
import { unchanged, type Played } from "./played";
import { name, partsWith, type Beat, type Event, type Work } from "./script";
import { recorded } from "./versions";
import { said } from "./wrong";

const drafts = partsWith(name.optional());
const place = z
	.union([z.enum(["first", "last"]), z.strictObject({ after: name })])
	.optional()
	.describe("last if it is not said");

export const editForm = z.discriminatedUnion("op", [
	z.strictObject({ op: z.literal("addCast"), person: drafts.person }),
	z.strictObject({ op: z.literal("addProp"), thing: drafts.thing }),
	z.strictObject({ op: z.literal("addScene"), scene: drafts.scene, place }),
	/** `to` is a scene. */
	z.strictObject({
		op: z.literal("addBeat"),
		to: name,
		beat: drafts.beat,
		place,
	}),
	/** `to` is a beat. */
	z.strictObject({
		op: z.literal("addEvent"),
		to: name,
		event: drafts.event,
		place,
	}),
	/** Sets some of what a part says, or of the work itself without an id; null takes it out. */
	z.strictObject({
		op: z.literal("change"),
		id: name.optional(),
		set: z.record(name, z.unknown()),
	}),
	/** Within its list, or `to` another: a beat to a scene, an event to a beat, or to a scene as a beat of its own. */
	z.strictObject({
		op: z.literal("move"),
		id: name,
		to: name.optional(),
		place,
	}),
	z.strictObject({
		op: z.literal("remove"),
		id: name,
		deeds: z
			.literal(true)
			.optional()
			.describe(
				"of a person or a thing: with all that they do, and where they begin",
			),
	}),
]);
const edits = z.array(editForm).max(200);
export type Edit = z.infer<typeof editForm>;
type Place = z.infer<typeof place>;

/** What only putting in, moving and removing may change. */
const FIXED = [
	"id",
	"do",
	"format",
	"cast",
	"props",
	"scenes",
	"beats",
	"events",
];
const LETTERS = { person: "p", thing: "t", scene: "s", beat: "b", event: "e" };

export type Edited =
	| {
			work: Work;
			/** The ids of all that was put in. */
			made: string[];
			faults?: undefined;
	  }
	| { work?: undefined; made?: undefined; faults: Fault[] };

class Wrong extends Error {
	constructor(readonly fault: ReturnType<typeof said>) {
		super(fault.why);
	}
}
const missing = (id: string, may?: string[]) =>
	new Wrong(said("missing", ["part of the work", id], may));

/**
 * `work` with what `raw` says done to it, one after the other; it stays itself as it was. What it uses of what is
 * registered is recorded with it. Of what has been `played` nothing may become otherwise.
 */
export function edited(
	work: Work,
	raw: unknown,
	registered: Registered,
	played?: Played,
): Edited {
	const { data, error } = edits.safeParse(raw);
	if (!data)
		return {
			faults: error.issues.map(({ path, message }) => ({
				step: 1,
				...said("form", [["edits", ...path].join("."), message]),
			})),
		};
	const next = structuredClone(work);
	const made: string[] = [];
	const naming = namer(next, data, made);
	try {
		for (const one of data) apply(next, one, naming);
	} catch (error) {
		if (!(error instanceof Wrong)) throw error;
		return { faults: [{ step: 1, ...error.fault }] };
	}
	for (const scene of next.scenes)
		scene.beats = scene.beats.filter(({ events }) => events.length);
	const { work: whole, faults } = read(next);
	if (!whole) return { faults };
	if (played && !unchanged(work, whole, played, registered)) {
		const { scene, beat = "" } = played;
		return { faults: [{ step: 1, ...said("played", [scene, beat]) }] };
	}
	const left = new Set([...partsOf(whole)].map(({ it }) => it.id));
	return {
		work: recorded(whole, registered),
		made: made.filter((id) => left.has(id)),
	};
}

type Naming = <T extends { id?: string | undefined }>(
	kind: keyof typeof LETTERS,
	part: T,
) => T & { id: string };
/**
 * Gives what comes without an id one that nothing has or is spoken of by: not what is there, not what was there and is
 * still named somewhere, and not what the same `edits` put in under an id of their own.
 */
function namer(work: Work, edits: readonly Edit[], made: string[]): Naming {
	const taken = new Set([
		...[...partsOf(work)].map(({ it }) => it.id),
		...work.scenes.flatMap(namedIn),
		...edits.flatMap(givenIn),
	]);
	const last = new Map<string, number>();
	const count = (id: string) => {
		taken.add(id);
		const [, letter, number] = /^([a-z])(\d{1,9})$/.exec(id) ?? [];
		if (letter)
			last.set(letter, Math.max(last.get(letter) ?? 0, Number(number)));
	};
	for (const id of taken) count(id);
	const next = (letter: string) => {
		let number = (last.get(letter) ?? 0) + 1;
		while (taken.has(`${letter}${number}`)) number++;
		return `${letter}${number}`;
	};
	return (kind, part) => {
		const id = part.id ?? next(LETTERS[kind]);
		count(id);
		made.push(id);
		return { ...part, id };
	};
}
/** Where an event names somebody or something. */
const ABOUT = [
	"who",
	"what",
	"to",
	"at",
	"on",
	"into",
	"beside",
	"with",
	"asks",
];
const aboutOf = (event: Event) =>
	ABOUT.flatMap((key) => (event as Record<string, unknown>)[key] ?? []);
const namedIn = ({ begins, beats }: Work["scenes"][number]) => [
	...(begins === "as-left"
		? []
		: [
				...Object.entries(begins.at).flat(),
				...Object.keys(begins.are ?? {}),
				...Object.entries(begins.faces ?? {}).flat(),
			]),
	...beats.flatMap(({ events }) => events.flatMap(aboutOf) as string[]),
];
type Draft = { id?: string | undefined };
/** The ids that something is put in under. */
function givenIn(one: Edit): string[] {
	const beat = ({ id, events }: Draft & { events: readonly Draft[] }) => [
		{ id },
		...events,
	];
	const drafts: readonly Draft[] =
		one.op === "addCast"
			? [one.person]
			: one.op === "addProp"
				? [one.thing]
				: one.op === "addEvent"
					? [one.event]
					: one.op === "addBeat"
						? beat(one.beat)
						: one.op === "addScene"
							? [one.scene, ...one.scene.beats.flatMap(beat)]
							: [];
	return drafts.flatMap(({ id }) => id ?? []);
}

function apply(work: Work, one: Edit, named: Naming) {
	const find = (id: string) => {
		for (const part of partsOf(work)) if (part.it.id === id) return part;
		throw missing(id);
	};
	const beat = ({
		events,
		...rest
	}: Extract<Edit, { op: "addBeat" }>["beat"]) =>
		({
			...named("beat", rest),
			events: events.map((event) => named("event", event)),
		}) as Beat;
	/** The list of a scene or a beat that something of `kind` goes into. */
	const beatsOf = (id: string) => {
		const part = find(id);
		if (part.kind !== "scene")
			throw missing(
				id,
				work.scenes.map(({ id }) => id),
			);
		return part.it.beats;
	};
	const eventsOf = (id: string) => {
		const part = find(id);
		if (part.kind !== "beat")
			throw missing(
				id,
				work.scenes.flatMap(({ beats }) => beats.map(({ id }) => id)),
			);
		return part.it.events;
	};
	switch (one.op) {
		case "addCast":
			work.cast.push(named("person", one.person));
			return;
		case "addProp":
			work.props.push(named("thing", one.thing));
			return;
		case "addScene": {
			const { beats, ...rest } = one.scene;
			put(
				work.scenes,
				{ ...named("scene", rest), beats: beats.map(beat) },
				one.place,
			);
			return;
		}
		case "addBeat":
			put(beatsOf(one.to), beat(one.beat), one.place);
			return;
		case "addEvent":
			put(eventsOf(one.to), named("event", one.event) as Event, one.place);
			return;
		case "change": {
			const it: Record<string, unknown> =
				one.id === undefined ? work : find(one.id).it;
			const { text } = it;
			for (const [key, value] of Object.entries(one.set)) {
				// (That is recorded, and not said: it can only be forgotten.)
				const kept = key === "madeWith" && value !== null;
				if (kept || FIXED.includes(key)) throw new Wrong(said("fixed", [key]));
				if (value === null) delete it[key];
				else it[key] = value;
			}
			// (How something is to be read belongs to the words that it was said of.)
			if (it.text !== text && !("voice" in one.set)) {
				const { read: _, ...voice } = Object(it.voice) as { read?: string };
				if (Object.keys(voice).length) it.voice = voice;
				else delete it.voice;
			}
			return;
		}
		case "remove": {
			const { kind, list, it } = find(one.id);
			list.splice((list as { id: string }[]).indexOf(it), 1);
			if (one.deeds && (kind === "person" || kind === "thing"))
				forget(work, one.id);
			return;
		}
		case "move": {
			const part = find(one.id);
			const { list, it } = part;
			const from = (list as { id: string }[]).indexOf(it);
			const to = one.to === undefined ? undefined : find(one.to);
			list.splice(from, 1);
			if (!to) put(list as { id: string }[], it, one.place);
			else if (part.kind === "beat" && to.kind === "scene")
				put(to.it.beats, part.it, one.place);
			else if (part.kind === "event" && to.kind === "beat")
				put(to.it.events, part.it, one.place);
			else if (part.kind === "event" && to.kind === "scene")
				put(
					to.it.beats,
					{ ...named("beat", {}), events: [part.it] },
					one.place,
				);
			else throw new Wrong(said("into", [one.id, one.to!]));
		}
	}
}

/** Nobody of that name does or begins anything any more. */
function forget({ scenes }: Work, id: string) {
	for (const { begins, beats } of scenes) {
		if (begins !== "as-left") {
			// (With a thing goes what was to be in it.)
			const { at, are = {}, faces = {} } = begins;
			for (const [who, where] of Object.entries(at))
				if (who === id || where === id) {
					delete at[who];
					delete are[who];
				}
			delete are[id];
			for (const [who, to] of Object.entries(faces))
				if (who === id || to === id) delete faces[who];
		}
		for (const beat of beats)
			beat.events = beat.events.filter((event) => !aboutOf(event).includes(id));
	}
}

function put<T extends { id: string }>(
	list: T[],
	it: T,
	place: Place = "last",
) {
	if (place === "first") list.unshift(it);
	else if (place === "last") list.push(it);
	else {
		const i = list.findIndex(({ id }) => id === place.after);
		if (i < 0)
			throw missing(
				place.after,
				list.map(({ id }) => id),
			);
		list.splice(i + 1, 0, it);
	}
}
