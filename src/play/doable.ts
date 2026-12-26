/** Whether something can be done as things stand, and got to: the third and the fourth step of ./check.ts, of one event. */
import {
	aboutThings,
	needsOn,
	ON,
	UPRIGHT,
	wearerOf,
	WORKS,
	WORN,
} from "./deeds";
import { blowOf } from "./blows";
import { bearerOf, between } from "./casting";
import { archery } from "./archery";
import { isBasin } from "./chores";
import { wayThere } from "./creatures";
import { suits } from "./digging";
import type { Edit } from "./edit";
import { fallsTo, staggersTo } from "./falling";
import { onGap, overGap, tooHigh } from "./gaps";
import { GESTURES } from "./gestures";
import { fitsPocket, pockets } from "./pocketing";
import {
	near,
	own,
	placeOf,
	type Creature,
	type Deed,
	type PropPlan,
	type Registered,
	type Spot,
	type StagePlan,
	type Tabletop,
} from "./registered";
import {
	isDown,
	isStart,
	staysUp,
	type Beat,
	type Event,
	type Lies,
	type SceneScript,
} from "./script";
import {
	copied,
	done,
	goalOf,
	goneWith,
	restOf,
	shutIn,
	whereOf,
	type Standing,
} from "./standing";
import { handy, seatOf, seatsIn, type sittable } from "./seats";
import { apart, off, routeOf } from "./ways";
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
	/** Things that stand behind whoever is at the same mark. */
	backs: readonly string[];
	/** How a thing is built that is alive; nothing, if it is not. */
	lives(what: string): Creature | undefined;
	/** What a thing of the work, or of the stage, is. */
	plan(what: string, stage: StagePlan): PropPlan;
	spells: NonNullable<Registered["spells"]>;
	/** How large a thing is and what it has room for, if that is known. */
	room(what: string): ReturnType<NonNullable<PropPlan["room"]>> | undefined;
	/** What may lie on a thing, if anything may. */
	bears(what: string): Tabletop | undefined;
	/** Metres that a thing stands out of the water as it floats. */
	rises(what: string): number;
	/** Where one sits on a thing, if one can. */
	sits: ReturnType<typeof sittable>;
	/** People who are several times as large as others. */
	large: ReadonlySet<string>;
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

/** What keeps a thing from anybody else: that somebody has it in their hands, or on. */
const heldBy = (what: string, { holds, wears, keeps }: Standing) => {
	const holder = [...holds].find(([, held]) => held === what)?.[0];
	if (holder) return three(said("held", [holder, what]));
	const keeper = keeps.get(what);
	if (keeper) return three(said("kept", [keeper, what]));
	const wearer = wears.get(what);
	return wearer && three(said("worn", [wearer, what]));
};
/** All who do something in an event, or have something done to them: whoever lies flat on the ground does neither, but that they may speak. */
const doers = (event: Event, { people, wears }: Standing) =>
	[
		"who" in event && event.do !== "say" ? event.who : undefined,
		event.do === "give" ? event.to : undefined,
		event.do === "together" ? event.with : undefined,
		event.do === "act" ? event.asks : undefined,
		...(event.do === "use" ? [event.on, wearerOf(event, wears)] : []),
	].filter((it) => it !== undefined && people.has(it)) as string[];
/**
 * Whether somebody is too large for an event. What lies about, seats and other people are not made for whoever is
 * several times as large; what they have in their hands is as large as they are, and with that alone they do what they like.
 */
const tooLarge = (event: Event, now: Standing, { large }: Known) => {
	const hands =
		["pickUp", "putDown", "open", "give", "sit", "together"].includes(
			event.do,
		) ||
		(event.do === "use" &&
			(event.on !== undefined || now.holds.get(event.who) !== event.what));
	return hands ? doers(event, now).find((it) => large.has(it)) : undefined;
};
/** Metres that whoever falls flat takes to either side of them. */
const WIDE = 0.45;
/** Where somebody lies, or comes to lie who falls so: from their feet to their head. */
export function bodyOf(
	who: string,
	{ marks }: StagePlan,
	{ at, sits, down }: Standing,
	how = down.get(who)!,
): [Spot, Spot] {
	const mark = marks[at.get(who)!]!;
	return [mark.at, fallsTo(mark, how, sits.has(who))];
}
type Body = ReturnType<typeof bodyOf>;
/** Whether a way leads over whoever lies there, or falls there. */
export const over = (line: readonly Spot[], body: Body) =>
	line.some((to, i) => apart([line[i - 1] ?? to, to], body) < WIDE);
/** Whether a place is where somebody comes to lie. */
const onto = (place: Spot, body: Body) => off(place, ...body) < WIDE;
/** What keeps somebody from falling so where they are: on their back, or on their face, or over with what they sit on. */
/** What stands behind whoever is at some mark, just where somebody comes to lie or to go. */
const backsOn = (body: Body, stage: StagePlan, now: Standing) =>
	[...now.backs].find((it) => onto(whereOf(it, stage, now).at, body));
function tight(who: string, how: Lies, stage: StagePlan, now: Standing) {
	const { marks, fixtures = {} } = stage;
	const { at, people, sits, holds, wears, keeps } = now;
	const here = at.get(who)!;
	const on = sits.get(who);
	const ahead = how === "prone" || on !== undefined;
	const mark = marks[here]!;
	if (how === "prone" && !mark.open)
		return four(said("noRoomAhead", [who, here]));
	if (!ahead && mark.tight) return four(said("noRoom", [who, here]));
	const body = bodyOf(who, stage, now, how);
	const other = [...people].find(
		(it) => it !== who && onto(marks[at.get(it)!]!.at, body),
	);
	if (other !== undefined) return four(said("fallsOn", [who, other]));
	const back = backsOn(body, stage, now);
	if (back !== undefined) return four(said("fallsOn", [who, back]));
	if (!ahead) return undefined;
	const held = [...holds.values(), ...wears.keys(), ...keeps.keys()];
	const thing =
		[...at.keys()].find(
			(it) =>
				it !== on &&
				!people.has(it) &&
				!held.includes(it) &&
				onto(whereOf(it, stage, now).at, body),
		) ?? Object.keys(fixtures).find((it) => onto(fixtures[it]!.at, body));
	return thing === undefined ? undefined : four(said("fallsOn", [who, thing]));
}
/** The way that somebody is driven back who staggers where they are. */
export const drivenBack = (
	who: string,
	{ marks }: StagePlan,
	{ at }: Standing,
): Body => {
	const mark = marks[at.get(who)!]!;
	return [mark.at, staggersTo(mark)];
};
/** What keeps somebody from being driven two steps back from where they are. */
function hemmed(who: string, stage: StagePlan, now: Standing) {
	const { at, people, down } = now;
	const here = at.get(who)!;
	if (stage.marks[here]!.tight) return four(said("noRoom", [who, here]));
	const way = drivenBack(who, stage, now);
	const other =
		[...people].find(
			(it) =>
				it !== who &&
				(down.has(it)
					? over(way, bodyOf(it, stage, now))
					: onto(stage.marks[at.get(it)!]!.at, way)),
		) ?? backsOn(way, stage, now);
	return other === undefined
		? undefined
		: four(said("staggersInto", [who, other]));
}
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
/** What there is on a bridge that is to be opened. */
const filled = (...asked: Parameters<typeof onGap>) => {
	const there = onGap(...asked);
	return there && four(there);
};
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
	const { at, holds, opened, down } = now;
	const gone = aboutThings(event).find((it) => goneWith(it, now));
	if (gone !== undefined) return three(said("away", [gone]));
	// (But for getting up again.)
	const lies =
		event.do === "stand"
			? undefined
			: doers(event, now).find((it) => down.has(it));
	if (lies !== undefined) return three(said("lies", [lies]));
	const giant = tooLarge(event, now, known);
	if (giant !== undefined) return three(said("isGiant", [giant]));
	const sat = stuck(event, stage, now, known);
	if (sat) return sat;
	const missed = beyond(event, stage, now);
	if (missed) return missed;
	for (const it of aboutThings(event)) {
		const box = shutIn(it, now);
		if (box !== undefined) return three(said("shutIn", [it, box]));
		const keeper = now.keeps.get(it);
		if (
			keeper !== undefined &&
			!(event.do === "use" && event.how === "take-out")
		)
			return three(said("kept", [keeper, it]));
		// (It may be looked at.)
		if (now.toppled.has(it) && event.do !== "look" && event.do !== "gesture")
			return three(said("toppled", [it]));
	}
	if (event.do !== "act" && "what" in event && known.lives(event.what))
		return three(said("alive", [event.what]));
	if (event.do !== "use" && event.do !== "act" && "what" in event) {
		// (Whatever can be picked up can be given.)
		const { do: deed, what } = event;
		const can = known.can(what);
		// (What opens by itself alone has nobody before it who was about to open it.)
		const alone = deed === "comeOpen" && event.who === undefined;
		const has =
			deed === "give"
				? "pickUp"
				: deed === "comeOpen" && !(alone && can.includes(deed))
					? "open"
					: deed;
		// (Nobody's hands open what comes off once it has been struck.)
		if (
			deed === "comeOpen" &&
			!alone &&
			can.includes(deed) &&
			!can.includes(has)
		)
			return three(said("byItself", [what]));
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
			const full = event.pace === "run" ? holds.get(event.who) : undefined;
			if (full !== undefined && known.plan(full, stage).hand !== "one")
				return three(said("handsFull", [event.who, full]));
			const from = at.get(event.who)!;
			const to = goalOf(event, stage, now);
			if (!routeOf(stage, from, to)) return four(said("noWay", [from, to]));
			const open = overGap(event.who, [from, to], stage, now);
			if (open) return four(open);
			const lying = [...down.keys()].find((it) =>
				onto(stage.marks[to]!.at, bodyOf(it, stage, now)),
			);
			return lying === undefined
				? undefined
				: four(said("liesAt", [lying, to]));
		}
		case "sit":
			return unseated(event, stage, now, known);
		case "stand":
			return now.sits.has(event.who) || down.has(event.who)
				? undefined
				: three(said("stands", [event.who]));
		case "act":
			return unasked(event, stage, now, known);
		case "look":
			return event.at === event.who
				? three(said("oneself", ["look"]))
				: undefined;
		case "startle": {
			// (Who falls has their hands behind them, and nowhere to leave a thing.)
			const held = !staysUp(event.how) && holds.get(event.who);
			if (held) return three(said("held", [event.who, held]));
			if (event.how === "stagger") return hemmed(event.who, stage, now);
			return isDown(event.how)
				? tight(event.who, event.how, stage, now)
				: undefined;
		}
		case "gesture":
			return ungestured(event, stage, now, known);
		case "cast": {
			const { who, on, into } = event;
			const wrong =
				into === undefined ? undefined : unchanged(event, now, known);
			if (wrong) return wrong;
			if (who === undefined)
				return on === undefined ? three(said("castAtNothing", [])) : undefined;
			if (on !== undefined && (on === who || bearerOf(on, now) === who))
				return three(said("oneself", ["cast"]));
			const held = holds.get(who);
			if (held !== undefined && known.plan(held, stage).hand !== "one")
				return three(said("handsFull", [who, held]));
			const other = on === undefined ? undefined : between(who, on, stage, now);
			return other === undefined
				? undefined
				: three(said("castThrough", [other, at.get(other)!, who]));
		}
		case "drift": {
			const { from } = own(stage.streams, event.along)!;
			const there = at.get(event.what)!;
			const high = tooHigh(event, known.rises(event.what), stage, now);
			return (
				heldBy(event.what, now) ||
				(there === from
					? high && three(high)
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
		case "light":
			return (event.how === "off" || event.how === "auto") &&
				event.on !== undefined
				? three(said("lightOn", [event.how]))
				: undefined;
		case "together": {
			const { who, with: other } = event;
			if (who === other) return three(said("oneself", ["together"]));
			for (const it of [who, other]) {
				const held = holds.get(it);
				if (held !== undefined) return three(said("held", [it, held]));
			}
			const [here, there] = [at.get(who)!, at.get(other)!];
			return near(stage, here, there)
				? undefined
				: four(said("outOfReach", [who, here, other, there]));
		}
		default:
			return undefined;
	}
}

/** What keeps a blow from whoever it is for: that they lie there already, or are too far off. */
function beyond(
	event: Event,
	stage: StagePlan,
	{ people, at, down }: Standing,
): Wrong | undefined {
	const blow = blowOf(event, people);
	if (!blow || blow.who === blow.to) return undefined;
	const { who, to } = blow;
	if (down.has(to)) return three(said("lies", [to]));
	const [here, there] = [at.get(who)!, at.get(to)!];
	return near(stage, here, there)
		? undefined
		: four(said("outOfReach", [who, here, to, there]));
}

/** What nobody does who sits, and nobody does with what another sits on: says who that is. */
function stuck(
	event: Event,
	stage: StagePlan,
	now: Standing,
	known: Known,
): Wrong | undefined {
	const { sits } = now;
	const drives = event.do === "use" && event.how === "drive";
	const seated = [...sits].find(
		([, on]) =>
			!drives &&
			on === (event.do === "sit" ? event.on : "what" in event && event.what),
	);
	const bound =
		event.do === "sit" ||
		event.do === "open" ||
		event.do === "comeOpen" ||
		event.do === "together" ||
		(event.do === "startle" && !slides(event)) ||
		(event.do === "gesture" && GESTURES[event.how].seated === false) ||
		(event.do === "use" && UPRIGHT.includes(event.how));
	/** Whether it can befall them as they sit: they start back, or, with open ground round them, slide off a chair or go over with it if it is one that people can lift. */
	function slides({ who, how }: Extract<Event, { do: "startle" }>) {
		const on = sits.get(who);
		if (isStart(how) || on === undefined) return true;
		if (how !== "down" && how !== "flat") return false;
		const { kind, draws, steers } = seatOf(on, stage, now, known.sits)!;
		const { open } = stage.marks[now.at.get(who)!]!;
		// (One that was handed over stands the wrong way round, and would go over before them.)
		const light = () =>
			now.at.has(on) &&
			!now.turned.has(on) &&
			known.plan(on, stage).can.includes("pickUp");
		// (Nor does anybody slide off through a wheel.)
		const free = kind === "chair" && !draws && !steers;
		return free && !!open && (how === "down" || light());
	}
	/** Whether they sit so that they do not get to what lies there. */
	const off = (who: string) => {
		const goal =
			event.do === "use" ? event.on! : "what" in event ? event.what : "";
		const lies =
			event.do === "pickUp" ||
			(event.do === "use" &&
				event.on !== undefined &&
				(event.how === "pour" || event.how === "stir" || event.how === "write"))
				? { ...whereOf(goal, stage, now), ...now.bears.get(goal) }
				: event.do === "putDown" ||
					  // (With nothing to write on they do it on the table before them, or on the ground.)
					  (event.do === "use" && event.how === "write")
					? restOf(
							(event.do === "putDown" && event.at) || now.at.get(who)!,
							event.what,
							stage,
							now,
						)!
					: undefined;
		const seat = seatOf(sits.get(who)!, stage, now, known.sits)!;
		return !!lies && !handy(seat, stage.marks[now.at.get(who)!]!.at, lies);
	};
	const who = doers(event, now).find(
		(it) => sits.has(it) && (bound || off(it)),
	);
	const [by, on] = who === undefined ? (seated ?? []) : [who, sits.get(who)!];
	return by === undefined ? undefined : three(said("sits", [by, on!]));
}
/** What keeps somebody from sitting down there. */
function unseated(
	{ who, on }: Extract<Event, { do: "sit" }>,
	stage: StagePlan,
	now: Standing,
	{ sits }: Known,
): Wrong | undefined {
	const seat = seatOf(on, stage, now, sits);
	if (!seat) return three(said("noSeat", [on], seatsIn(stage, now, sits)));
	const here = now.at.get(who)!;
	return seat.by.includes(here)
		? undefined
		: four(said("farFrom", [who, here, on], seat.by));
}

/** What keeps something from doing by itself what only what is alive does. */
function unasked(
	event: Extract<Event, { do: "act" }>,
	stage: StagePlan,
	now: Standing,
	{ lives, plan }: Known,
): Wrong | undefined {
	const { what, how, at, to, asks, sign } = event;
	const is = lives(what);
	if (!is) return three(said("notAlive", [what]));
	const goes = how === "walk" || how === "trot" || how === "canter";
	if (goes !== (to !== undefined)) return three(said("actSays", [how, "to"]));
	const needs = how === "nip" || how === "nuzzle" || how === "look";
	if ((needs && at === undefined) || at === what)
		return three(said("actSays", [how, "at"]));
	if (how !== "tap" && (asks !== undefined || sign !== undefined))
		return three(said("actSays", [how, ""]));
	if (how === "eat" && at !== undefined) {
		const food = now.holds.get(at);
		return food !== undefined && plan(food, stage).uses?.includes("eat")
			? undefined
			: three(said("noFood", [at]));
	}
	if (to === undefined) return undefined;
	const after = copied(now);
	done(event, stage, now, after);
	return wayThere(is, what, stage, [now, after])
		? undefined
		: four(said("noWay", [now.at.get(what)!, to]));
}

/** What keeps somebody from doing something with their hands alone. */
function ungestured(
	{ who, how, to }: Extract<Event, { do: "gesture" }>,
	stage: StagePlan,
	now: Standing,
	{ plan, sits }: Known,
): Wrong | undefined {
	const { hands, needs, seated } = GESTURES[how];
	if (needs && to === undefined) return three(said("atWhat", [how]));
	if (to === who) return three(said("oneself", ["gesture"]));
	const on = seated && now.sits.get(who);
	// (Whoever sits on the floor has their knees elsewhere.)
	if (seated && (!on || seatOf(on, stage, now, sits)!.kind === "floor"))
		return three(said("noLap", [how]));
	const held = now.holds.get(who);
	if (held === undefined || !hands) return undefined;
	if (hands === 2) return three(said("held", [who, held]));
	return plan(held, stage).hand === "one"
		? undefined
		: three(said("handsFull", [who, held]));
}

/** What keeps a spell from making a thing of whoever it is cast at. */
function unchanged(
	{ how, on }: Extract<Event, { do: "cast" }>,
	{ people, holds }: Standing,
	{ spells }: Known,
): Wrong | undefined {
	const may = Object.keys(spells).filter(
		(name) => spells[name]!.changes !== undefined,
	);
	if (!may.includes(how)) return three(said("changesNobody", [how], may));
	if (on === undefined || !people.has(on))
		return three(said("changesWhom", [how]));
	// (What they have on goes with them; what is in their hands would be left in the air.)
	const held = holds.get(on);
	return held === undefined ? undefined : three(said("held", [on, held]));
}

/** Whether a thing can be put on somebody or taken off, lowered or lifted, by whoever is to do it. */
function undressed(
	event: Extract<Event, { do: "use" }>,
	stage: StagePlan,
	now: Standing,
	{ plan }: Known,
): Wrong | undefined {
	const { who, what, how } = event;
	const { at, holds, wears, much } = now;
	const wearer = wearerOf(event, wears);
	const held = holds.get(who);
	if (how === "put-on") {
		if (held !== what) return three(said("notHeld", [who, what]));
		const { wears: where } = plan(what, stage);
		const has = [...wears].find(
			([it, by]) => by === wearer && plan(it, stage).wears === where,
		);
		if (has) return three(said("worn", [wearer!, has[0]]));
	} else if (wearer === undefined)
		return heldBy(what, now) || three(said("nobodyWears", [what]));
	else if (how === "take-off") {
		if (wearer !== who) return three(said("notWorn", [who, what]));
		if (held !== undefined) return three(said("held", [who, held]));
	} else {
		if (held !== undefined && plan(held, stage).hand !== "one")
			return three(said("handsFull", [who, held]));
		const to = WORN[how]!;
		if (Math.sign(much.get(what) ?? 0) === to)
			return three(said("already", [what, plan(what, stage).states![to]]));
	}
	const [here, there] = [at.get(who)!, at.get(wearer!)!];
	return wearer === who || near(stage, here, there)
		? undefined
		: four(said("outOfReach", [who, here, wearer!, there]));
}

/** In what one could wash that is there. */
const basins = ({ plan }: Known, stage: StagePlan, now: Standing) =>
	[...Object.keys(stage.fixtures ?? {}), ...now.at.keys()].filter(
		(it) => !now.people.has(it) && isBasin(plan(it, stage)),
	);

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
	if (how === "put-on" || how === "take-off" || WORN[how] !== undefined)
		return on !== undefined && things.includes(on)
			? three(said("onWhat", [how, wants!]))
			: undressed(event, stage, now, known);
	if (pockets(how)) {
		if (on !== undefined) return three(said("onWhat", [how, ""]));
		const has = holds.get(who);
		if (how === "put-away" && has !== what)
			return three(said("notHeld", [who, what]));
		if (!fitsPocket(known.room(what)?.size))
			return three(said("noPocket", [what]));
		if (how === "put-away") return undefined;
		if (has !== undefined) return three(said("held", [who, has]));
		return now.keeps.get(what) === who
			? undefined
			: three(said("notKept", [who, what]));
	}
	if (how === "drive") {
		if (on !== undefined) return three(said("onWhat", [how, ""]));
		return now.sits.get(who) === what &&
			seatOf(what, stage, now, known.sits)?.steers
			? undefined
			: three(said("notAtWheel", [who, what]));
	}
	const to = WORKS[how];
	if (to !== undefined) {
		const held = holds.get(who);
		if (held !== undefined && plan(held, stage).hand !== "one")
			return three(said("handsFull", [who, held]));
		return (
			heldBy(what, now) ||
			(Math.sign(much.get(what) ?? 0) === to
				? three(said("already", [what, states![to]]))
				: (reaches(who, what, stage, now) ?? filled(what, stage, now)))
		);
	}
	const held = holds.get(who);
	/** Whether a tap is on or a tub is full. */
	const wet = (it: string) =>
		(much.get(it) ?? 0) > 0
			? undefined
			: three(said("isNot", [it, plan(it, stage).states![1]]));
	if (how === "wash" && isBasin(plan(what, stage)))
		return on !== undefined
			? three(said("onWhat", [how, ""]))
			: held !== undefined
				? three(said("held", [who, held]))
				: heldBy(what, now) || reaches(who, what, stage, now) || wet(what);
	if (held !== what) return three(said("notHeld", [who, what]));
	if (archery(how)) {
		const strung = !much.get(what);
		if (how === "shoot")
			return strung ? undefined : three(said("isNot", [what, "strung"]));
		return strung ? three(said("already", [what, "strung"])) : undefined;
	}
	if (on === undefined) {
		const at = now.at.get(who)!;
		const { water, afloat } = stage.marks[at]!;
		if ((how === "wipe" || how === "write") && afloat)
			return three(said("onWater", [who, at]));
		return how === "wash" && !water
			? three(said("noWater", [what], basins(known, stage, now)))
			: undefined;
	}
	// (To what is alive it is shown as to a person.)
	const alive = how === "show" && known.lives(on);
	const thing =
		!alive && (things.includes(on) || !!own(stage.fixtures ?? {}, on));
	if (wants !== (thing ? "thing" : "person"))
		return three(said("onWhat", [how, wants!]));
	if (on === who)
		return three(said("oneself", [how === "toast" ? "gesture" : "show"]));
	if (wants === "person") return undefined;
	const taken = heldBy(on, now);
	if (taken) return taken;
	if (opened.has(on)) return three(said("openAlready", [on]));
	if (!suits(how, plan(on, stage))) return three(said("cannot", [on, how]));
	if (how === "wash" && !isBasin(plan(on, stage)))
		return three(said("noWater", [what], basins(known, stage, now)));
	if (how === "stir" && !plan(on, stage).states?.includes("full"))
		return three(said("state", [on, "full"]));
	const dry = how === "wash" || how === "stir" ? wet(on) : undefined;
	if (dry) return reaches(who, on, stage, now) ?? dry;
	if (how === "pour") {
		// (Nobody fills a tub from a kettle.)
		const into = plan(on, stage);
		if (!into.states?.includes("full") || isBasin(into))
			return three(said("state", [on, "full"]));
		if (much.get(on) === 1) return three(said("already", [on, "full"]));
	}
	return floats(on, stage, now) ?? reaches(who, on, stage, now);
}

/** Whoever sits or lies there gets up first, for what nobody does who does. */
export function getUp(
	event: Event,
	{ id }: SceneScript,
	last: Beat | undefined,
	now: Standing,
): Edit[] | undefined {
	const who = doers(event, now).find(
		(it) => now.sits.has(it) || now.down.has(it),
	);
	if (who === undefined || event.do === "sit") return;
	const stand = { do: "stand" as const, who };
	const place = last ? { after: last.id } : ("first" as const);
	return [{ op: "addBeat", to: id, beat: { events: [stand] }, place }];
}
/** Whoever is to pick something up, to open it or to give it away goes there first, where nothing is against it. */
export function goThere(
	event: Event,
	{ id }: SceneScript,
	last: Beat | undefined,
	stage: StagePlan,
	now: Standing,
	known: Known,
): Edit[] | undefined {
	const goals = goalsOf(event, stage, now, known);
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
	{ sits }: Known,
): readonly string[] | undefined {
	switch (event.do) {
		case "sit":
			return seatOf(event.on, stage, now, sits)?.by;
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
		case "together":
			return Object.keys(stage.marks).filter((it) =>
				near(stage, it, now.at.get(event.with)!),
			);
		case "use": {
			const wearer = wearerOf(event, now.wears);
			return wearer === undefined
				? whereOf(event.on ?? event.what, stage, now).by
				: Object.keys(stage.marks).filter((it) =>
						near(stage, it, now.at.get(wearer)!),
					);
		}
		default:
			return undefined;
	}
}
