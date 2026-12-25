/**
 * Whether a work can be played, before anything of it is. In four steps: its form, its names, whether what it has
 * done can be done then, and whether one can get there. Only what has not the form is no work at all: of any other it
 * is said how far each scene can be played, and what is wrong with it, so that whoever wrote it can put it right.
 */
import { mended, misfits, type Values } from "../algorithms/values";
import { busyWith } from "./deeds";
import { withOwn } from "./own-stages";
import {
	bodyOf,
	drivenBack,
	getUp,
	goThere,
	type Known,
	over,
	wrongWith,
} from "./doable";
import type { Edit } from "./edit";
import {
	opening,
	own,
	placeOf,
	restingPlaces,
	unreached,
	type Registered,
	type Spot,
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
	goingOn,
	insideOf,
	nothing,
	type Standing,
} from "./standing";
import { sittable } from "./seats";
import { RENEW, usedIn } from "./versions";
import { meets, roundOf } from "./passing";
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

/** The sounds and voices that a work names and nobody knows. It can be played all the same, without them. */
function unheard(
	{ cast, scenes, sound }: Work,
	{ sounds, voices }: Registered,
): Fault[] {
	const lost = (
		what: "sound" | "voice",
		all: readonly string[] | undefined,
		of?: string,
		name?: string,
	): Fault[] => {
		if (!all || name === undefined || all.includes(name)) return [];
		if (what === "voice" && own(voices!, name)) return [];
		const wrong = said("missing", [what, name], all);
		return [{ step: 2, ...(of !== undefined && { of }), ...wrong }];
	};
	const speakers =
		voices && Object.keys(voices).filter((name) => !voices[name]!.former);
	const [around, effects, music] = (["around", "effect", "music"] as const).map(
		(kind) =>
			sounds &&
			Object.keys(sounds).filter((name) => sounds[name]!.kind === kind),
	);
	return [
		...lost("voice", speakers, undefined, sound?.told?.name),
		...cast.flatMap(({ id, voice }) =>
			lost("voice", speakers, id, voice?.name),
		),
		...scenes.flatMap(({ id, sound, beats }) => [
			...(sound?.around ?? []).flatMap((it) =>
				lost("sound", around, id, it.sound),
			),
			...lost("sound", music, id, sound?.music?.sound),
			...beats.flatMap(({ events }) =>
				events.flatMap(({ id, sounds = [] }) =>
					sounds.flatMap((it) => lost("sound", effects, id, it.sound)),
				),
			),
		]),
	];
}

/** What is asked of a thing or a spell that is not to be had; the nearest that is would put it right. */
function misasked(
	id: string,
	values: Values = {},
	asked: NonNullable<Work["props"][number]["values"]> = {},
): Fault[] {
	const nearest = mended(values, asked);
	const set = { values: Object.keys(nearest).length ? nearest : null };
	const fix: Edit[] = [{ op: "change", id, set }];
	return misfits(values, asked).map(({ name, given, of, range }) => {
		const wrong = of
			? said("word", [id, name, `${given}`], of)
			: range && (given as number) >= range[0] && (given as number) <= range[1]
				? said("whole", [id, name, `${given}`])
				: range
					? said("range", [id, name, `${given}`, `${range[0]}`, `${range[1]}`])
					: said("missing", ["value", name], Object.keys(values));
		return { step: 2, of: id, ...wrong, fix };
	});
}

/** What is wrong with the stages that a work makes for itself: each has its own name, is like one that takes values, and asks for what is to be had. */
function unmade({ stages: made = {} }: Work, { stages }: Registered): Fault[] {
	const change = (id: string, to: Partial<(typeof made)[string]>): Edit[] => [
		{
			op: "change",
			set: { stages: { ...made, [id]: { ...made[id], ...to } } },
		},
	];
	return Object.entries(made).flatMap(
		([id, { like, values = {} }]): Fault[] => {
			const taken = own(stages, id) && said("twice", [id]);
			if (taken) return [{ step: 2, of: id, ...taken }];
			const plan = own(stages, like);
			if (!plan?.values) {
				const may = Object.keys(stages).filter((it) => stages[it]!.values);
				return [{ step: 2, of: id, ...said("missing", ["stage", like], may) }];
			}
			return misasked(id, plan.values, values).map((fault) => ({
				...fault,
				fix: change(id, { values: mended(plan.values!, values) }),
			}));
		},
	);
}

/** What is wrong with the people and the things themselves, wherever they are. */
function knownIn(work: Work, registered: Registered, faults: Fault[]): Known {
	const { cast, props: things, scenes } = work;
	const { stages, props, spells = {}, people } = withOwn(work, registered);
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
		const wrong = misasked(id, plan.values, asked);
		faults.push(...wrong);
		if (wrong.length) odd.add(id);
	}
	faults.push(...unheard(work, registered), ...unmade(work, registered));
	const marks = new Set(
		scenes.flatMap(({ stage }) => {
			const { marks, places, fixtures, seats } = own(stages, stage) ?? {};
			return Object.keys({ ...marks, ...places, ...fixtures, ...seats });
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
		spells,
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
		bears: (what) => own(props, kinds.get(what)!)?.bears?.(asked.get(what)!),
		sits: sittable(work, props),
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
	/** Whoever and whatever is in it, from the first or only later. */
	const all = [
		...(opening?.at.keys() ?? []),
		...beats.flatMap(({ events }) => events.flatMap(becomes)),
	];
	if (!opening || all.some((it) => known.lost.has(it))) return { id, plays: 0 };
	const before = faults.length;
	const now = copied(opening);
	// (How a scene leaves all has been judged with it.)
	if (scene.begins !== "as-left") badlyPlaced(scene, now, stage, known, faults);
	const begins =
		faults.length === before && !all.some((it) => known.odd.has(it));
	// What is done with a name that nobody has cannot be judged, nor what comes after it.
	const wrong = undoable(
		scene,
		beats.slice(0, unnamed),
		now,
		stage,
		known,
		faults,
	);
	const other = [id, ...all].some((it) => known.others.has(it));
	return {
		id,
		opening,
		...(other && { other }),
		plays: begins && !other ? Math.min(wrong ?? beats.length, unnamed) : 0,
		...(unnamed === beats.length && { end: now }),
	};
}

/** What an event makes of somebody. */
const becomes = (event: Event) => (event.do === "cast" && event.into) || [];
/** Whether it does so, if only it can be cast: by such a spell, and of somebody who is there. */
const isChange = (
	event: Event,
	people: Iterable<string>,
	spells: Known["spells"],
) =>
	event.do === "cast" &&
	event.into !== undefined &&
	own(spells, event.how)?.changes !== undefined &&
	[...people].includes(event.on!);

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
		return last.end && goingOn(last.end);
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
	for (const [what, who] of end?.wears ?? []) {
		if (!comes(what, who)) continue;
		now.wears.set(what, who);
		bring(what, who);
	}
	for (const [what, who] of end?.keeps ?? []) {
		if (!comes(what, who)) continue;
		now.keeps.set(what, who);
		bring(what, who);
	}

	const named = faults.length;
	const all = [...cast, ...things];
	for (const who of Object.keys(begins.at))
		if (!all.includes(who))
			fault(2, said("missing", ["person or thing", who], all));
	const taken = new Set(now.within.values());
	// (What somebody has comes first: something may be in that.)
	const has = ([, where]: [string, string]) => +cast.includes(where);
	const begun = Object.entries(begins.at).sort((a, b) => has(b) - has(a));
	for (const [who, where] of begun) {
		if (lies(who, where)) continue;
		const may = things.filter(
			(it) =>
				at.has(it) &&
				!lost.has(it) &&
				opening(can(it)) &&
				it !== who &&
				!taken.has(it),
		);
		const rest = things.includes(who) ? places : Object.keys(marks);
		if (things.includes(who) && cast.includes(where)) {
			if (lost.has(who)) continue;
			const { wears } = known.plan(who, stage);
			const worn = [...now.wears].find(
				([it, by]) => by === where && known.plan(it, stage).wears === wears,
			);
			const carried = !wears && can(who).includes("pickUp");
			const kept = own(begins.are ?? {}, who) === "kept";
			const held = carried && !kept ? now.holds.get(where) : undefined;
			if (!wears && !carried)
				fault(2, said("cannotWear", [who], [...rest, ...may]));
			else if (!at.has(where)) fault(2, said("away", [where]));
			else if (held !== undefined) fault(3, said("held", [where, held]));
			else if (kept) {
				if (!(known.plan(who, stage).uses ?? []).includes("take-out"))
					fault(3, said("noPocket", [who]));
				now.keeps.set(who, where);
				at.set(who, at.get(where)!);
			} else if (carried) {
				now.holds.set(where, who);
				at.set(who, at.get(where)!);
			} else if (worn) fault(3, said("worn", [where, worn[0]]));
			else {
				now.wears.set(who, where);
				at.set(who, at.get(where)!);
			}
		} else if (!things.includes(where))
			fault(2, said("missing", ["mark", where], [...rest, ...may]));
		// (Nor is anything in it that could be opened itself: one would stand open in the other.)
		else if (!things.includes(who) || (!lost.has(who) && opening(can(who))))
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
		if (state === "kept" && now.keeps.has(what)) continue;
		const opens = !own(fixtures, what) && opening(can(what));
		if (opens && state === "open") {
			now.opened.add(what);
			continue;
		}
		const { states = opens ? ["open"] : [] } = known.plan(what, stage);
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
		bears: new Map(
			things.flatMap((it) => {
				const top = at.has(it) && known.bears(it);
				return top ? [[it, top] as const] : [];
			}),
		),
	};
}
/** Tells of all names that are none, and says in which beat the first of them is: how many beats there are, if none is. */
function misnamed(
	{ beats }: SceneScript,
	stage: StagePlan,
	opening: Standing | undefined,
	{ cast, things, spells }: Known,
	faults: Fault[],
): number {
	/** Those of a list who are in this scene, or all while that cannot be told. */
	const here = (all: string[]) =>
		opening ? all.filter((it) => opening.at.has(it)) : all;
	const [people, about] = [here(cast), here(things)];
	const { streams, shots, fixtures = {} } = stage;
	/** Whoever is a thing from the next beat on, and what they are then. */
	const gone: string[] = [];
	const come: string[] = [];
	const places = restingPlaces(stage);
	const built = Object.keys(fixtures);
	const named = [...places, ...built];
	let first = beats.length;
	for (const [k, { events }] of beats.entries()) {
		for (const who of gone.splice(0)) people.splice(people.indexOf(who), 1);
		about.push(...come.splice(0));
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
					[...people, ...about, ...(event.how === "wash" ? built : [])],
					[...cast, ...things],
				);
			if (event.do === "walk")
				one("mark or thing", event.to, [...named, ...about], things);
			if (event.do === "walk" && event.beside !== undefined)
				one("person", event.beside, people, cast);
			if (event.do === "sit") {
				const all = [...Object.keys(stage.seats ?? {}), ...built, ...about];
				one("seat", event.on, all, [...all, ...things]);
			}
			const at =
				event.do === "look"
					? event.at
					: event.do === "gesture"
						? event.to
						: undefined;
			const seen = event.do === "cast" ? event.on : at;
			if (seen !== undefined)
				one(
					"mark, thing or person",
					seen,
					[...named, ...about, ...people],
					[...cast, ...things],
				);
			if (event.do === "cast") {
				one("spell", event.how, Object.keys(spells));
				const wrong = misasked(
					event.id,
					own(spells, event.how)?.values,
					own(spells, event.how) && event.values,
				);
				faults.push(...wrong);
				if (wrong.length) first = Math.min(first, k);
				const { on, into } = event;
				if (into !== undefined && [...about, ...come].includes(into)) {
					first = Math.min(first, k);
					faults.push({
						step: 2,
						of: event.id,
						...said("hereAlready", [into]),
					});
				} else if (into !== undefined) {
					one("thing", into, things);
					if (isChange(event, people, spells)) {
						come.push(into);
						if (!gone.includes(on!)) gone.push(on!);
					}
				}
			}
			if (event.do === "give") one("person", event.to, people, cast);
			if (event.do === "together") one("person", event.with, people, cast);
			if (event.do === "drift")
				one("stream", event.along, Object.keys(streams));
			if (event.do === "shot") one("shot", event.shot, Object.keys(shots));
		}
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
	const { marks, places = {} } = stage;
	const level = Object.keys({ ...marks, ...places }).filter((name) => {
		const { high, afloat } = placeOf(stage, name)!;
		return !high && !afloat;
	});
	for (const it of known.things) {
		// (Only furniture is meant: nobody carries it, and people sit at it or on it.)
		const at = now.at.get(it);
		if (at === undefined || known.lost.has(it)) continue;
		if (known.can(it).includes("pickUp")) continue;
		if (!known.sits(it, stage) && !now.bears.has(it)) continue;
		if (level.includes(at)) continue;
		faults.push({
			step: 4,
			of: scene.id,
			...said("standsOn", [it, at], level),
		});
	}
	for (const [inner, box] of now.within) {
		// (What somebody brings has been judged where it was put in.)
		if (scene.begins !== "as-left" && !own(scene.begins.at, inner)) continue;
		const [size, room] = [known.room(inner)?.size, known.room(box)?.in];
		if (!size || !room || size.every((much, i) => much <= room[i]!)) continue;
		faults.push({
			step: 3,
			of: scene.id,
			...said("tooLarge", [inner, box, inMetres(size), inMetres(room)]),
		});
	}
	crowded(now, known, scene.id, faults, { stage });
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
		const driven = new Map<string, [Spot, Spot]>();
		const changes = (event: Event) =>
			isChange(event, before.people, known.spells);
		for (const event of events) {
			const taken = busyWith(event, before.wears).find((it) =>
				busy.has(it.join()),
			);
			if (taken) {
				const by = busy.get(taken.join())!;
				const wrong = said("busy", [...taken, by]);
				faults.push({ step: 3, of: event.id, ...wrong });
				if (changes(event)) done(event, stage, before, now);
				continue;
			}
			for (const it of busyWith(event, before.wears))
				busy.set(it.join(), event.id);
			const wrong =
				wrongWith(event, stage, before, known) ??
				alongside(event, events, stage);
			if (wrong) {
				const fix =
					wrong.kind === "sits" || wrong.kind === "lies"
						? getUp(event, scene, beats[k - 1], before)
						: ["apart", "farFrom", "outOfReach"].includes(wrong.kind) &&
							goThere(event, scene, beats[k - 1], stage, before, known);
				faults.push({ of: event.id, ...wrong, ...(fix && { fix }) });
			}
			// What is only out of reach is taken as done, or all that comes after would be found wrong as well. (But nobody
			// is ever where no way leads. And whoever is to be a thing is taken for it, whatever is wrong: it is named later.)
			if ((wrong?.step !== 3 && wrong?.kind !== "noWay") || changes(event))
				done(event, stage, before, now);
			if (event.do === "startle" && event.how === "stagger" && !wrong)
				driven.set(event.who, drivenBack(event.who, stage, before));
			if (event.do !== "walk" || wrong) continue;
			const from = before.at.get(event.who)!;
			const to = goalOf(event, stage, before);
			walks.push({ ...event, ...routeOf(stage, from, to)! });
		}
		blocked(walks, before, known, faults, stage);
		// (Whoever falls in this beat may be down before the others have gone by, and whoever gets up in it may not be up yet.)
		const lying = [before, now].flatMap((then) =>
			[...then.down.keys()].map((it) => [it, bodyOf(it, stage, then)] as const),
		);
		const bodies = new Map(lying);
		for (const { id, who, line } of walks)
			for (const [it, body] of bodies)
				if (it !== who && over(line, body))
					faults.push({ step: 4, of: id, ...said("liesAcross", [it, who]) });
		for (const { id, who, line } of walks)
			for (const [it, way] of driven)
				if (over(line, way))
					faults.push({
						step: 4,
						of: id,
						...said("staggersAcross", [it, who]),
					});
		crowded(now, known, scene.id, faults, { before, events, stage });
		if (faults.length > had) first ??= k;
	}
	return first;
}

/** What keeps somebody from walking beside another. */
function alongside(
	event: Event,
	events: readonly Event[],
	{ narrow }: StagePlan,
) {
	if (event.do !== "walk" || event.beside === undefined) return undefined;
	const { who, beside } = event;
	const goes = events.some(
		(it) =>
			it.do === "walk" &&
			it.who === beside &&
			it.who !== who &&
			it.beside === undefined,
	);
	if (!goes) return { step: 3 as const, ...said("notWalking", [who, beside]) };
	return narrow
		? { step: 4 as const, ...said("noRoomBeside", [who]) }
		: undefined;
}

type Walk = {
	id: string;
	who: string;
	marks: readonly string[];
	line: readonly Spot[];
};
/** Nobody walks through anybody: tells of who stands where another goes past, and where there is no room for it of two who go towards each other and of more who change places all round. */
function blocked(
	walks: readonly Walk[],
	{ at }: Standing,
	{ cast }: Known,
	faults: Fault[],
	{ narrow }: StagePlan,
) {
	for (const [i, walk] of walks.entries()) {
		const fault = (wrong: Said) =>
			faults.push({ step: 4, of: walk.id, ...wrong });
		for (const id of cast) {
			const mark = at.get(id);
			if (
				mark !== undefined &&
				walk.marks.slice(1, -1).includes(mark) &&
				// (Whoever is there already to which they are to go stays.)
				!walks.some(({ who, line }) => who === id && line.length > 1)
			)
				fault(said("inTheWay", [id, mark, walk.who]));
		}
		for (const other of walks.slice(0, i))
			if (narrow && meets(walk, other))
				fault(said("towards", [walk.who, other.who]));
		// (Of a round it is told once, by the last of them.)
		const round = roundOf(walk, walks);
		if (narrow && round.length > 2 && walks.indexOf(round[0]!) === i)
			fault(
				said(
					"round",
					round.map(({ who }) => who),
				),
			);
	}
}

/** In metres, as whoever asked for it reads it. */
const inMetres = (all: readonly number[]) =>
	all.map((much) => much.toFixed(2)).join(" × ");
/** Of two things at one mark, how the one lies on the other: not at all if they are in each other's way, and `wrong` if it is too large for that. */
function borne(
	[one, other]: readonly [string, string],
	{ can, sits, room, lost }: Known,
	stage: StagePlan,
	/** Those that stood there as the scene began: under what somebody turns into nothing comes to lie. */
	bears: Standing["bears"],
): { wrong?: Said } | undefined {
	const [table, on] = bears.has(one) ? [one, other] : [other, one];
	const top = bears.get(table);
	// (Whoever has a chair and a table at one mark means it to stand at that, and not on it.)
	if (!top || lost.has(on) || !can(on).includes("pickUp") || sits(on, stage))
		return undefined;
	const [wide, , deep] = room(on)?.size ?? [0, 0, 0];
	if (wide <= top.wide && deep <= top.deep) return {};
	const [size, most] = [inMetres([wide, deep]), inMetres([top.wide, top.deep])];
	return { wrong: said("overhangs", [on, table, size, most]) };
}
/** A mark has room for one person and one thing, and for another on that if it is a table; a place for one thing: tells of all that are at one with another, but not of those `before`. */
function crowded(
	now: Standing,
	known: Known,
	scene: string,
	faults: Fault[],
	{
		before,
		events,
		stage,
	}: { before?: Standing; events?: readonly Event[]; stage: StagePlan },
) {
	const { cast, things } = known;
	const pairs = (standing: Standing) => {
		const { at, holds, wears, keeps } = standing;
		const held = new Set([
			...holds.values(),
			...wears.keys(),
			...keeps.keys(),
		]);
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
				("what" in event && [id, other].includes(event.what)) ||
				[id, other].includes(`${becomes(event)}`),
		);
		// (What is put down may lie somewhere else that is as near.)
		const at = event?.do === "putDown" && now.at.get(event.who);
		const taken = things.map((it) => now.at.get(it));
		const free = at
			? Object.keys(stage.places ?? {}).filter(
					(it) => placeOf(stage, it)!.by.includes(at) && !taken.includes(it),
				)
			: [];
		const lies = things.includes(id)
			? borne([id, other], known, stage, now.bears)
			: undefined;
		if (lies) {
			const { wrong } = lies;
			if (wrong) faults.push({ step: 3, of: event?.id ?? scene, ...wrong });
			continue;
		}
		const wrong = said(
			"crowded",
			[other, id, mark],
			free.length ? free : undefined,
		);
		faults.push({ step: 4, of: event?.id ?? scene, ...wrong });
	}
}
