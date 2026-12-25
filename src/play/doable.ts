/** Whether something can be done as things stand, and got to: the third and the fourth step of ./check.ts, of one event. */
import { aboutThings, needsOn, ON, WORKS } from "./deeds";
import type { Edit } from "./edit";
import {
	near,
	own,
	placeOf,
	type Deed,
	type PropPlan,
	type Registered,
	type StagePlan,
} from "./registered";
import type { Beat, Event, SceneScript } from "./script";
import { goalOf, shutIn, whereOf, type Standing } from "./standing";
import { routeOf } from "./ways";
import { said, type Said } from "./wrong";

/** What has been found out of a work and of all that it names. */
export type Known = {
	stages: Registered["stages"];
	cast: string[];
	things: string[];
	can(what: string): readonly Deed[];
	/** Things that have no wrong way round. */
	alike: readonly string[];
	seenInto: readonly string[];
	/** What a thing of the work, or of the stage, is. */
	plan(what: string, stage: StagePlan): PropPlan;
	/** How large a thing is and what it has room for, if that is known. */
	room(what: string): ReturnType<NonNullable<PropPlan["room"]>> | undefined;
	/** Things that nobody knows how to make: where one is, nothing can be shown. */
	lost: Set<string>;
	/** Whoever and whatever is wanted otherwise than they can be had: where one is, nothing is played. */
	odd: Set<string>;
	/** Scenes, people and things that were made with another version than there is. */
	others: Set<string>;
};
type Wrong = Said & { step: 3 | 4 };
const three = (wrong: Said): Wrong => ({ step: 3, ...wrong });
const four = (wrong: Said): Wrong => ({ step: 4, ...wrong });

/** What keeps a thing from anybody else: that somebody has it in their hands. */
const heldBy = (what: string, { holds }: Standing) => {
	const holder = [...holds].find(([, held]) => held === what)?.[0];
	return holder && three(said("held", [holder, what]));
};
/** Whether somebody gets to a thing from the mark where they are. */
function reaches(who: string, what: string, stage: StagePlan, now: Standing) {
	const { by } = whereOf(what, stage, now);
	const here = now.at.get(who)!;
	if (by.includes(here)) return undefined;
	const there = now.at.get(what) ?? what;
	// (Of what lies before a mark that is said with it.)
	const from = own(stage.marks, there) ? undefined : by;
	return four(said("apart", [who, here, what, there], from));
}
const floats = (what: string, stage: StagePlan, now: Standing) =>
	whereOf(what, stage, now).afloat
		? three(said("floating", [what, now.at.get(what)!]))
		: undefined;

/** What is wrong with an event as things stand when its beat begins, if anything. */
export function wrongWith(
	event: Event,
	stage: StagePlan,
	now: Standing,
	known: Known,
): Wrong | undefined {
	const { at, holds, opened } = now;
	for (const it of aboutThings(event)) {
		const box = shutIn(it, now);
		if (box !== undefined) return three(said("shutIn", [it, box]));
	}
	if (event.do !== "use" && "what" in event) {
		// (Whatever can be picked up can be given.)
		const { do: deed, what } = event;
		const has =
			deed === "give" ? "pickUp" : deed === "comeOpen" ? "open" : deed;
		const can = known.can(what);
		if (!can.includes(has)) return three(said("cannot", [what, deed], can));
		if (opened.has(what)) return three(said("openAlready", [what]));
	}
	switch (event.do) {
		case "narrate":
		case "say":
			return event.text.trim() ? undefined : three(said("unwritten", []));
		case "walk": {
			const held = heldBy(event.to, now);
			if (held) return held;
			const from = at.get(event.who)!;
			const to = goalOf(event, stage, now);
			return routeOf(stage, from, to)
				? undefined
				: four(said("noWay", [from, to]));
		}
		case "look":
			return event.at === event.who
				? three(said("oneself", ["look"]))
				: undefined;
		case "startle": {
			// (Who falls has their hands behind them, and nowhere to leave a thing.)
			const held = event.how === "down" && holds.get(event.who);
			return held ? three(said("held", [event.who, held])) : undefined;
		}
		case "drift": {
			const { from } = own(stage.streams, event.along)!;
			const there = at.get(event.what)!;
			return (
				heldBy(event.what, now) ||
				(there === from
					? undefined
					: four(said("notThere", [event.what, there, from])))
			);
		}
		case "pickUp":
		case "open":
		case "comeOpen": {
			const { who, what } = event;
			const held = who !== undefined && holds.get(who);
			if (held) return three(said("held", [who, held]));
			return (
				heldBy(what, now) ||
				(event.do !== "pickUp" && floats(what, stage, now)) ||
				(who === undefined ? undefined : reaches(who, what, stage, now))
			);
		}
		case "putDown": {
			const { who, what, at: place } = event;
			if (holds.get(who) !== what) return three(said("notHeld", [who, what]));
			if (place === undefined) return undefined;
			const { by } = placeOf(stage, place)!;
			const here = at.get(who)!;
			return by.includes(here)
				? undefined
				: four(said("farFrom", [who, here, place], by));
		}
		case "use":
			return misused(event, stage, now, known);
		case "give": {
			const { who, what, to } = event;
			if (who === to) return three(said("oneself", ["give"]));
			if (holds.get(who) !== what) return three(said("notHeld", [who, what]));
			if (holds.has(to)) return three(said("held", [to, holds.get(to)!]));
			const [here, there] = [at.get(who)!, at.get(to)!];
			return near(stage, here, there)
				? undefined
				: four(said("outOfReach", [who, here, to, there]));
		}
		default:
			return undefined;
	}
}

/** What is wrong with what is done with a thing. */
function misused(
	event: Extract<Event, { do: "use" }>,
	stage: StagePlan,
	now: Standing,
	known: Known,
): Wrong | undefined {
	const { who, what, how, on } = event;
	const { plan, things } = known;
	const { uses = [], states } = plan(what, stage);
	const { holds, opened, much } = now;
	if (!uses.includes(how)) return three(said("cannot", [what, how], uses));
	const wants = ON[how];
	if (on === undefined ? needsOn(how) : !wants)
		return three(said("onWhat", [how, wants ?? ""]));
	const to = WORKS[how];
	if (to !== undefined) {
		const held = holds.get(who);
		if (held !== undefined && plan(held, stage).hand !== "one")
			return three(said("handsFull", [who, held]));
		return (
			heldBy(what, now) ||
			(Math.sign(much.get(what) ?? 0) === to
				? three(said("already", [what, states![to]]))
				: reaches(who, what, stage, now))
		);
	}
	if (holds.get(who) !== what) return three(said("notHeld", [who, what]));
	if (on === undefined) return undefined;
	if (wants !== (things.includes(on) ? "thing" : "person"))
		return three(said("onWhat", [how, wants!]));
	if (on === who) return three(said("oneself", ["show"]));
	if (wants === "person") return undefined;
	const held = heldBy(on, now);
	if (held) return held;
	if (opened.has(on)) return three(said("openAlready", [on]));
	if (how === "pour") {
		if (!plan(on, stage).states?.includes("full"))
			return three(said("state", [on, "full"]));
		if (much.get(on) === 1) return three(said("already", [on, "full"]));
	}
	return floats(on, stage, now) ?? reaches(who, on, stage, now);
}

/** Whoever is to pick something up, to open it or to give it away goes there first, where nothing is against it. */
export function goThere(
	event: Event,
	{ id }: SceneScript,
	last: Beat | undefined,
	stage: StagePlan,
	now: Standing,
): Edit[] | undefined {
	const goals = goalsOf(event, stage, now);
	if (!goals || !("who" in event) || event.who === undefined) return;
	const { at, people } = now;
	const { who } = event;
	const to = goals.find(
		(goal) =>
			![...people].some((it) => at.get(it) === goal) &&
			routeOf(stage, at.get(who)!, goal),
	);
	if (to === undefined) return;
	const walk = { do: "walk" as const, who, to };
	const place = last ? { after: last.id } : ("first" as const);
	return [{ op: "addBeat", to: id, beat: { events: [walk] }, place }];
}
/** The marks from which it can be done. */
function goalsOf(
	event: Event,
	stage: StagePlan,
	now: Standing,
): readonly string[] | undefined {
	switch (event.do) {
		case "pickUp":
		case "open":
		case "comeOpen":
			return whereOf(event.what, stage, now).by;
		case "putDown":
			return event.at === undefined ? undefined : placeOf(stage, event.at)!.by;
		case "give":
			return Object.keys(stage.marks).filter((it) =>
				near(stage, it, now.at.get(event.to)!),
			);
		case "use":
			return whereOf(event.on ?? event.what, stage, now).by;
		default:
			return undefined;
	}
}
