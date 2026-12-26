/** What is wrong with how a picture is asked for (./camera.ts), or with whom somebody is turned to, in a scene that is told as a film is and in any other. */
import type { Fault } from "./check";
import type { Known } from "./doable";
import { own, type StagePlan } from "./registered";
import type { Event, SceneScript } from "./script";
import type { Standing } from "./standing";
import { said, type Said } from "./wrong";

type Shot = Extract<Event, { do: "shot" }>;
type Asked = [
	what: "shot" | "person" | "person or thing",
	name: string,
	may: string[],
	all?: string[],
];

/** What a picture names, each with what it may be. */
export function namedBy(
	{ shot, on, with: other }: Shot,
	film: boolean,
	stage: StagePlan,
	here: { people: string[]; about: string[] },
	{ cast, things, lives }: Pick<Known, "cast" | "things" | "lives">,
): Asked[] {
	const asked: Asked[] = [];
	if (shot !== undefined) asked.push(["shot", shot, Object.keys(stage.shots)]);
	// (Of what is alive a picture may be taken as of anybody; and of anything, or of a place, in a film.)
	const of = (all: string[]) => (film ? all : all.filter(lives));
	const marks = film ? Object.keys(stage.marks) : [];
	const what = film ? "person or thing" : "person";
	for (const it of [on, other])
		if (it !== undefined)
			asked.push([
				what,
				it,
				[...here.people, ...of(here.about), ...marks],
				[...cast, ...of(things), ...marks],
			]);
	return asked;
}

/** What is wrong with a picture that is asked for, besides its names. */
export function misshot(
	event: Event,
	{ seen }: SceneScript,
): (Said & { step: 3 }) | undefined {
	if (event.do !== "shot") return undefined;
	const { shot, how, on, with: other, size, from, height, shakes } = event;
	const near = [other, size, from, height, shakes].some(
		(it) => it !== undefined,
	);
	if (seen === "as-film") {
		// (It is of somebody, or as one of the stage's shots has it.)
		const none = on === undefined;
		if (none ? shot === undefined || near || how : shot !== undefined)
			return { step: 3, ...said("filmSays", []) };
		return undefined;
	}
	if (near || how === "pull-out") return { step: 3, ...said("onlyInFilm", []) };
	if (how === undefined)
		return on !== undefined || shot === undefined
			? { step: 3, ...said("shotSays", []) }
			: undefined;
	// (What only comes nearer may do so to all that a shot of the stage has in it.)
	return on === undefined && !(how === "push-in" && shot !== undefined)
		? { step: 3, ...said("cameraOn", [how]) }
		: undefined;
}

/** What is wrong with whom those who are in a scene are turned to as it begins. */
export function badlyTurned(
	{ id, begins, seen }: SceneScript,
	{ at }: Standing,
	{ marks }: StagePlan,
	{ cast }: Known,
	faults: Fault[],
) {
	if (begins === "as-left" || !begins.faces) return;
	const fault = (wrong: ReturnType<typeof said>) =>
		faults.push({ step: 3, of: id, ...wrong });
	if (seen !== "as-film") fault(said("onlyInFilm", []));
	const people = cast.filter((it) => at.has(it));
	for (const [who, to] of Object.entries(begins.faces)) {
		if (!people.includes(who)) fault(said("away", [who], people));
		else if (who === to || (!at.has(to) && !own(marks, to)))
			fault(
				said(
					"away",
					[to],
					[...at.keys()].filter((it) => it !== who),
				),
			);
	}
}
