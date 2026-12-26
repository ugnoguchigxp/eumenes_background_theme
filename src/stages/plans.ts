import type { StagePlan } from "../play";

/** List the stages without computing every pair of walking routes. Each plan is shared by all works that use it. */
export function plansByName<Name extends string>(
	names: readonly Name[],
	make: (name: Name) => StagePlan,
): Readonly<Record<Name, StagePlan>> {
	const plans = {} as Record<Name, StagePlan>;
	for (const name of names) {
		let plan: StagePlan | undefined;
		Object.defineProperty(plans, name, {
			enumerable: true,
			get: () => (plan ??= make(name)),
		});
	}
	return plans;
}
