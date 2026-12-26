/**
 * How a picture is taken that is none of the stage's own shots as it stands: said in words, and never in numbers. Where
 * the lens comes to be for that, and where it is at a moment, follows from the stage's shots (../player/camera.ts).
 */
import type { Laid, Subject } from "./by-rule";
import { fallsTo } from "./falling";
import type { Mark, Spot, StagePlan } from "./registered";
import { type CameraHow, type Event, isDown, isStart } from "./script";
import type { Timetable } from "./timetable";
import { gap, type Step, stepAt } from "./ways";

type Head = Subject["heads"][number];
export type Camera = {
	how: CameraHow;
	/** The shot from whose side it is taken, if the work says so. */
	side?: string;
	/** All along where they walk whom it goes with, from one place to the next. */
	way?: readonly Spot[];
	/** Over whose shoulder it looks, and where they are as it is cut to. */
	past?: Head;
	/** Whoever is seen so speaks for long: where there is no place behind a shoulder, it comes slowly nearer instead. */
	long?: true;
};
/** Those of whom none is to be seen, but the one whom they are with: what is done with the shot as it is. */
type Tables = Pick<Timetable, "people">;

/** Metres from one end of a walk to the other for the picture to go with whoever walks, and that they have to go yet as it is cut to. */
const FAR = { all: 2, yet: 1.2 };
/** Seconds that somebody speaks alone for before it comes slowly nearer. */
const LONG = 4;
/** Metres between two of whom one is seen over the shoulder of the other. */
const TALKING = [0.7, 3.5] as const;
/** Two who walk no further apart than this, in metres, are gone with together. */
const ABREAST = 1.6;
/** Metres from one place of a way to the next, as the ground is looked at along it. */
const APART = 0.5;

/** Both ends of a walk, and its middle; a turn on the spot is no way. */
export function wayOf(steps: readonly { at: Spot }[]): Spot[] {
	const [first, last] = [steps[0]!.at, steps.at(-1)!.at];
	if (gap(first, last) < 0.1) return [first];
	return [first, steps[Math.floor(steps.length / 2)]!.at, last];
}
/** How high somebody sits who has sat down by then. */
export function seated(people: Timetable["people"], who: string, t: number) {
	const last = people.get(who)!.sits?.at(-1);
	return last && t >= last.down && t < (last.rises ?? Infinity)
		? { sits: last.high, yaw: last.yaw }
		: {};
}
/** Where on the ground somebody comes to be whom something startles: all of whoever falls and lies there, up to their head. */
export function lowOf(
	how: Extract<Event, { do: "startle" }>["how"],
	mark: Mark,
	sits: boolean,
) {
	const feet = { at: mark.at, high: 0 };
	if (isStart(how)) return [];
	return isDown(how)
		? [feet, { at: fallsTo(mark, how, sits), high: 0 }]
		: [feet];
}
/** Whoever is there and is not to be seen: where they are before the beat and after it. */
export const others = (
	{ heads }: Subject,
	{ before, now }: Pick<Laid, "before" | "now">,
	people: Timetable["people"],
	{ marks }: StagePlan,
): Subject["heads"] =>
	[...people.keys()]
		.filter((who) => !heads.some((it) => it.who === who))
		.flatMap((who) => {
			const there = [before, now].flatMap(({ at }) => at.get(who) ?? []);
			return [...new Set(there)].map((mark) => ({
				who,
				at: marks[mark]!.at,
				...seated(people, who, Infinity),
			}));
		});

function placesOn(steps: readonly Step[]): Spot[] {
	const out = [steps[0]!.at];
	for (const { at } of steps) if (gap(out.at(-1)!, at) >= APART) out.push(at);
	const last = steps.at(-1)!.at;
	if (gap(out.at(-1)!, last) > 0.01) out.push(last);
	return out;
}
/** The walk that somebody is on at a moment, or else the next that they set out on before another. */
const walkOf = ({ people }: Tables, who: string, t: number, until = t) => {
	const walk = people
		.get(who)!
		.moves.find((it) => it.act === "walk" && it.to > t && it.from <= until);
	return walk?.act === "walk" ? walk : undefined;
};
/** Metres that somebody has to walk yet, counted along no more than the ends of it. */
const ahead = (steps: readonly Step[], t: number) =>
	gap(stepAt(steps, t).at, steps.at(-1)!.at);

/** Whether somebody sits down or gets up in a beat: their face is not where it was. */
const settles = (who: string, events: readonly Event[]) =>
	events.some((it) => (it.do === "sit" || it.do === "stand") && it.who === who);
/** Whom somebody speaks to: whom they look at, or who spoke before, or else who is nearest; if they are near, and stand there. */
function partnerOf(
	who: string,
	t: number,
	at: Spot,
	{ events, before, now, from, to }: Laid,
	table: Tables,
	{ marks }: StagePlan,
	spoke: string | undefined,
): Head | undefined {
	const { people } = table;
	const headOf = (it: string | undefined): Head[] => {
		if (it === undefined || it === who || !people.has(it)) return [];
		const mark = before.at.get(it);
		if (mark === undefined || !now.at.has(it)) return [];
		if (before.down.has(it) || now.down.has(it)) return [];
		if (walkOf(table, it, t, to) || settles(it, events)) return [];
		// (Whoever has walked in this beat is where that ended.)
		const walked = people
			.get(it)!
			.moves.findLast((move) => move.act === "walk" && move.from >= from);
		const there =
			walked?.act === "walk" ? walked.steps.at(-1)!.at : marks[mark]!.at;
		const one = { who: it, at: there, ...seated(people, it, t) };
		const far = gap(one.at, at);
		return far >= TALKING[0] && far <= TALKING[1] ? [one] : [];
	};
	const looks = people.get(who)!.looks.findLast(({ from }) => from <= t)?.at;
	const near = [...people.keys()]
		.flatMap(headOf)
		.toSorted((a, b) => gap(a.at, at) - gap(b.at, at));
	return [...headOf(looks), ...headOf(spoke), ...near][0];
}

/** What says nothing but by the face and the voice. */
const STILL: ReadonlySet<Event["do"]> = new Set([
	"feel",
	"look",
	"narrate",
	"wait",
	"light",
]);
const flinches = (it: Event) => it.do === "startle" && it.how === "flinch";
/** Whether somebody does something in a beat, from a moment on, for which more of them has to be seen than the face. */
export const moves = (
	who: string,
	t: number,
	{ events, spans }: Pick<Laid, "events" | "spans">,
) =>
	events.some(
		(it, i) =>
			"who" in it &&
			it.who === who &&
			!STILL.has(it.do) &&
			!flinches(it) &&
			it.do !== "say" &&
			spans[i]!.to > t,
	);

/**
 * How a picture is taken that is made up (./by-rule.ts), if not as it stands: that is settled by what goes on in the
 * beat as it is cut to, and by who `spoke` before.
 */
export function cameraFor(
	{ heads, low }: Subject,
	t: number,
	beat: Laid,
	table: Tables,
	stage: StagePlan,
	spoke: string | undefined,
): Camera | undefined {
	const { events, spans } = beat;
	const now = events.filter((_, i) => spans[i]!.from <= t && t < spans[i]!.to);
	const whos = [...new Set(heads.map(({ who }) => who))];
	const walks = now.flatMap((it) => (it.do === "walk" ? [it] : []));
	if (walks.length) {
		if (!whos.every((who) => walks.some((it) => it.who === who))) return;
		const steps = whos.flatMap((who) => {
			const walk = walkOf(table, who, t);
			return walk ? [walk.steps] : [];
		});
		const [one, other] = steps;
		if (!one || steps.length !== whos.length) return;
		if (ahead(one, -Infinity) < FAR.all || ahead(one, t) < FAR.yet) return;
		// (Two are gone with only where they go side by side.)
		if (steps.length > 2) return;
		if (other && !abreast(one, other)) return;
		return { how: "follow", way: placesOn(one) };
	}
	const [one] = heads;
	if (!one || heads.length > 1 || low.length) return undefined;
	const { who } = one;
	if (settles(who, events)) return undefined;
	if (events.every((it) => STILL.has(it.do) || flinches(it))) {
		const changes = events.some(
			(it) =>
				(it.do === "feel" && it.who === who && it.mood !== "calm") ||
				(flinches(it) && "who" in it && it.who === who),
		);
		return changes ? { how: "face" } : undefined;
	}
	const says = now.findIndex((it) => it.do === "say" && it.who === who);
	if (says < 0) return undefined;
	const { from, to } = spans[events.indexOf(now[says]!)]!;
	const first = events.findLast(
		(it, i) => it.do === "say" && it.who !== who && spans[i]!.from < from,
	);
	const last = first?.do === "say" ? first.who : spoke;
	const past = partnerOf(who, t, one.at, beat, table, stage, last);
	const long = to - from >= LONG;
	if (past) return { how: "over-shoulder", past, ...(long && { long }) };
	return long ? { how: "push-in" } : undefined;
}
/** Whether two go side by side all the while. */
const abreast = (a: readonly Step[], b: readonly Step[]) =>
	a.every(({ when, at }) => gap(at, stepAt(b, when).at) <= ABREAST);

type Shot = Extract<Event, { do: "shot" }>;
type Cut = Timetable["shots"][number];
/** Lays down the shots that a work asks for, beat by beat. `lasts`: until the next, and not only for as long as the beat. */
export function showing(
	table: Pick<Timetable, "people" | "shots" | "words">,
	stage: StagePlan,
	lasts: boolean,
) {
	let asked: Shot | undefined;
	return (beat: Laid) => {
		const written = beat.events.find((it) => it.do === "shot");
		if (!written && !lasts) return;
		asked = written ?? asked;
		// (Whoever has been made a thing of is seen no more.)
		const there = asked?.on === undefined || beat.before.at.has(asked.on);
		if (!asked || !(written || there)) return;
		const spoke = table.words.findLast(
			(it) => it.who !== undefined && it.from < beat.from,
		)?.who;
		const cut = pictured(asked, beat, table, stage, spoke);
		if (written || goesOn(cut, table.shots.at(-1)!)) table.shots.push(cut);
	};
}
/** Whether a picture that lasts for more than its beat has to be cut to once more: they walk now, or are elsewhere since. */
function goesOn({ of, camera }: Cut, last: Cut) {
	if (!of) return false;
	if (camera?.way) return true;
	// (Whoever has been gone with is still seen as they came to stand; but not as they sit or lie there.)
	const stands = camera && of.heads.every(({ sits }) => sits === undefined);
	if (stands && last.camera?.how === camera.how && last.camera.way)
		return false;
	return (
		JSON.stringify([of.heads, of.low, camera?.past]) !==
		JSON.stringify([last.of?.heads, last.of?.low, last.camera?.past])
	);
}

/** The picture that is asked for, as its beat begins. */
function pictured(
	{ shot, how, on }: Shot,
	beat: Laid,
	table: Tables,
	stage: StagePlan,
	spoke: string | undefined,
): Cut {
	const { events, before, now, from, to } = beat;
	if (how === undefined) return { from, shot: shot ?? stage.opening };
	const side = shot === undefined ? {} : { side: shot };
	const named = { from, shot: shot ?? "medium" };
	if (on === undefined) return { ...named, camera: { how, ...side } };
	const { people } = table;
	const markOf = (who: string) =>
		stage.marks[(before.at.get(who) ?? now.at.get(who))!]!;
	/** (Where they walk in this beat, or else where they are; whoever comes to be here only now is there afterwards.) */
	const headsOf = (who: string): { heads: Head[]; way?: Spot[] } => {
		const walk = walkOf(table, who, from, to - 1e-3);
		if (walk && gap(walk.steps[0]!.at, walk.steps.at(-1)!.at) > 0.1)
			return {
				heads: wayOf(walk.steps).map((at) => ({ who, at })),
				way: placesOn(walk.steps),
			};
		const { at } = markOf(who);
		// (Both as they stand and as they sit, if they sit down or get up in it.)
		const [first, last] = [from, to].map((t) => seated(people, who, t));
		const both = first!.sits === last!.sits ? [first] : [first, last];
		return { heads: both.map((sits) => ({ who, at, ...sits })) };
	};
	const { heads, way } = headsOf(on);
	const besides = way && besideOf(on, { from, to }, table);
	const all = besides ? [...heads, ...headsOf(besides).heads] : heads;
	const past =
		heads.length === 1 && how === "over-shoulder"
			? partnerOf(on, from, heads[0]!.at, beat, table, stage, spoke)
			: undefined;
	const falls = [
		before.down.get(on),
		...events.map((it) =>
			it.do === "startle" && it.who === on ? it.how : undefined,
		),
	];
	const low = falls.flatMap((it) =>
		it ? lowOf(it, markOf(on), before.sits.has(on)) : [],
	);
	const seen: Subject = { heads: all, low };
	const of = { ...seen, by: others(seen, beat, people, stage) };
	// (Whoever lies there, or falls, is seen as they always are: with the ground where that is.)
	if (low.length) return { ...named, of };
	return {
		...named,
		of,
		camera: {
			// (It only goes with whoever walks: it does not come nearer to them, nor look over a shoulder.)
			how: way && how !== "face" ? "follow" : how,
			...side,
			...(way && { way }),
			...(past && { past }),
		},
	};
}
/** Who walks at somebody's side all the while. */
function besideOf(
	who: string,
	{ from, to }: { from: number; to: number },
	table: Tables,
) {
	const own = walkOf(table, who, from, to - 1e-3)!;
	return [...table.people.keys()].find((it) => {
		const walk = it === who ? undefined : walkOf(table, it, from, to - 1e-3);
		return walk && abreast(own.steps, walk.steps);
	});
}
