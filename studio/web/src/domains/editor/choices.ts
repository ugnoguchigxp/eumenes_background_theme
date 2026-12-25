/** What there is to choose from in a scene, and what is chosen for people until they say otherwise. */
import {
	check,
	edited,
	insideOf,
	registered,
	type Edit,
	type Event,
	type Judgement,
	type Use,
	type Work,
} from "@shared/play";

type SceneScript = Work["scenes"][number];
type Standing = NonNullable<Judgement["scenes"][number]["opening"]>;
type Id = { id: string };
const ids = (all: readonly Id[]) => all.map(({ id }) => id);

/** The things of a work that can be opened, and may have another in them till then. */
export const boxesIn = ({ props }: Work) =>
	props.filter(({ prop }) => registered.props[prop]?.can.includes("open"));

/** What can be done with each of the things of a work, by their ids. */
const usesIn = ({ props }: Work) =>
	Object.fromEntries(
		props.flatMap(({ id, prop }) => {
			const can = registered.props[prop]?.uses;
			return can ? [[id, can]] : [];
		}),
	) as Record<string, readonly Use[]>;

/** Where all are at a time, as a scene has it that begins so: what somebody has in their hands is laid where they are. */
export function placesIn(now: Standing) {
	const by = new Map([...now.holds].map(([who, what]) => [what, who]));
	return Object.fromEntries(
		[...now.at.keys()].map((it) => [
			it,
			insideOf(it, now) ?? now.at.get(by.get(it) ?? it)!,
		]),
	);
}

/** All names that may stand in a scene's events. */
export function thereIs({ work, scenes }: Judgement, scene: SceneScript) {
	const stage = Object.hasOwn(registered.stages, scene.stage)
		? registered.stages[scene.stage]
		: undefined;
	const opening = scenes.find(({ id }) => id === scene.id)?.opening;
	const here = (all: readonly Id[]) =>
		ids(all).filter((id) => !opening || opening.at.has(id));
	const uses = usesIn(work);
	const things = here(work.props);
	return {
		people: here(work.cast),
		things,
		uses: Object.fromEntries(
			things.flatMap((id) => (uses[id] ? [[id, uses[id]]] : [])),
		),
		boxes: here(boxesIn(work)),
		marks: Object.keys(stage?.marks ?? {}),
		streams: Object.keys(stage?.streams ?? {}),
		shots: Object.keys(stage?.shots ?? {}),
	};
}
export type ThereIs = ReturnType<typeof thereIs>;

/** The first of several with which least is wrong with the work, once what each would have done to it is done. */
export function best<T>(
	work: Work,
	all: readonly T[],
	does: (one: T) => Edit[],
): T | undefined {
	let [found, least]: [T | undefined, number] = [undefined, Infinity];
	for (const one of all) {
		const { work: now } = edited(work, does(one), registered);
		if (!now) continue;
		const wrong = check(now, registered).faults.length;
		if (wrong < least) [found, least] = [one, wrong];
		if (!wrong) break;
	}
	return found;
}

export type Draft = Extract<Edit, { op: "addEvent" }>["event"];
export type Using = Extract<Draft, { do: "use" }>;
/** To whom or to what something can be done, and what it is called if it is done to nobody and nothing: that is no choice for all. */
export function doneTo(
	{ who, what, how }: Pick<Using, "who" | "what" | "how">,
	{ people, things }: Pick<ThereIs, "people" | "things">,
): { of: string[]; none?: string } {
	const others = things.filter((it) => it !== what);
	switch (how) {
		case "show":
			return { of: people.filter((it) => it !== who), none: "客席" };
		case "swing":
			return { of: others, none: "なし" };
		case "cut":
			return { of: others };
		default:
			return { of: [] };
	}
}
/** All that could be done with things: nobody has to have them. */
const usings = (there: ThereIs): Using[] =>
	Object.entries(there.uses).flatMap(([what, uses]) =>
		uses.flatMap((how) =>
			there.people.flatMap((who) => {
				const own = { do: "use", who, what, how } as const;
				const { of, none } = doneTo(own, there);
				const to = of.map((on) => ({ ...own, on }));
				return none || how === "drink" || how === "call" ? [own, ...to] : to;
			}),
		),
	);
/** The same event with another thing or another deed: what it is done to is as before if it can be, and what else suits it if not. */
export function usedElse(
	work: Work,
	event: Extract<Event, { do: "use" }>,
	set: { what: string } | { how: Use },
	there: ThereIs,
): Edit {
	const asked = { ...event, ...set };
	const same = usings(there).filter(
		({ who, what }) => who === asked.who && what === asked.what,
	);
	const how = same.some((it) => it.how === asked.how)
		? asked.how
		: same[0]?.how;
	const all = same
		.filter((it) => it.how === how)
		.sort((a, b) => +(b.on === event.on) - +(a.on === event.on));
	const change = ({ what, how, on }: Using): Edit => ({
		op: "change",
		id: event.id,
		set: { what, how, on: on ?? null },
	});
	return change(best(work, all, (it) => [change(it)]) ?? asked);
}

/** Everything that a deed could be about in the scene. Nothing, if somebody or something is lacking for it. */
export function draftsOf(deed: Event["do"], there: ThereIs): Draft[] {
	const { people, things, boxes, marks, streams, shots } = there;
	const each = <T>(names: readonly string[], make: (name: string) => T[]) =>
		names.flatMap(make);
	switch (deed) {
		case "narrate":
			return [{ do: deed, text: "" }];
		case "say":
			return people.map((who) => ({ do: deed, who, text: "" }));
		case "walk":
			return each(marks, (to) => people.map((who) => ({ do: deed, who, to })));
		case "look":
			return each([...things, ...people, ...marks], (at) =>
				people.flatMap((who) => (who === at ? [] : [{ do: deed, who, at }])),
			);
		case "pickUp":
		case "putDown":
			return each(things, (what) =>
				people.map((who) => ({ do: deed, who, what })),
			);
		case "give":
			return each(things, (what) =>
				each(people, (who) =>
					people.flatMap((to) =>
						to === who ? [] : [{ do: deed, who, what, to }],
					),
				),
			);
		case "open":
			return each(boxes, (what) =>
				people.map((who) => ({ do: deed, who, what })),
			);
		case "use":
			return usings(there);
		case "comeOpen":
			return boxes.map((what) => ({ do: deed, what }));
		case "feel":
			return people.map((who) => ({ do: deed, who, mood: "glad" }));
		case "startle":
			return people.map((who) => ({ do: deed, who, how: "back" }));
		case "drift":
			return each(things, (what) =>
				streams.map((along) => ({ do: deed, what, along })),
			);
		case "shot":
			// (The first of them is what a scene begins with.)
			return [...shots.slice(1), ...shots.slice(0, 1)].map((shot) => ({
				do: deed,
				shot,
			}));
		case "wait":
			return [{ do: deed, long: "usual" }];
	}
}

/** Puts something new into the work, and into the scene that is open, at a mark where it is not in the way. */
export function placing(
	work: Work,
	add: Edit,
	scene: SceneScript | undefined,
): Edit[] {
	const [id] = edited(work, [add], registered).made ?? [];
	if (!scene || scene.begins === "as-left" || id === undefined) return [add];
	const { at } = scene.begins;
	const put = (mark: string): Edit[] => [
		add,
		{
			op: "change",
			id: scene.id,
			set: { begins: { at: { ...at, [id]: mark } } },
		},
	];
	const marks = Object.keys(registered.stages[scene.stage]?.marks ?? {});
	const mark = best(work, marks, put);
	return mark === undefined ? [add] : put(mark);
}
