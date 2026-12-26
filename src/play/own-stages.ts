/** Stages that a work makes for itself, out of registered ones that take values: its scenes name them as they do the others. */
import { own, type Registered, type StagePlan } from "./registered";
import type { Work } from "./script";

/** Keep getters when adding stages. A spread would plan even the stages no scene uses. */
export function joinedStages(
	...groups: Registered["stages"][]
): Registered["stages"] {
	const descriptors = groups.map((group) =>
		Object.getOwnPropertyDescriptors(group),
	);
	return Object.defineProperties({}, Object.assign({}, ...descriptors));
}

/** What a stage of a scene is made of: one that is registered, and what is asked of it. */
export function madeOf(
	{ stages = {} }: Pick<Work, "stages">,
	name: string,
): { like: string; values?: Readonly<Record<string, number | string>> } {
	const { like, values } = own(stages, name) ?? { like: name };
	return { like, ...(values && { values }) };
}

/** All that is registered, and with it the stages of the work's own. (One that is called as a registered one is told of by ./check.ts, and goes before that here as it does in madeOf.) */
export function withOwn(
	work: Pick<Work, "stages">,
	registered: Registered,
): Registered {
	const names = Object.keys(work.stages ?? {});
	if (!names.length) return registered;
	const made = names.flatMap((name): [string, StagePlan][] => {
		const { like, values = {} } = madeOf(work, name);
		const plan = own(registered.stages, like);
		return plan ? [[name, plan.as?.(values) ?? plan]] : [];
	});
	return {
		...registered,
		stages: joinedStages(registered.stages, Object.fromEntries(made)),
	};
}
