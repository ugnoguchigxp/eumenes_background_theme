/** What there is to choose from in a scene, and what is chosen for people until they say otherwise. */
import {
	check,
	edited,
	insideOf,
	registered,
	type Edit,
	type Event,
	type Judgement,
	type Work,
} from "@shared/play";

type SceneScript = Work["scenes"][number];
type Standing = NonNullable<Judgement["scenes"][number]["opening"]>;
type Id = { id: string };
const ids = (all: readonly Id[]) => all.map(({ id }) => id);

/** The things of a work that can be opened, and may have another in them till then. */
export const boxesIn = ({ props }: Work) =>
	props.filter(({ prop }) => registered.props[prop]?.can.includes("open"));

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
	return {
		people: here(work.cast),
		things: here(work.props),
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
/** Everything that a deed could be about in the scene. Nothing, if somebody or something is lacking for it. */
export function draftsOf(
	deed: Event["do"],
	{ people, things, boxes, marks, streams, shots }: ThereIs,
): Draft[] {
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
