/** Has a show do what whoever watches says (../play/order.ts). */
import { tableAt, type Order, type StagePlan } from "../play";
import { own } from "../play/registered";
import type { Show, Shown } from "./show";

/** How many times as fast as usual. */
const speeds = { slow: 0.5, usual: 1, fast: 1.5 };

/** Whether it could be done; if not, all is as it was. `last` is what is to be seen, on a stage as `plan` says. */
export function obeyed(
	order: Order,
	{ clock, view, tables }: Pick<Show, "clock" | "view" | "tables">,
	{ last, plan }: { last: Shown | undefined; plan: StagePlan | undefined },
	now: number,
): boolean {
	const second = clock.at(now);
	/** Goes there, and on from there. */
	const from = (there: number | undefined) => {
		if (there === undefined) return false;
		clock.to(there, now);
		clock.play(now);
		return true;
	};
	switch (order.do) {
		case "stop":
			clock.stop(now);
			return true;
		case "go":
			clock.play(now);
			// (At the end nothing is left to go on with.)
			return clock.playing(now);
		case "begin":
			return from(tables()[0]?.from);
		case "again":
			return from(
				order.of === undefined
					? beatBefore(second)
					: tables()
							.flatMap(({ scene, from, events }) => [
								{ names: [scene], from },
								...events.map(({ id, beat, from }) => ({
									names: [beat, id],
									from,
								})),
							])
							.find(({ names }) => names.includes(order.of!))?.from,
			);
		case "scene": {
			const all = tables();
			const here = tableAt(all, second);
			const i = here ? all.indexOf(here) : -1;
			// (Who says "the one before" means that. A button goes to this one's own beginning first: `sceneFrom`.)
			return from(all[i + (order.to === "next" ? 1 : -1)]?.from);
		}
		case "view": {
			const shots = Object.keys(plan?.shots ?? {});
			const shot =
				order.shot ??
				shots[(shots.indexOf(last?.shot ?? "") + 1) % (shots.length || 1)];
			if (!plan || shot === undefined || !own(plan.shots, shot)) return false;
			view.choose(shot);
			return true;
		}
		case "leave":
			view.giveBack();
			return true;
		case "speed":
			clock.hasten(speeds[order.pace], now);
			return true;
	}

	/** Where the beat began that is being played, or has just been. */
	function beatBefore(second: number) {
		const all = tables();
		return (
			all.flatMap(({ events }) => events).findLast(({ from }) => from < second)
				?.from ?? all[0]?.from
		);
	}
}
