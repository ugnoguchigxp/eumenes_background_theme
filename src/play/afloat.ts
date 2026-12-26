/** What floats and is in the way of something else that does. */
import { own, type Spot, type StagePlan } from "./registered";
import type { Event } from "./script";
import type { Standing } from "./standing";
import { apart, gap, off } from "./ways";
import { type Said, said } from "./wrong";

type Drift = Extract<Event, { do: "drift" }>;
/** Metres that a thing is wide and long, if that is known. */
type SizeOf = (what: string) => readonly number[] | undefined;
/** Half of what two things take up between them: of how long they are, or of how wide. */
function half(
	all: readonly [string, string],
	of: "long" | "wide",
	size: SizeOf,
) {
	const much = all.map((it) => {
		const [x, , z] = size(it) ?? [1, 1, 1];
		return of === "long" ? Math.max(x!, z!) : Math.min(x!, z!);
	});
	return (much[0]! + much[1]!) / 2;
}

/** All that floats where one sees it, and where. */
function floating(
	{ marks }: StagePlan,
	{ at, people, holds, wears, keeps }: Standing,
): { what: string; mark: string; spot: Spot }[] {
	const held = new Set([...holds.values(), ...wears.keys(), ...keeps.keys()]);
	return [...at].flatMap(([what, mark]) => {
		const place = own(marks, mark);
		// (Whoever stands at such a place does not: it lies before them.)
		return place?.afloat &&
			!place.unseen &&
			!held.has(what) &&
			!people.has(what)
			? [{ what, mark, spot: place.spot }]
			: [];
	});
}
/** Two that lie one in the other, though at two marks. (Of two at one mark is told as of any others.) */
export function afoul(stage: StagePlan, now: Standing, size: SizeOf): Said[] {
	const all = floating(stage, now);
	return all.flatMap((one, i) =>
		all
			.slice(0, i)
			.filter(
				({ what, mark, spot }) =>
					mark !== one.mark &&
					gap(spot, one.spot) < half([what, one.what], "long", size),
			)
			.map(({ what }) => said("afoul", [what, one.what])),
	);
}
const lineOf = (
	{ marks, streams }: StagePlan,
	{ along }: Drift,
): readonly Spot[] => {
	const { from, by = [], to } = own(streams, along)!;
	return [marks[from]!.spot, ...by, marks[to]!.spot];
};
const straights = (line: readonly Spot[]) =>
	line.slice(1).map((to, i) => [line[i]!, to] as const);
/** Whom it would run into as it drifts: what lies on its way, or drifts there in the same beat. */
export function runsInto(
	event: Drift,
	events: readonly Event[],
	stage: StagePlan,
	before: Standing,
	size: SizeOf,
): Said | undefined {
	const { what } = event;
	const way = straights(lineOf(stage, event));
	const others = events.filter(
		(it): it is Drift => it.do === "drift" && it.what !== what,
	);
	const meets = others.find((it) =>
		straights(lineOf(stage, it)).some((one) =>
			way.some((own) => apart(one, own) < half([what, it.what], "wide", size)),
		),
	);
	if (meets) return said("afoul", [what, meets.what]);
	const [begins] = way[0]!;
	const { from, to } = own(stage.streams, event.along)!;
	const lies = floating(stage, before).find((it) => {
		// (What lies at the very place that it comes to or from is told of as what is at one mark.)
		if (it.what === what || [from, to].includes(it.mark)) return false;
		const near = half([what, it.what], "long", size);
		// (Of what lies in it from the beginning has been told.)
		return (
			gap(it.spot, begins) >= near &&
			way.some((one) => off(it.spot, ...one) < near)
		);
	});
	return lies && said("afoul", [what, lies.what]);
}
