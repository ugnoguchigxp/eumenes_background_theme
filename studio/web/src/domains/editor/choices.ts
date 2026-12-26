/** What there is to choose from in a scene, and what is chosen for people until they say otherwise. */
import {
	check,
	edited,
	insideOf,
	isBasin,
	needsOn,
	opening,
	registered,
	withOwn,
	type Edit,
	type Event,
	type Judgement,
	type PropPlan,
	type State,
	type Use,
	type Work,
} from "@shared/play";

type SceneScript = Work["scenes"][number];
type Standing = NonNullable<Judgement["scenes"][number]["opening"]>;
type Id = { id: string };
const ids = (all: readonly Id[]) => all.map(({ id }) => id);

/** The things of a work that can be opened, and may have another in them till then. */
const boxesIn = ({ props }: Work) =>
	props.filter(({ prop }) => opening(registered.props[prop]?.can ?? []));
/** Those that this thing may be in: none, if it can be opened itself. */
export const boxesFor = (work: Work, thing: string) => {
	const boxes = boxesIn(work);
	return boxes.some(({ id }) => id === thing) ? [] : boxes;
};

type Kinds = readonly (readonly [id: string, prop: string])[];
type Stages = Pick<Work, "stages">;
/** A stage by its name: one that is registered, or one of the work's own. */
const stageOf = (work: Stages, stage: string) => {
	const { stages } = withOwn(work, registered);
	return Object.hasOwn(stages, stage) ? stages[stage] : undefined;
};
/** What is built into a stage, and what it is. */
const builtInto = (work: Stages, stage: string): Kinds =>
	Object.entries(stageOf(work, stage)?.fixtures ?? {}).map(([id, { prop }]) => [
		id,
		prop,
	]);
/** What can be done with each of these, by their ids. */
const usesOf = (kinds: Kinds) =>
	Object.fromEntries(
		kinds.flatMap(([id, prop]) => {
			const can = registered.props[prop]?.uses;
			return can ? [[id, can]] : [];
		}),
	) as Record<string, readonly Use[]>;
/** The two states of what may stand open as a scene begins, and has no others. */
const shutOrOpen = ["closed", "open"] as const;
/** The two states of each of all in a scene that has them, and which of them it has if nothing is said: a lamp is on at night. */
export const statesIn = (
	work: Work,
	{ stage, time }: Pick<SceneScript, "stage" | "time">,
) =>
	[
		...work.props.map(({ id, prop }) => [id, prop] as const),
		...builtInto(work, stage),
	].flatMap(([id, prop]) => {
		const { can = [], states = opening(can) ? shutOrOpen : undefined } =
			registered.props[prop] ?? {};
		const { on } = stageOf(work, stage)?.fixtures?.[id] ?? {};
		return states
			? [{ id, states, usual: states[on?.includes(time) ? 1 : 0] }]
			: [];
	});
/** Where somebody may stand. */
export const marksOf = (work: Stages, stage: string) =>
	Object.keys(stageOf(work, stage)?.marks ?? {});
/** Where a thing may be put: before a mark, or at a place for things. */
export const putAt = (work: Stages, stage: string) => [
	...marksOf(work, stage),
	...Object.keys(stageOf(work, stage)?.places ?? {}),
];
/** What a scene that begins as things stand at a time has to say, for it is not so by itself. */
export const statesNow = (
	work: Work,
	scene: SceneScript,
	{ much, opened, keeps }: Standing,
): Record<string, State> => ({
	...Object.fromEntries(
		statesIn(work, scene).flatMap(({ id, states, usual }) => {
			const is = states[much.get(id) || opened.has(id) ? 1 : 0];
			return is === usual ? [] : [[id, is]];
		}),
	),
	...Object.fromEntries([...keeps.keys()].map((id) => [id, "kept" as const])),
});

/** How somebody has this thing as a scene begins, in place of a mark: on, or in their hands. Nothing, if nobody can. */
export function hadIn({ props }: Work, thing: string) {
	const kind = props.find(({ id }) => id === thing)?.prop;
	const plan = kind === undefined ? undefined : registered.props[kind];
	if (plan?.wears !== undefined) return "着けている";
	return plan?.can.includes("pickUp") ? "持っている" : undefined;
}

/** Whether this thing goes into a pocket. */
export function goesAway({ props }: Work, thing: string) {
	const kind = props.find(({ id }) => id === thing)?.prop;
	const { uses } = (kind !== undefined && registered.props[kind]) || {};
	return !!uses?.includes("take-out");
}

/** Where all are at a time, as a scene has it that begins so: what somebody has in their hands is laid where they are, and what they have on stays on them. */
export function placesIn(now: Standing) {
	const by = new Map([...now.holds].map(([who, what]) => [what, who]));
	return Object.fromEntries(
		[...now.at.keys()].map((it) => [
			it,
			insideOf(it, now) ??
				now.wears.get(it) ??
				now.keeps.get(it) ??
				now.at.get(by.get(it) ?? it)!,
		]),
	);
}

/** All names that may stand in a scene's events. */
export function thereIs({ work, scenes }: Judgement, scene: SceneScript) {
	const stage = stageOf(work, scene.stage);
	const opening = scenes.find(({ id }) => id === scene.id)?.opening;
	const here = (all: readonly Id[]) =>
		ids(all).filter((id) => !opening || opening.at.has(id));
	const things = here(work.props);
	const kinds = work.props.map(({ id, prop }) => [id, prop] as const);
	const built = builtInto(work, scene.stage);
	const planned = [...kinds.filter(([id]) => things.includes(id)), ...built];
	const those = (are: (plan: PropPlan) => boolean | undefined) =>
		planned.flatMap(([id, prop]) => {
			const plan = registered.props[prop];
			return plan && are(plan) ? [id] : [];
		});
	const possibleSeats = [
		...Object.entries(stage?.fixtures ?? {}).map(([id, fixture]) => ({
			id,
			...fixture,
		})),
		...work.props.filter(({ id }) => things.includes(id)),
	];
	return {
		people: here(work.cast),
		things,
		uses: usesOf(planned),
		/** What is built in; what something can be poured into; what a cloth can wipe; and in what one can wash. */
		built: built.map(([id]) => id),
		fills: those((it) => it.states?.[1] === "full" && !isBasin(it)),
		tops: those(({ wiped }) => wiped),
		basins: those(isBasin),
		/** What is alive and no person, and does things by itself. */
		beasts: those(({ lives }) => lives !== undefined),
		/** Whoever has something to eat in their hands at any time in the scene. */
		feeders: here(work.cast).filter((who) => {
			const foods = those(({ uses }) => uses?.includes("eat"));
			const has = [
				opening?.holds.get(who),
				...scene.beats.flatMap(({ events }) =>
					events.map((it) =>
						(it.do === "pickUp" && it.who === who) ||
						(it.do === "give" && it.to === who)
							? it.what
							: undefined,
					),
				),
			];
			return foods.some((it) => has.includes(it));
		}),
		/** Where all are as it begins. */
		begins: opening?.at,
		places: Object.keys(stage?.places ?? {}),
		seats: [
			...Object.keys(stage?.seats ?? {}),
			...possibleSeats.flatMap(({ id, prop, values }) =>
				registered.props[prop]?.sits?.(values ?? {}) === undefined ? [] : [id],
			),
		],
		boxes: here(boxesIn(work)),
		marks: Object.keys(stage?.marks ?? {}),
		streams: Object.keys(stage?.streams ?? {}),
		shots: Object.keys(stage?.shots ?? {}),
		/** Whether it is told as a film is: a picture is then of somebody, and says how they are seen. */
		film: scene.seen === "as-film",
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
	{
		people,
		things,
		fills,
		tops,
		basins,
	}: Pick<ThereIs, "people" | "things" | "fills" | "tops" | "basins">,
): { of: string[]; none?: string } {
	const others = things.filter((it) => it !== what);
	switch (how) {
		case "show":
			return { of: people.filter((it) => it !== who), none: "客席" };
		case "toast":
		case "aim":
		case "guard":
		case "ready":
		case "slash":
		case "parry":
			return { of: people.filter((it) => it !== who), none: "正面" };
		case "put-on":
			return { of: people.filter((it) => it !== who), none: "自分" };
		case "swing":
			return { of: others, none: "なし" };
		case "cut":
			return { of: others };
		case "pour":
		case "stir":
			return { of: fills.filter((it) => it !== what) };
		case "mend":
		case "dig":
			return { of: others };
		case "write":
			return { of: others, none: "目の前" };
		case "wipe":
			return { of: tops, none: "目の前の台" };
		case "wash":
			// (Hands are washed in what has water; and what is held may be washed in a river, too.)
			return basins.includes(what)
				? { of: [] }
				: { of: basins, none: "目の前の水" };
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
				return none || !needsOn(how) ? [own, ...to] : to;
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

type Casting = Extract<Draft, { do: "cast" }>;
/** Whoever can cast, or nobody, at all that a spell can be cast at; somebody can have it on their palm too. */
const castings = (
	who: string | undefined,
	how: string,
	{ people, things, built, marks }: ThereIs,
): Casting[] => {
	const own = { do: "cast", ...(who !== undefined && { who }), how } as const;
	const at = [...people.filter((it) => it !== who), ...things];
	return [
		...at.map((on) => ({ ...own, on })),
		...(who === undefined ? [] : [own]),
		...[...built, ...marks].map((on) => ({ ...own, on })),
	];
};
/** The same spell, cast by another or by nobody: at what it was cast at if it can be, and at what else suits it if not. */
export function castElse(
	work: Work,
	{ id, how, on }: Extract<Event, { do: "cast" }>,
	who: string | undefined,
	there: ThereIs,
): Edit {
	const change = (on: string | undefined): Edit => ({
		op: "change",
		id,
		set: { who: who ?? null, on: on ?? null },
	});
	const all = castings(who, how, there)
		.map((it) => it.on)
		.sort((a, b) => +(b === on) - +(a === on));
	return change(best(work, all, (it) => [change(it)]) ?? on);
}

/** Everything that a deed could be about in the scene. Nothing, if somebody or something is lacking for it. */
export function draftsOf(deed: Event["do"], there: ThereIs): Draft[] {
	const { people, things, boxes, marks, places, built, streams, shots } = there;
	const each = <T>(names: readonly string[], make: (name: string) => T[]) =>
		names.flatMap(make);
	switch (deed) {
		case "narrate":
			return [{ do: deed, text: "" }];
		case "say":
			return people.map((who) => ({ do: deed, who, text: "" }));
		case "walk":
			return each([...marks, ...places, ...built], (to) =>
				people.map((who) => ({ do: deed, who, to })),
			);
		case "look":
			return each([...things, ...people, ...built, ...marks], (at) =>
				people.flatMap((who) => (who === at ? [] : [{ do: deed, who, at }])),
			);
		case "pickUp":
			return each(things, (what) =>
				people.map((who) => ({ do: deed, who, what })),
			);
		case "putDown":
			// (Right before them, if there is room.)
			return each(things, (what) =>
				people.flatMap((who) => [
					{ do: deed, who, what },
					...places.map((at) => ({ do: deed, who, what, at })),
				]),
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
		case "sit":
			return each(there.seats, (on) =>
				people.map((who) => ({ do: deed, who, on })),
			);
		case "stand":
			return people.map((who) => ({ do: deed, who }));
		case "gesture":
			return people.map((who) => ({ do: deed, who, how: "bow" }));
		case "together":
			return each(people, (who) =>
				people.flatMap((other) =>
					other === who
						? []
						: [{ do: deed, who, with: other, how: "hold-hands" }],
				),
			);
		case "cast": {
			const [how] = Object.keys(registered.spells ?? {});
			return how === undefined
				? []
				: people.flatMap((who) => castings(who, how, there));
		}
		case "drift":
			return each(things, (what) =>
				streams.map((along) => ({ do: deed, what, along })),
			);
		case "act":
			return there.beasts.flatMap((what) =>
				people
					.map((asks): Draft => ({ do: deed, what, how: "tap", times: 3, asks }))
					.concat({ do: deed, what, how: "nod" }),
			);
		case "shot":
			// (The first of them is what a scene begins with.)
			return [...shots.slice(1), ...shots.slice(0, 1)].map((shot) => ({
				do: deed,
				shot,
			}));
		case "light":
			return [
				...people.map((on) => ({
					do: deed,
					how: "spotlight" as const,
					on,
				})),
				{ do: deed, how: "spotlight" as const },
				{ do: deed, how: "off" as const },
			];
		case "wait":
			return [{ do: deed, long: "usual" }];
	}
}

/** Puts something new into the work, and into the scene that is open, where it is not in the way. */
export function placing(
	work: Work,
	add: Edit,
	scene: SceneScript | undefined,
): Edit[] {
	const [id] = edited(work, [add], registered).made ?? [];
	if (!scene || scene.begins === "as-left" || id === undefined) return [add];
	const { at, ...rest } = scene.begins;
	const put = (mark: string): Edit[] => [
		add,
		{
			op: "change",
			id: scene.id,
			set: { begins: { ...rest, at: { ...at, [id]: mark } } },
		},
	];
	const mark = best(
		work,
		add.op === "addProp"
			? putAt(work, scene.stage)
			: marksOf(work, scene.stage),
		put,
	);
	return mark === undefined ? [add] : put(mark);
}

/** A scene is to be seen another way, and so is what is asked of its pictures: what is asked for in a film alone is no more asked for in any other scene, and the other way round. */
export function seenAs(
	{ cast, props }: Pick<Work, "cast" | "props">,
	{ id, begins, beats }: SceneScript,
	seen: SceneScript["seen"],
): Edit[] {
	const film = seen === "as-film";
	const alive = props.filter(
		({ prop }) => registered.props[prop]?.lives !== undefined,
	);
	const taken = ids([...cast, ...alive]);
	const asked = beats.flatMap(({ events }): Edit[] =>
		events.flatMap((event): Edit[] => {
			if (event.do !== "shot") return [];
			const { shot, how, on } = event;
			const change = (set: Record<string, string | null>): Edit[] => [
				{ op: "change", id: event.id, set },
			];
			if (film && on !== undefined) return shot ? change({ shot: null }) : [];
			if (film) return how ? change({ how: null }) : [];
			if (on === undefined) return [];
			// (Of a thing or of a place there is no such picture then: only of whoever is alive.)
			if (!taken.includes(on)) return [{ op: "remove", id: event.id }];
			const only = ["with", "size", "from", "height", "shakes"] as const;
			const none = only.filter((it) => event[it] !== undefined);
			const as = how === undefined || how === "pull-out" ? "push-in" : how;
			return none.length || as !== how
				? change({
						...Object.fromEntries(none.map((it) => [it, null])),
						how: as,
					})
				: [];
		}),
	);
	const { faces, ...others } = begins === "as-left" ? {} : begins;
	const turned = !film && faces !== undefined;
	const set = { seen: seen ?? null, ...(turned && { begins: others }) };
	return [{ op: "change", id, set }, ...asked];
}
