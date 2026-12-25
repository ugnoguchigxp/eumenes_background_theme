/**
 * Whether a work can be played, before anything of it is. In four steps: its form, its names, whether what it has
 * done can be done then, and whether one can get there. Only what has not the form is no work at all: of any other it
 * is said how far each scene can be played, and what is wrong with it, so that whoever wrote it can put it right.
 */
import { mended, misfits } from "../algorithms/values";
import { busyWith } from "./deeds";
import { goThere, type Known, wrongWith } from "./doable";
import type { Edit } from "./edit";
import {
	own,
	placeOf,
	restingPlaces,
	unreached,
	type Registered,
	type StagePlan,
} from "./registered";
import {
	form,
	type Beat,
	type Event,
	type SceneScript,
	type Work,
} from "./script";
import {
	copied,
	done,
	goalOf,
	insideOf,
	nothing,
	type Standing,
} from "./standing";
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
	const brought = Object.keys(props).filter((it) => !props[it]!.built);
	for (const { id, prop, values: asked = {} } of things) {
		const plan = own(props, prop);
		if (!plan || plan.built) {
			const wrong = plan
				? said("builtIn", [prop], brought)
				: said("missing", ["prop", prop], brought);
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
		scenes.flatMap(({ stage }) => {
			const { marks, places, fixtures } = own(stages, stage) ?? {};
			return Object.keys({ ...marks, ...places, ...fixtures });
		}),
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
		seenInto: things.flatMap(({ id, prop }) =>
			own(props, prop)?.seenInto ? [id] : [],
		),
		plan(what, { fixtures = {} }) {
			// (A thing of the work that is called as one of these is told of: it is not what is meant by the name.)
			const prop = own(fixtures, what)?.prop ?? kinds.get(what)!;
			const plan = own(props, prop);
			if (!plan) throw new RangeError(`no such prop: ${prop}`);
			return plan;
		},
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
	{ id, stage: name, time, begins }: SceneScript,
	stage: StagePlan,
	last: { stage: string; end?: Standing } | undefined,
	known: Known,
	faults: Fault[],
): Standing | undefined {
	const { marks, fixtures = {} } = stage;
	const { cast, things, lost, can, alike, seenInto } = known;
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
	/** Where somebody may stand, and where a thing may lie. */
	const places = restingPlaces(stage);
	const lies = (who: string, where: string) =>
		(things.includes(who) ? places : Object.keys(marks)).includes(where);
	const at = new Map(placed.filter(([who, where]) => lies(who, where)));
	const now: Standing = { ...nothing(), at };
	for (const [name, { on }] of Object.entries(fixtures))
		if (on?.includes(time)) now.much.set(name, 1);
	// Whoever comes from the scene before with something in their hands still has it, and what is in that.
	const { end } = last ?? {};
	const comes = (what: string, who: string) =>
		at.has(who) && own(begins.at, what) === undefined;
	const bring = (what: string, who: string) => {
		at.set(what, at.get(who)!);
		if (end!.turned.has(what)) now.turned.add(what);
		const much = end!.much.get(what);
		if (much !== undefined) now.much.set(what, much);
	};
	for (const [who, what] of end?.holds ?? []) {
		if (!comes(what, who)) continue;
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
		if (lies(who, where)) continue;
		const may = boxes.filter((it) => it !== who && !taken.has(it));
		const rest = things.includes(who) ? places : Object.keys(marks);
		if (!things.includes(where))
			fault(2, said("missing", ["mark", where], [...rest, ...may]));
		// (Nor is anything in it that could be opened itself: one would stand open in the other.)
		else if (
			!things.includes(who) ||
			(!lost.has(who) && can(who).includes("open"))
		)
			fault(2, said("cannotHold", [where, who], rest));
		else if (!may.includes(where))
			fault(2, said("cannotHold", [where, who], may));
		else {
			taken.add(where);
			now.within.set(who, where);
			at.set(who, at.get(where)!);
			if (now.turned.has(where)) now.turned.add(who);
		}
	}
	for (const [what, state] of Object.entries(begins.are ?? {})) {
		const all = [
			...things.filter((it) => at.has(it) && !lost.has(it)),
			...Object.keys(fixtures),
		];
		if (!all.includes(what)) {
			if (!lost.has(what)) fault(2, said("missing", ["thing", what], all));
			continue;
		}
		const { states = [] } = known.plan(what, stage);
		const much = (states as readonly string[]).indexOf(state);
		if (much < 0) fault(3, said("state", [what, state], states));
		else now.much.set(what, much);
	}
	if (faults.length > named) return undefined;
	const here = (all: readonly string[]) =>
		new Set(all.filter((it) => at.has(it)));
	return {
		...now,
		people: here(cast),
		alike: here(alike),
		seenInto: here(seenInto),
	};
}
/** Tells of all names that are none, and says in which beat the first of them is: how many beats there are, if none is. */
function misnamed(
	{ beats }: SceneScript,
	stage: StagePlan,
	opening: Standing | undefined,
	{ cast, things }: Known,
	faults: Fault[],
): number {
	/** Those of a list who are in this scene, or all while that cannot be told. */
	const here = (all: string[]) =>
		opening ? all.filter((it) => opening.at.has(it)) : all;
	const [people, about] = [here(cast), here(things)];
	const { streams, shots, fixtures = {} } = stage;
	const places = restingPlaces(stage);
	const built = Object.keys(fixtures);
	const named = [...places, ...built];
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
			if ("what" in event) {
				const used = event.do === "use" ? built : [];
				one("thing", event.what, [...about, ...used], [...things, ...used]);
			}
			if (event.do === "putDown" && event.at !== undefined)
				one("place", event.at, places);
			if (event.do === "use" && event.on !== undefined)
				one(
					"person or thing",
					event.on,
					[...people, ...about],
					[...cast, ...things],
				);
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
					["apart", "farFrom", "outOfReach"].includes(wrong.kind) &&
					goThere(event, scene, beats[k - 1], stage, before);
				faults.push({ of: event.id, ...wrong, ...(fix && { fix }) });
			}
			// What is only out of reach is taken as done, or all that comes after would be found wrong as well. (But nobody
			// is ever where no way leads.)
			if (wrong?.step !== 3 && wrong?.kind !== "noWay")
				done(event, stage, before, now);
			if (event.do !== "walk" || wrong) continue;
			const from = before.at.get(event.who)!;
			const to = goalOf(event, stage, before);
			walks.push({ ...event, marks: routeOf(stage, from, to)!.marks });
		}
		blocked(walks, before, known, faults);
		crowded(now, known, scene.id, faults, { before, events, stage });
		if (faults.length > had) first ??= k;
	}
	return first;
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

/** A mark has room for one person and one thing, and a place for one thing: tells of all that are at one with another, but not of those `before`. */
function crowded(
	now: Standing,
	{ cast, things }: Known,
	scene: string,
	faults: Fault[],
	{
		before,
		events,
		stage,
	}: { before?: Standing; events?: readonly Event[]; stage?: StagePlan } = {},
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
		);
		// (What is put down may lie somewhere else that is as near.)
		const at = event?.do === "putDown" && now.at.get(event.who);
		const taken = things.map((it) => now.at.get(it));
		const free =
			at && stage
				? Object.keys(stage.places ?? {}).filter(
						(it) => placeOf(stage, it)!.by.includes(at) && !taken.includes(it),
					)
				: [];
		const wrong = said(
			"crowded",
			[other, id, mark],
			free.length ? free : undefined,
		);
		faults.push({ step: 4, of: event?.id ?? scene, ...wrong });
	}
}
