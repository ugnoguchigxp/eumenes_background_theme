/** Two who go along in a wagon (`carries` of a prop): they stand in it, side by side, and it goes with them, always as fast. */
import type { Spot, StagePlan } from "./registered";
import type { Event } from "./script";
import { goalOf, type Standing, wagonOf } from "./standing";
import type { Timetable } from "./timetable";
import { facing, off, routeOf, type Step, walked } from "./ways";
import { said, type Said } from "./wrong";

type Walk = Extract<Event, { do: "walk" }>;
/** Metres that each of the two is from the middle of the wagon. */
const ASIDE = 0.48;
/** Metres from the middle of its way in which nobody may stand: half of it, wheels and all, and half of them. */
const CLEAR = 1.55;
/** It is at its full pace at once, and round a bend: whoever cuts to it sees it go. */
const GOES = { quickening: 60, turning: 6 };

/** So far to the left of a way, and so far on along it. */
const aside = (steps: readonly Step[], left: number, on = 0): Step[] =>
	steps.map((it) => {
		const [[x, z], sin, cos] = [it.at, Math.sin(it.yaw), Math.cos(it.yaw)];
		const at: Spot = [x + left * cos + on * sin, z - left * sin + on * cos];
		return { ...it, at };
	});

/** The middle of the road that it goes along: the marks at its ends are beside that. */
function roadOf(event: Walk, before: Standing, stage: StagePlan) {
	const mark = before.at.get(event.who)!;
	const { line } = routeOf(stage, mark, goalOf(event, stage, before))!;
	return line.length > 3 ? line.slice(1, -1) : line;
}

/**
 * What keeps somebody from going along in the wagon at their mark. That is cut to as it goes and away from again, so
 * that nobody is seen to get in or out: it is the one beat of a scene.
 */
export function unridden(
	event: Event,
	beats: readonly { events: readonly Event[] }[],
	before: Standing,
	stage: StagePlan,
): (Said & { step: 4 }) | undefined {
	const wagon = event.do === "walk" && wagonOf(event.who, before);
	if (!wagon) return undefined;
	const { who, beside } = event;
	const wrong = (...it: Parameters<typeof said>) => ({
		step: 4 as const,
		...said(...it),
	});
	const road = roadOf(event, before, stage);
	// (Who is there already does not go.)
	if (road.length < 2) return undefined;
	if (beside !== undefined) return wrong("leads", [who, wagon.what, beside]);
	const events = beats.flatMap((it) => it.events);
	const along = events.flatMap((it) =>
		it.do === "walk" && it.beside === who ? [it.who] : [],
	);
	const others = events.some(
		(it) => it.do === "walk" && it.who !== who && !along.includes(it.who),
	);
	if (beats.length > 1 || others || before.sits.has(who))
		return wrong("rides", [who, wagon.what]);
	for (const it of before.people) {
		const at = before.at.get(it)!;
		const spot = stage.marks[at]?.at;
		if (it === who || along.includes(it) || !spot) continue;
		if (road.some((from, i) => i && off(spot, road[i - 1]!, from) < CLEAR))
			return wrong("inTheWay", [it, at, who]);
	}
	return undefined;
}

/**
 * Has somebody go along in the wagon that stands at their mark, and that with them; or at the side of whoever does so,
 * who has set out before. When they are there; nothing, if they walk.
 */
export function rides(
	event: Walk,
	from: number,
	before: Standing,
	stage: StagePlan,
	{ people, things }: Timetable,
): number | undefined {
	const own = people.get(event.who)!.moves;
	if (event.beside !== undefined) {
		const lead = people.get(event.beside)!.moves.at(-1);
		if (lead?.act !== "walk" || lead.rides === undefined) return undefined;
		own.push({ ...lead, steps: aside(lead.steps, 2 * ASIDE) });
		return lead.to;
	}
	const wagon = wagonOf(event.who, before);
	if (!wagon) return undefined;
	const { what, speed, ahead } = wagon;
	const line = roadOf(event, before, stage);
	if (line.length < 2) return undefined;
	const way = (i: number) => facing(line[i]!, line[i + 1]!, 0);
	const steps = walked(line, from, way(0), way(line.length - 2), {
		speed,
		...GOES,
	});
	const to = steps.at(-1)!.when;
	const at = aside(steps, -ASIDE);
	own.push({ from, to, act: "walk", steps: at, rides: what });
	things.get(what)!.push({ from, steps: aside(at, 0, ahead), rolls: true });
	return to;
}
