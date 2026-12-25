/**
 * Which versions of the registered parts a work was made with. A part has another version when works that were made
 * with it would look or go otherwise. Such a work is not played with what it was not made with, until somebody who
 * knows of it has said so.
 */
import type { Edit } from "./edit";
import { madeOf, withOwn } from "./own-stages";
import { own, type Registered } from "./registered";
import type { Work } from "./script";

type Used = {
	what: "stage" | "prop" | "spell" | "people";
	/** What it is registered as; whoever makes the people has no name. */
	name: string;
	/** What of the work uses it, by its id. */
	of: string;
	/** The version that the work was made with, if that is known, and the one that there is. */
	had: number | undefined;
	here: number | undefined;
};

/** Every use that a work makes of something registered. */
export function usedIn(work: Work, registered: Registered): Used[] {
	const { cast, props: things, scenes, madeWith } = work;
	const { props, spells = {}, people } = registered;
	const { stages } = withOwn(work, registered);
	const of = (
		what: "stage" | "prop" | "spell",
		id: string,
		name: string,
		had: Readonly<Record<string, number>> = {},
		here: Readonly<Record<string, { version: number }>>,
	) => ({
		what,
		name,
		of: id,
		had: own(had, name),
		here: own(here, name)?.version,
	});
	return [
		...scenes.map(({ id, stage }) =>
			of(
				"stage",
				id,
				madeOf(work, stage).like,
				madeWith?.stages,
				registered.stages,
			),
		),
		...things.map(({ id, prop }) =>
			of("prop", id, prop, madeWith?.props, props),
		),
		// (What is built into its stages is used by the scenes.)
		...scenes.flatMap(({ id, stage }) =>
			Object.values(own(stages, stage)?.fixtures ?? {}).map(({ prop }) =>
				of("prop", id, prop, madeWith?.props, props),
			),
		),
		// (And so is what is cast in them.)
		...scenes.flatMap(({ id, beats }) =>
			beats.flatMap(({ events }) =>
				events.flatMap((it) =>
					it.do === "cast"
						? [of("spell", id, it.how, madeWith?.spells, spells)]
						: [],
				),
			),
		),
		...cast.map(({ id }) => ({
			what: "people" as const,
			name: "",
			of: id,
			had: madeWith?.people,
			here: people?.version,
		})),
	];
}

/** The work with the version of all that it uses: what is new in it has the one that there is now, the rest keeps its own. */
export function recorded(work: Work, registered: Registered): Work {
	const { madeWith: _, ...rest } = work;
	const now: NonNullable<Work["madeWith"]> = { stages: {}, props: {} };
	let any = false;
	for (const { what, name, had, here } of usedIn(work, registered)) {
		const version = had ?? here;
		if (version === undefined) continue;
		any = true;
		if (what === "people") now.people = version;
		else if (what === "spell") (now.spells ??= {})[name] = version;
		else now[what === "stage" ? "stages" : "props"][name] = version;
	}
	return any ? { ...rest, madeWith: now } : rest;
}

/** Has a work made with what there is now: what is forgotten is recorded anew. */
export const RENEW: Edit[] = [{ op: "change", set: { madeWith: null } }];
