/** What keeps an event from going with the others of its beat: whom one walks beside, and whom a blow is for. */
import { blowOf } from "./blows";
import { alongIt, bodyOf, wayThere } from "./creatures";
import { type Creature, near, type StagePlan } from "./registered";
import type { Event } from "./script";
import { copied, done, goalOf, type Standing } from "./standing";
import { off } from "./ways";
import { said } from "./wrong";

export function amid(
	event: Event,
	events: readonly Event[],
	stage: StagePlan,
	before: Standing,
	lives: (what: string) => Creature | undefined,
) {
	return (
		alongside(event, events, stage, before) ??
		astray(event, events, before) ??
		trodden(event, events, stage, before, lives)
	);
}

/** Metres that somebody takes round the middle of them, where something large goes by. */
const STANDS = 0.22;
/** What keeps something alive from going its way: that somebody stands there, and does not walk off meanwhile. */
function trodden(
	event: Event,
	events: readonly Event[],
	stage: StagePlan,
	before: Standing,
	lives: (what: string) => Creature | undefined,
) {
	if (event.do !== "act" || event.to === undefined) return undefined;
	const { what, to } = event;
	const is = lives(what)!;
	const after = copied(before);
	done(event, stage, before, after);
	const trunks = alongIt(wayThere(is, what, stage, [before, after])!).map(
		({ x, z, yaw }) => bodyOf(is, { at: [x, z], yaw })[0]!,
	);
	const who = [...before.people].find((it) => {
		if (events.some((other) => other.do === "walk" && other.who === it))
			return false;
		const at = before.at.get(it);
		return (
			at !== undefined &&
			trunks.some(
				({ from, to, wide }) =>
					off(stage.marks[at]!.at, from, to) < wide / 2 + STANDS,
			)
		);
	});
	return who === undefined
		? undefined
		: { step: 4 as const, ...said("inItsWay", [who, what, to]) };
}

/** What keeps somebody from walking beside another. */
function alongside(
	event: Event,
	events: readonly Event[],
	stage: StagePlan,
	before: Standing,
) {
	if (event.do !== "walk" || event.beside === undefined) return undefined;
	const { who, beside } = event;
	const mate = events.find(
		(it): it is typeof event =>
			it.do === "walk" &&
			it.who === beside &&
			it.who !== who &&
			it.beside === undefined,
	);
	if (!mate) return { step: 3 as const, ...said("notWalking", [who, beside]) };
	if (stage.narrow) return { step: 4 as const, ...said("noRoomBeside", [who]) };
	// (They go the other's way: from next to them to next to where they go.)
	const from = [before.at.get(who)!, before.at.get(beside)!] as const;
	const to = [
		goalOf(event, stage, before),
		goalOf(mate, stage, before),
	] as const;
	for (const [own, other] of [from, to])
		if (!near(stage, own, other))
			return {
				step: 4 as const,
				...said("farBeside", [who, beside, own, other]),
			};
	return undefined;
}

/** What keeps a blow from whoever it is for: that they walk off meanwhile. */
function astray(event: Event, events: readonly Event[], before: Standing) {
	const blow = blowOf(event, before.people);
	return blow && events.some((it) => it.do === "walk" && it.who === blow.to)
		? { step: 3 as const, ...said("walksOff", [blow.who, blow.to]) }
		: undefined;
}
