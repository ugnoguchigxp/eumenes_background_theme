/** What a fixture opens for itself to go through and nobody to go over, as the lever of a bridge does. */
import { own, type Spot, type StagePlan } from "./registered";
import type { Event } from "./script";
import { routeOf } from "./ways";
import { insideOf, type Standing } from "./standing";
import { type Said, said } from "./wrong";

type Gap = { at: Spot; half: Spot };
const within = ({ at, half }: Gap, [x, z]: Spot) =>
	Math.abs(x - at[0]) <= half[0] && Math.abs(z - at[1]) <= half[1];
/** Whether one comes over it on the way from the one place to the other. */
function crossed({ at, half }: Gap, a: Spot, b: Spot) {
	let [from, to] = [0, 1];
	for (const k of [0, 1] as const) {
		const [far, start] = [b[k] - a[k], a[k] - at[k]];
		if (Math.abs(far) < 1e-9) {
			if (Math.abs(start) > half[k]) return false;
			continue;
		}
		const [p, q] = [(-half[k] - start) / far, (half[k] - start) / far];
		from = Math.max(from, Math.min(p, q));
		to = Math.min(to, Math.max(p, q));
	}
	return from <= to;
}
const over = (gap: Gap, line: readonly Spot[]) =>
	line.some((to, i) => i > 0 && crossed(gap, line[i - 1]!, to));

/** What such a fixture sets going, if it is one. */
export const setsOf = ({ fixtures = {} }: StagePlan, what: string) =>
	own(fixtures, what)?.sets;

/** Who or what is there where it is about to open. */
export function onGap(
	what: string,
	stage: StagePlan,
	now: Standing,
): Said | undefined {
	const { at, people, holds, wears, keeps } = now;
	const sets = setsOf(stage, what);
	if (!sets) return undefined;
	const held = new Set([...holds.values(), ...wears.keys(), ...keeps.keys()]);
	const there = [...at].find(([it, mark]) => {
		const place = stage.marks[mark];
		return (
			place &&
			!place.afloat &&
			!held.has(it) &&
			// (What is in something else goes wherever that does.)
			insideOf(it, now) === undefined &&
			within(sets.gap, people.has(it) ? place.at : place.spot)
		);
	});
	return there && said("onGap", [there[0], what]);
}
/** What is open on somebody's way, or comes to be so while they go. */
export function overGap(
	who: string,
	[from, to]: readonly [string, string],
	stage: StagePlan,
	{ much }: Standing,
	moving: readonly string[] = [],
): Said | undefined {
	const line = routeOf(stage, from, to)?.line ?? [];
	const what = Object.entries(stage.fixtures ?? {}).find(
		([it, { sets }]) =>
			sets &&
			((much.get(it) ?? 0) > 0 || moving.includes(it)) &&
			over(sets.gap, line),
	)?.[0];
	return what === undefined ? undefined : said("overGap", [who, what]);
}
/** What keeps a thing that stands so high out of the water from going under a bridge there. */
export function tooHigh(
	{ what, along }: Extract<Event, { do: "drift" }>,
	high: number,
	stage: StagePlan,
	{ much }: Standing,
	moving: readonly string[] = [],
): Said | undefined {
	const under = own(stage.streams, along)?.under;
	if (!under || high <= under.high) return undefined;
	const { opens } = under;
	if (opens === undefined)
		return said("tooHigh", [what, high.toFixed(1), under.high.toFixed(1)]);
	return (much.get(opens) ?? 0) > 0 && !moving.includes(opens)
		? undefined
		: said("isNot", [opens, "open"]);
}
/** What is opened or shut in these. */
export const movedIn = (events: readonly Event[], stage: StagePlan) =>
	events.flatMap((it) =>
		it.do === "use" && setsOf(stage, it.what) ? [it.what] : [],
	);
