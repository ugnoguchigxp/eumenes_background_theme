/**
 * Whether a work can be played, before anything of it is. In four steps: its form, its names, whether what it has
 * done can be done then, and whether one can get there. Only what has not the form is no work at all: of any other it
 * is said how far each scene can be played, and what is wrong with it, so that whoever wrote it can put it right.
 */
import { mended, misfits } from "../algorithms/values";
import type { Edit } from "./edit";
import {
	near,
	own,
	unreached,
	type Deed,
	type PropPlan,
	type Registered,
	type StagePlan,
} from "./registered";
import {
	form,
	type Beat,
	type Event,
	type Mood,
	type SceneScript,
	type Work,
} from "./script";
import { RENEW, usedIn } from "./versions";
import { routeOf } from "./ways";
import { said, type Said } from "./wrong";

export type Fault = Said & {
	/** 1 form, 2 names, 3 what can be done then, 4 what can be got to. */
	step: 1 | 2 | 3 | 4;
	/** What of the work it is about, by its id: an event, a scene, a person or a thing. */
	of?: string;
	/** What would put it right, where that is plain. */
	fix?: Edit[];
};

/** Where all are and who has what, by names alone. */
export type Standing = {
	/** The mark that each person and thing of the scene is at: who is not here is not in it. Of a thing that is held, the last it was at. */
	at: Map<string, string>;
	/** By person. */
	holds: Map<string, string>;
	/** What each has turned their eyes to. */
	looks: Map<string, string>;
	/** Of whoever does not have their own face on, what it says. */
	moods: Map<string, Mood>;
	/** Things that are the wrong way round for whoever has them or stands before them: they were handed over face to face. */
	turned: Set<string>;
	/** Things that have no wrong way round. */
	alike: ReadonlySet<string>;
	/** What each thing was in to begin with; whether it still is, `insideOf` says. */
	within: Map<string, string>;
	/** Things that have been opened. */
	opened: Set<string>;
};
/** What a thing lies in, if in anything: whoever takes it out may lay it back. */
export function insideOf(
	what: string,
	{ at, holds, within }: Standing,
): string | undefined {
	const box = within.get(what);
	const there = box !== undefined && at.get(box) === at.get(what);
	return there && ![...holds.values()].includes(what) ? box : undefined;
}
/** The same, if that is still shut: nobody can see the thing then, or do anything with it. */
export function shutIn(what: string, now: Standing): string | undefined {
	const box = insideOf(what, now);
	return box !== undefined && !now.opened.has(box) ? box : undefined;
}
export type Judged = {
	/** The scene's. */
	id: string;
	/** How it begins, if that can be told. */
	opening?: Standing;
	/** It was made with another version of something than there is: nothing of it is shown. */
	other?: true;
	/** So many of its beats can be played, from the first on. */
	plays: number;
	/** How all stands when it is over, if that can be told. */
	end?: Standing;
};
/** A work with what there is to say of it; no faults, and all of it can be played. */
export type Judgement = { work: Work; faults: Fault[]; scenes: Judged[] };
export type Checked = Judgement | { work?: undefined; faults: Fault[] };

/** Something as a work: it has the form, and no two things in it are called the same. */
export function read(
	raw: unknown,
): { work: Work; faults?: undefined } | { work?: undefined; faults: Fault[] } {
	const { data: work, error } = form.safeParse(raw);
	if (!work)
		return {
			faults: error.issues.map(({ path, message }) => ({
				step: 1,
				...said("form", [path.join(".") || "the work", message]),
			})),
		};
	const ids = [...partsOf(work)].map(({ it }) => it.id);
	const seen = new Set<string>();
	const twice = new Set(ids.filter((id) => seen.size === seen.add(id).size));
	return twice.size
		? { faults: [...twice].map((id) => ({ step: 1, ...said("twice", [id]) })) }
		: { work };
}

type Part =
	| { kind: "person"; it: Work["cast"][number]; list: Work["cast"] }
	| { kind: "thing"; it: Work["props"][number]; list: Work["props"] }
	| { kind: "scene"; it: SceneScript; list: SceneScript[] }
	| { kind: "beat"; it: Beat; list: Beat[]; scene: SceneScript }
	| { kind: "event"; it: Event; list: Event[]; beat: Beat; scene: SceneScript };
/** All of a work that has an id, each with the list that it is in. */
export function* partsOf({ cast, props, scenes }: Work): Generator<Part> {
	for (const it of cast) yield { kind: "person", it, list: cast };
	for (const it of props) yield { kind: "thing", it, list: props };
	for (const scene of scenes) {
		yield { kind: "scene", it: scene, list: scenes };
		for (const beat of scene.beats) {
			yield { kind: "beat", it: beat, list: scene.beats, scene };
			for (const it of beat.events)
				yield { kind: "event", it, list: beat.events, beat, scene };
		}
	}
}

export function check(raw: unknown, registered: Registered): Checked {
	const { work, faults: formless } = read(raw);
	if (!work) return { faults: formless };
	const faults: Fault[] = [];
	const known = knownIn(work, registered, faults);
	const scenes: Judged[] = [];
	let last: { stage: string; end?: Standing } | undefined;
	for (const scene of work.scenes) {
		const judged = judge(scene, last, known, faults);
		scenes.push(judged);
		last = { ...judged, stage: scene.stage };
	}
	return { work, faults, scenes };
}

type Known = {
	stages: Registered["stages"];
	cast: string[];
	things: string[];
	can(what: string): readonly Deed[];
	/** Things that have no wrong way round. */
	alike: readonly string[];
	/** How large a thing is and what it has room for, if that is known. */
	room(what: string): ReturnType<NonNullable<PropPlan["room"]>> | undefined;
	/** Things that nobody knows how to make: where one is, nothing can be shown. */
	lost: Set<string>;
	/** Whoever and whatever is wanted otherwise than they can be had: where one is, nothing is played. */
	odd: Set<string>;
	/** Scenes, people and things that were made with another version than there is. */
	others: Set<string>;
};
/** What is wrong with the people and the things themselves, wherever they are. */
function knownIn(work: Work, registered: Registered, faults: Fault[]): Known {
	const { cast, props: things, scenes } = work;
	const { stages, props, people } = registered;
	const [lost, odd] = [new Set<string>(), new Set<string>()];
	const others = new Set<string>();
	/** Each version is told of once, where it is used first. */
	const seen = new Set<string>();
	for (const { what, name, of, had, here } of usedIn(work, registered)) {
		if (had === undefined || here === undefined || had === here) continue;
		others.add(of);
		if (seen.size === seen.add(`${what} ${name}`).size) continue;
		const wrong = said("version", [what, name, `${had}`, `${here}`]);
		faults.push({ step: 2, of, ...wrong, fix: RENEW });
	}
	for (const { id, person } of cast)
		for (const { why, may } of people?.misasked(person) ?? []) {
			faults.push({ step: 2, of: id, ...said("person", [id, why], may) });
			odd.add(id);
		}
	for (const { id, prop, values: asked = {} } of things) {
		const plan = own(props, prop);
		if (!plan) {
			const wrong = said("missing", ["prop", prop], Object.keys(props));
			faults.push({ step: 2, of: id, ...wrong });
			lost.add(id);
			continue;
		}
		const { values = {} } = plan;
		const nearest = mended(values, asked);
		const set = { values: Object.keys(nearest).length ? nearest : null };
		for (const { name, given, of, range } of misfits(values, asked)) {
			const wrong = of
				? said("word", [id, name, `${given}`], of)
				: range
					? said("range", [id, name, `${given}`, `${range[0]}`, `${range[1]}`])
					: said("missing", ["value", name], Object.keys(values));
			const fix: Edit[] = [{ op: "change", id, set }];
			faults.push({ step: 2, of: id, ...wrong, fix });
			odd.add(id);
		}
	}
	const marks = new Set(
		scenes.flatMap(({ stage }) => Object.keys(own(stages, stage)?.marks ?? {})),
	);
	for (const { id } of [...cast, ...things])
		if (marks.has(id)) {
			faults.push({ step: 2, of: id, ...said("likeAMark", [id]) });
			odd.add(id);
		}
	const kinds = new Map(things.map(({ id, prop }) => [id, prop]));
	const asked = new Map(things.map(({ id, values = {} }) => [id, values]));
	return {
		stages,
		cast: cast.map(({ id }) => id),
		things: things.map(({ id }) => id),
		can: (what) => own(props, kinds.get(what)!)!.can,
		alike: things.flatMap(({ id, prop }) =>
			own(props, prop)?.alike ? [id] : [],
		),
		room: (what) => own(props, kinds.get(what)!)?.room?.(asked.get(what)!),
		lost,
		odd,
		others,
	};
}

function judge(
	scene: SceneScript,
	last: { stage: string; end?: Standing } | undefined,
	known: Known,
	faults: Fault[],
): Judged {
	const { id, beats } = scene;
	const stage = own(known.stages, scene.stage);
	if (!stage) {
		const may = Object.keys(known.stages);
		const wrong = said("missing", ["stage", scene.stage], may);
		faults.push({ step: 2, of: id, ...wrong });
		return { id, plays: 0 };
	}
	const opening = openingOf(scene, stage, last, known, faults);
	const unnamed = misnamed(scene, stage, opening, known, faults);
	if (!opening || [...opening.at.keys()].some((it) => known.lost.has(it)))
		return { id, plays: 0 };
	const before = faults.length;
	const now = copied(opening);
	// (How a scene leaves all has been judged with it.)
	if (scene.begins !== "as-left") badlyPlaced(scene, now, stage, known, faults);
	const begins =
		faults.length === before &&
		![...now.at.keys()].some((it) => known.odd.has(it));
	// What is done with a name that nobody has cannot be judged, nor what comes after it.
	const wrong = undoable(
		scene,
		beats.slice(0, unnamed),
		now,
		stage,
		known,
		faults,
	);
	const other = [id, ...opening.at.keys()].some((it) => known.others.has(it));
	return {
		id,
		opening,
		...(other && { other }),
		plays: begins && !other ? Math.min(wrong ?? beats.length, unnamed) : 0,
		...(unnamed === beats.length && { end: now }),
	};
}

function openingOf(
	{ id, stage: name, begins }: SceneScript,
	{ marks }: StagePlan,
	last: { stage: string; end?: Standing } | undefined,
	{ cast, things, lost, can, alike }: Known,
	faults: Fault[],
): Standing | undefined {
	const fault = (step: 2 | 3, wrong: Said) =>
		void faults.push({ step, of: id, ...wrong });
	if (begins === "as-left") {
		if (!last) return fault(3, said("nothingBefore", []));
		if (last.stage !== name) return fault(3, said("elsewhere", []));
		return last.end && copied(last.end);
	}
	// In the order of the work, whatever order they are written in.
	const placed = [...cast, ...things].flatMap((it) => {
		const where = own(begins.at, it);
		return where === undefined ? [] : [[it, where] as const];
	});
	const at = new Map(placed.filter(([, where]) => own(marks, where)));
	const now: Standing = { ...nothing(), at };
	// Whoever comes from the scene before with something in their hands still has it, and what is in that.
	const { end } = last ?? {};
	const bring = (what: string, who: string) => {
		at.set(what, at.get(who)!);
		if (end!.turned.has(what)) now.turned.add(what);
	};
	for (const [who, what] of end?.holds ?? []) {
		if (!at.has(who) || own(begins.at, what) !== undefined) continue;
		now.holds.set(who, what);
		bring(what, who);
		for (const inner of end!.within.keys()) {
			if (insideOf(inner, end!) !== what) continue;
			if (own(begins.at, inner) !== undefined) continue;
			now.within.set(inner, what);
			bring(inner, who);
		}
	}

	const named = faults.length;
	const all = [...cast, ...things];
	for (const who of Object.keys(begins.at))
		if (!all.includes(who))
			fault(2, said("missing", ["person or thing", who], all));
	const boxes = things.filter(
		(it) => at.has(it) && !lost.has(it) && can(it).includes("open"),
	);
	const taken = new Set(now.within.values());
	for (const [who, where] of Object.entries(begins.at)) {
		if (own(marks, where)) continue;
		const may = boxes.filter((it) => it !== who && !taken.has(it));
		if (!things.includes(where))
			fault(
				2,
				said("missing", ["mark", where], [...Object.keys(marks), ...may]),
			);
		// (Nor is anything in it that could be opened itself: one would stand open in the other.)
		else if (
			!things.includes(who) ||
			(!lost.has(who) && can(who).includes("open"))
		)
			fault(2, said("cannotHold", [where, who], Object.keys(marks)));
		else if (!may.includes(where))
			fault(2, said("cannotHold", [where, who], may));
		else {
			taken.add(where);
			now.within.set(who, where);
			at.set(who, at.get(where)!);
			if (now.turned.has(where)) now.turned.add(who);
		}
	}
	if (faults.length > named) return undefined;
	return { ...now, alike: new Set(alike.filter((it) => at.has(it))) };
}
const nothing = (): Standing => ({
	at: new Map(),
	holds: new Map(),
	looks: new Map(),
	moods: new Map(),
	turned: new Set(),
	alike: new Set(),
	within: new Map(),
	opened: new Set(),
});

/** Tells of all names that are none, and says in which beat the first of them is: how many beats there are, if none is. */
function misnamed(
	{ beats }: SceneScript,
	{ marks, streams, shots }: StagePlan,
	opening: Standing | undefined,
	{ cast, things }: Known,
	faults: Fault[],
): number {
	/** Those of a list who are in this scene, or all while that cannot be told. */
	const here = (all: string[]) =>
		opening ? all.filter((it) => opening.at.has(it)) : all;
	const [people, about] = [here(cast), here(things)];
	const named: Known["cast"] = Object.keys(marks);
	let first = beats.length;
	for (const [k, { events }] of beats.entries())
		for (const event of events) {
			const one = (
				what: Parameters<typeof said<"missing">>[1][0],
				name: string,
				may: string[],
				/** Those of the right kind, wherever they are. */
				all: string[] = may,
			) => {
				if (may.includes(name)) return;
				first = Math.min(first, k);
				const wrong = all.includes(name)
					? said("away", [name], may)
					: said("missing", [what, name], may);
				faults.push({ step: 2, of: event.id, ...wrong });
			};
			if ("who" in event && event.who !== undefined)
				one("person", event.who, people, cast);
			if ("what" in event) one("thing", event.what, about, things);
			if (event.do === "walk")
				one("mark or thing", event.to, [...named, ...about], things);
			if (event.do === "look")
				one(
					"mark, thing or person",
					event.at,
					[...named, ...about, ...people],
					[...cast, ...things],
				);
			if (event.do === "give") one("person", event.to, people, cast);
			if (event.do === "drift")
				one("stream", event.along, Object.keys(streams));
			if (event.do === "shot") one("shot", event.shot, Object.keys(shots));
		}
	return first;
}

function badlyPlaced(
	scene: SceneScript,
	now: Standing,
	stage: StagePlan,
	known: Known,
	faults: Fault[],
) {
	const alone = unreached(stage);
	const may = Object.keys(stage.marks).filter((it) => !alone.includes(it));
	for (const who of known.cast) {
		const at = now.at.get(who);
		if (at !== undefined && alone.includes(at))
			faults.push({
				step: 4,
				of: scene.id,
				...said("noPlace", [who, at], may),
			});
	}
	for (const [inner, box] of now.within) {
		// (What somebody brings has been judged where it was put in.)
		if (scene.begins !== "as-left" && !own(scene.begins.at, inner)) continue;
		const [size, room] = [known.room(inner)?.size, known.room(box)?.in];
		if (!size || !room || size.every((much, i) => much <= room[i]!)) continue;
		const told = (all: readonly number[]) =>
			all.map((much) => much.toFixed(2)).join(" × ");
		faults.push({
			step: 3,
			of: scene.id,
			...said("tooLarge", [inner, box, told(size), told(room)]),
		});
	}
	crowded(now, known, scene.id, faults);
}

type Busy = Parameters<typeof said<"busy">>[1];
/** What an event keeps busy: nothing can be busy twice at once. */
function busyWith(event: Event): [part: Busy[0], name: string][] {
	switch (event.do) {
		case "walk":
		case "startle":
			return [["body", event.who]];
		case "look":
			return [["eyes", event.who]];
		case "pickUp":
		case "putDown":
		case "open":
			return [
				["body", event.who],
				["thing", event.what],
			];
		case "comeOpen":
			return [
				...(event.who === undefined
					? []
					: [["body", event.who] as [Busy[0], string]]),
				["thing", event.what],
			];
		case "give":
			return [
				["body", event.who],
				["body", event.to],
				["thing", event.what],
			];
		case "feel":
			return [["face", event.who]];
		case "drift":
			return [["thing", event.what]];
		case "shot":
			return [["picture", ""]];
		// (Two who speak in one beat are heard one after the other.)
		case "narrate":
		case "say":
		case "wait":
			return [];
	}
}

/** The mark that a walk leads to. */
export const goalOf = (to: string, { marks }: StagePlan, { at }: Standing) =>
	own(marks, to) ? to : at.get(to)!;
/** What has changed when an event is over. `before` is how things stood when its beat began. */
export function done(
	event: Event,
	stage: StagePlan,
	before: Standing,
	now: Standing,
) {
	if (event.do === "walk")
		now.at.set(event.who, goalOf(event.to, stage, before));
	if (event.do === "look") now.looks.set(event.who, event.at);
	if (event.do === "feel") {
		if (event.mood === "calm") now.moods.delete(event.who);
		else now.moods.set(event.who, event.mood);
	}
	if (event.do === "open" || event.do === "comeOpen")
		now.opened.add(event.what);
	if (event.do === "pickUp") now.holds.set(event.who, event.what);
	if (event.do === "drift")
		all(event.what, (it) =>
			now.at.set(it, own(stage.streams, event.along)!.to),
		);
	if (event.do === "putDown")
		all(event.what, (it) => now.at.set(it, before.at.get(event.who)!));
	if (event.do === "give") {
		now.holds.set(event.to, event.what);
		if (!now.alike.has(event.what))
			all(event.what, (it) => {
				if (!now.turned.delete(it)) now.turned.add(it);
			});
	}
	if (event.do === "putDown" || event.do === "give")
		now.holds.delete(event.who);

	/** Has it done to a thing, and to what is in that. */
	function all(what: string, one: (it: string) => void) {
		const inner = [...now.within.keys()].filter(
			(it) => insideOf(it, now) === what,
		);
		for (const it of [what, ...inner]) one(it);
	}
}
export const copied = (it: Standing): Standing => ({
	at: new Map(it.at),
	holds: new Map(it.holds),
	looks: new Map(it.looks),
	moods: new Map(it.moods),
	turned: new Set(it.turned),
	alike: it.alike,
	within: new Map(it.within),
	opened: new Set(it.opened),
});

/** Has `beats` done in `now`, and says in which of them the first thing is that cannot be done. */
function undoable(
	scene: SceneScript,
	beats: readonly Beat[],
	now: Standing,
	stage: StagePlan,
	known: Known,
	faults: Fault[],
): number | undefined {
	let first: number | undefined;
	for (const [k, { events }] of beats.entries()) {
		const had = faults.length;
		const before = copied(now);
		const busy = new Map<string, string>();
		const walks: Walk[] = [];
		for (const event of events) {
			const taken = busyWith(event).find((it) => busy.has(it.join()));
			if (taken) {
				const by = busy.get(taken.join())!;
				const wrong = said("busy", [...taken, by]);
				faults.push({ step: 3, of: event.id, ...wrong });
				continue;
			}
			for (const it of busyWith(event)) busy.set(it.join(), event.id);
			const wrong = wrongWith(event, stage, before, known);
			if (wrong) {
				const fix =
					["apart", "outOfReach"].includes(wrong.kind) &&
					goThere(event, scene, beats[k - 1], stage, before, known);
				faults.push({ of: event.id, ...wrong, ...(fix && { fix }) });
			}
			// What is only out of reach is taken as done, or all that comes after would be found wrong as well. (But nobody
			// is ever where no way leads.)
			if (wrong?.step !== 3 && wrong?.kind !== "noWay")
				done(event, stage, before, now);
			if (event.do !== "walk" || wrong) continue;
			const from = before.at.get(event.who)!;
			const to = goalOf(event.to, stage, before);
			walks.push({ ...event, marks: routeOf(stage, from, to)!.marks });
		}
		blocked(walks, before, known, faults);
		crowded(now, known, scene.id, faults, { before, events });
		if (faults.length > had) first ??= k;
	}
	return first;
}

/** What is wrong with an event as things stand when its beat begins, if anything. */
function wrongWith(
	event: Event,
	stage: StagePlan,
	now: Standing,
	{ can }: Known,
): (Said & { step: 3 | 4 }) | undefined {
	const three = (wrong: Said) => ({ step: 3 as const, ...wrong });
	const four = (wrong: Said) => ({ step: 4 as const, ...wrong });
	const heldBy = (what: string) => {
		const holder = [...holds].find(([, held]) => held === what)?.[0];
		return holder && three(said("held", [holder, what]));
	};
	const { at, holds, opened } = now;
	for (const it of aboutThings(event)) {
		const box = shutIn(it, now);
		if (box !== undefined) return three(said("shutIn", [it, box]));
	}
	if ("what" in event) {
		// (Whatever can be picked up can be given.)
		const { do: deed, what } = event;
		const has =
			deed === "give" ? "pickUp" : deed === "comeOpen" ? "open" : deed;
		if (!can(what).includes(has))
			return three(said("cannot", [what, deed], can(what)));
		if (opened.has(what)) return three(said("openAlready", [what]));
	}
	switch (event.do) {
		case "narrate":
		case "say":
			return event.text.trim() ? undefined : three(said("unwritten", []));
		case "walk": {
			const held = heldBy(event.to);
			if (held) return held;
			const from = at.get(event.who)!;
			const to = goalOf(event.to, stage, now);
			return routeOf(stage, from, to)
				? undefined
				: four(said("noWay", [from, to]));
		}
		case "look":
			return event.at === event.who
				? three(said("oneself", ["look"]))
				: undefined;
		case "startle": {
			// (Who falls has their hands behind them, and nowhere to leave a thing.)
			const held = event.how === "down" && holds.get(event.who);
			return held ? three(said("held", [event.who, held])) : undefined;
		}
		case "drift": {
			const { from } = own(stage.streams, event.along)!;
			const there = at.get(event.what)!;
			return (
				heldBy(event.what) ||
				(there === from
					? undefined
					: four(said("notThere", [event.what, there, from])))
			);
		}
		case "pickUp":
		case "open":
		case "comeOpen": {
			const { who, what } = event;
			const held = who !== undefined && holds.get(who);
			if (held) return three(said("held", [who, held]));
			const there = at.get(what)!;
			const here = who === undefined ? there : at.get(who)!;
			const floats = event.do !== "pickUp" && own(stage.marks, there)!.afloat;
			return (
				heldBy(what) ||
				(floats && three(said("floating", [what, there]))) ||
				(who === undefined || here === there
					? undefined
					: four(said("apart", [who, here, what, there])))
			);
		}
		case "putDown":
			return holds.get(event.who) === event.what
				? undefined
				: three(said("notHeld", [event.who, event.what]));
		case "give": {
			const { who, what, to } = event;
			if (who === to) return three(said("oneself", ["give"]));
			if (holds.get(who) !== what) return three(said("notHeld", [who, what]));
			if (holds.has(to)) return three(said("held", [to, holds.get(to)!]));
			const [here, there] = [at.get(who)!, at.get(to)!];
			return near(stage, here, there)
				? undefined
				: four(said("outOfReach", [who, here, to, there]));
		}
		default:
			return undefined;
	}
}

/** The names of things that an event is about; a mark or a person may be among them. */
const aboutThings = (event: Event) => [
	...("what" in event ? [event.what] : []),
	...(event.do === "look" ? [event.at] : []),
	...(event.do === "walk" ? [event.to] : []),
];

/** Whoever is to pick something up, to open it or to give it away goes there first, where nothing is against it. */
function goThere(
	event: Event,
	{ id }: SceneScript,
	last: Beat | undefined,
	stage: StagePlan,
	{ at }: Standing,
	{ cast }: Known,
): Edit[] | undefined {
	if (
		event.do !== "pickUp" &&
		event.do !== "open" &&
		event.do !== "comeOpen" &&
		event.do !== "give"
	)
		return;
	const { who } = event;
	if (who === undefined) return;
	const goals =
		event.do === "give"
			? Object.keys(stage.marks).filter((it) =>
					near(stage, it, at.get(event.to)!),
				)
			: [at.get(event.what)!];
	const to = goals.find(
		(goal) =>
			!cast.some((it) => at.get(it) === goal) &&
			routeOf(stage, at.get(who)!, goal),
	);
	if (to === undefined) return;
	const walk = { do: "walk" as const, who, to };
	const place = last ? { after: last.id } : ("first" as const);
	return [{ op: "addBeat", to: id, beat: { events: [walk] }, place }];
}

type Walk = { id: string; who: string; marks: readonly string[] };
/** Nobody walks through anybody: tells of who stands where another goes past, and of two who go towards each other. */
function blocked(
	walks: readonly Walk[],
	{ at }: Standing,
	{ cast }: Known,
	faults: Fault[],
) {
	const legs = ({ marks }: Walk) =>
		marks.slice(1).map((mark, i) => [marks[i]!, mark] as const);
	for (const [i, walk] of walks.entries()) {
		const fault = (wrong: Said) =>
			faults.push({ step: 4, of: walk.id, ...wrong });
		for (const id of cast) {
			const mark = at.get(id);
			if (
				mark !== undefined &&
				walk.marks.slice(1, -1).includes(mark) &&
				!walks.some(({ who }) => who === id)
			)
				fault(said("inTheWay", [id, mark, walk.who]));
		}
		for (const other of walks.slice(0, i))
			if (
				legs(walk).some(([a, b]) =>
					legs(other).some(([c, d]) => a === d && b === c),
				)
			)
				fault(said("towards", [walk.who, other.who]));
	}
}

/** A mark has room for one person and one thing: tells of all that are at one with another, but not of those `before`. */
function crowded(
	now: Standing,
	{ cast, things }: Known,
	scene: string,
	faults: Fault[],
	{ before, events }: { before?: Standing; events?: readonly Event[] } = {},
) {
	const pairs = (standing: Standing) => {
		const { at, holds } = standing;
		const held = new Set(holds.values());
		return [cast, things].flatMap((all) =>
			all
				.filter(
					(id) =>
						at.has(id) && !held.has(id) && insideOf(id, standing) === undefined,
				)
				.flatMap((id, i, there) =>
					there
						.slice(0, i)
						.filter((other) => at.get(other) === at.get(id))
						.map((other) => ({ id, other, mark: at.get(id)! })),
				),
		);
	};
	const old = new Set(
		before && pairs(before).map((pair) => JSON.stringify(pair)),
	);
	for (const pair of pairs(now)) {
		if (old.has(JSON.stringify(pair))) continue;
		const { id, other, mark } = pair;
		const event = events?.findLast(
			(event) =>
				("who" in event && [id, other].includes(event.who ?? "")) ||
				("what" in event && [id, other].includes(event.what)),
		)?.id;
		const wrong = said("crowded", [other, id, mark]);
		faults.push({ step: 4, of: event ?? scene, ...wrong });
	}
}
