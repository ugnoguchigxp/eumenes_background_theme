/**
 * A scene that is told as a film is, and not as a play before a house (`seen: "as-film"`): whoever is in it is turned to
 * those whom they have to do with, and never to those who watch; and it is seen from beside them, wherever they are, and
 * not from where the stage has its shots. What is said here of a picture is who is in it, how much of them, from which
 * side and how high; where the lens comes to be for that follows from it (../player/framing.ts).
 */
import type { Laid, Subject } from "./by-rule";
import { type Camera, seated } from "./camera";
import { struckAt } from "./casting";
import type { Mark, Registered, Spot, StagePlan } from "./registered";
import type {
	angles,
	Event,
	heights,
	SceneScript,
	sizes,
	Work,
} from "./script";
import { goalOf, type Standing } from "./standing";
import type { PersonTrack, Timetable } from "./timetable";
import { facing, gap, nearest, stepAt } from "./ways";

type Shot = Extract<Event, { do: "shot" }>;
export type Size = (typeof sizes)[number];
/** Whom or what a picture is of. */
export type Aimed = {
	id: string;
	/** Where they are; if they go anywhere in it, all along that. */
	way: readonly Spot[];
	/** Metres that they sit over the ground. */
	sits?: number;
	/** They go along in something: that is to be seen with them, and what draws it. */
	rides?: true;
	/** They lie there, or sit on the ground: which way they were turned, and how far before where they stood their head is and how high, of the height of their eyes. */
	down?: {
		yaw: number;
		far: number;
		high: number;
		/** They are still up for a part of it, or come to be up again. */
		stands?: true;
	};
	/** It is a thing: how high it lies, or who has it, and how high up on them that is, of the height of their eyes. */
	thing?: { high: number; tall?: number; by?: string; hand?: "left" | "right" };
};
export type Frame = {
	of: readonly [Aimed, Aimed?];
	size: Size;
	from: (typeof angles)[number];
	height: (typeof heights)[number];
	/** Which way the first looks, or to the second: a yaw. */
	line: number;
	/** On which side of that the lens stays, for all pictures of the same two: a yaw a quarter of a turn from it. */
	side: number;
	moves?: "in" | "out" | "round" | "with";
	/** The first is no more than a shoulder at the edge of the picture. */
	past?: true;
	/** So many seconds after it is cut to it begins to tremble. */
	shakes?: number;
};

const QUARTER = Math.PI / 2;
/** Metres off at which somebody still turns to who is nearest as a scene begins. */
const NEAR = 7;
/** Radians that somebody turns their head for without their feet, and that they do while somebody else speaks. */
const TURNS = { looks: 0.35, hears: 0.9 };
/** Where the head is of whoever has fallen (../player/fallen.ts): of the height of their eyes. */
const FALLEN = {
	down: { far: -0.27, high: 0.48 },
	flat: { far: -1, high: 0.13 },
	prone: { far: 1, high: 0.13 },
};
/** How high up on somebody a thing is that they hold, and one that they have on; and metres that it is to their right and before them. */
const HELD = { high: 0.5, aside: 0.28, ahead: 0.16 };
const OTHER = { ...HELD, aside: -HELD.aside };
const WORN = { high: 0.86, aside: 0, ahead: 0.1 };
/** Metres that one has to go for it to be more than a turn on the spot. */
const GOES = 0.1;
const between = (a: number, b: number) => Math.abs(nearest(a, b) - b);

/** Which way somebody is turned as such a scene begins. */
export function facedAt(
	who: string,
	{ begins }: SceneScript,
	cast: readonly { id: string }[],
	now: Standing,
	stage: StagePlan,
): number {
	const { at, spot } = stage.marks[now.at.get(who)!]!;
	const own = facing(at, spot, 0);
	const to = begins === "as-left" ? undefined : begins.faces?.[who];
	if (to !== undefined) return facing(at, struckAt(to, stage, now), own);
	const [next] = cast
		.flatMap(({ id }) => {
			const mark = id === who ? undefined : now.at.get(id);
			return mark === undefined ? [] : [stage.marks[mark]!.at];
		})
		.filter((it) => gap(it, at) < NEAR)
		.toSorted((a, b) => gap(a, at) - gap(b, at));
	return next ? facing(at, next, own) : own;
}

/** What somebody may do in a beat and still turn first to what they look at. */
const FREE: ReadonlySet<Event["do"]> = new Set([
	"say",
	"feel",
	"look",
	"gesture",
]);
/** How tall the things of a work are that say so. */
export function tallIn(
	{ props }: Pick<Work, "props">,
	plans: Registered["props"],
) {
	return (what: string) => {
		const it = props.find(({ id }) => id === what);
		return it && plans[it.prop]?.room?.(it.values ?? {}).size[1];
	};
}
export type Filming = ReturnType<typeof filming>;

/** Has those who are in such a scene turn to what they look at, and come to stand as they please; and says how they are seen. */
export function filming(
	table: Timetable,
	stage: StagePlan,
	{
		turned,
		lastYaw,
		tallOf,
	}: {
		turned(who: string, when: number, yaw: number, at: Spot): number;
		lastYaw(track: PersonTrack): number;
		tallOf: ReturnType<typeof tallIn>;
	},
) {
	/** What is done in the beat that is laid down. */
	let events: readonly Event[] = [];
	const place = (at: string, now: Standing) =>
		now.at.has(at) || stage.marks[at] ? struckAt(at, stage, now) : undefined;
	const lookOf = (who: string) => {
		const look = events.find((it) => it.do === "look" && it.who === who);
		return look?.do === "look" ? look.at : undefined;
	};
	return {
		/** Turns whoever is told to look at something, and says from when on they do what else they do. */
		turns(all: readonly Event[], from: number, before: Standing) {
			events = all;
			const ready = new Map<string, number>();
			for (const who of table.people.keys()) {
				const at = lookOf(who);
				if (at === undefined || before.down.has(who)) continue;
				const own = events.filter(
					(it) =>
						("who" in it && it.who === who) ||
						("to" in it && it.to === who && it.do === "give"),
				);
				if (own.some((it) => !FREE.has(it.do))) continue;
				if (own.some((it) => it.do === "gesture" && it.to !== undefined))
					continue;
				const here = stage.marks[before.at.get(who)!]!.at;
				const there = place(at, before);
				if (!there || gap(here, there) < GOES) continue;
				const now = lastYaw(table.people.get(who)!);
				const yaw = facing(here, there, now);
				if (between(yaw, now) > TURNS.looks)
					ready.set(who, turned(who, from, yaw, here));
			}
			return (event: Event) =>
				event.do === "gesture" ? ready.get(event.who) : undefined;
		},
		/** Has those who listen turn too, if they would have to look over their shoulder. */
		hears({ before, now, from, to }: Laid) {
			for (const [who, track] of table.people) {
				const last = track.looks.at(-1);
				if (!last || last.from <= from || !now.at.has(who)) continue;
				if (now.down.has(who) || lookOf(who) !== undefined) continue;
				if (track.moves.some((it) => it.to > last.from)) continue;
				const here = stage.marks[now.at.get(who)!]!.at;
				const there = place(last.at, before);
				if (!there || gap(here, there) < GOES) continue;
				const yaw = facing(here, there, 0);
				if (between(yaw, lastYaw(track)) > TURNS.hears && last.from + 1.2 < to)
					turned(who, last.from, yaw, here);
			}
		},
		/** Which way somebody is turned as they get where they go: to what they look at then, or on as they went. */
		arrives(
			{ who }: Extract<Event, { do: "walk" }>,
			line: readonly Spot[],
			before: Standing,
			yaw: number,
		): number {
			const end = line.at(-1)!;
			const at = lookOf(who);
			const goes = events.find((it) => it.do === "walk" && it.who === at);
			const there =
				goes?.do === "walk"
					? stage.marks[goalOf(goes, stage, before)]!.at
					: at === undefined
						? undefined
						: place(at, before);
			if (there && gap(there, end) > GOES) return facing(end, there, yaw);
			const last = line.findLast((it) => gap(it, end) > GOES);
			return last ? facing(last, end, yaw) : yaw;
		},
		/** A mark as whoever stands there is turned: what is before it is before them. */
		marked(who: string, { at, ...mark }: Mark): Mark {
			const yaw = lastYaw(table.people.get(who)!);
			const spot = [at[0] + 0.6 * Math.sin(yaw), at[1] + 0.6 * Math.cos(yaw)];
			return { ...mark, at, spot: spot as [number, number] };
		},
		/** The picture that is written. */
		takes: (asked: Asked, beat: Laid) =>
			framed(asked, beat, table, stage, tallOf),
		/** One that is made up: of whoever is to be seen, if they are no more than two. */
		made({ heads, low }: Subject, how: Asked["how"], beat: Laid) {
			const [on, other, more] = [...new Set(heads.map(({ who }) => who))];
			if (on === undefined || more !== undefined) return undefined;
			const size = low.length ? ("whole" as const) : undefined;
			return framed({ on, with: other, how, size }, beat, table, stage, tallOf);
		},
	};
}

/** Where somebody is and how they are turned at a second, by all that they have done until then. */
function stoodAt({ at, yaw, moves }: PersonTrack, t: number) {
	const walk = moves.findLast(({ act, from }) => act === "walk" && from <= t);
	return walk?.act === "walk" ? stepAt(walk.steps, t) : { at, yaw };
}
/** The way that somebody goes in a beat, if they go anywhere. */
function wentIn({ moves }: PersonTrack, { from, to }: Laid) {
	const walk = moves.find(
		(it) =>
			it.act === "walk" &&
			it.from < to &&
			it.to > from &&
			gap(it.steps[0]!.at, it.steps.at(-1)!.at) > GOES,
	);
	return walk?.act === "walk" ? walk : undefined;
}

type Asked = Pick<
	Shot,
	"how" | "with" | "size" | "from" | "height" | "shakes"
> & {
	on: string;
};
/** The picture that is asked for, as its beat has been laid down: whom it is of, and from where they are seen. */
export function framed(
	{ how, on, with: other, size, from, height, shakes }: Asked,
	beat: Laid,
	table: Pick<Timetable, "people" | "things" | "casts">,
	stage: StagePlan,
	tallOf: ReturnType<typeof tallIn>,
): { of: Subject; camera: Camera } | undefined {
	const { people } = table;
	const one = aimed(on, beat, table, stage, tallOf);
	if (!one) return undefined;
	const talks = how === "over-shoulder";
	const looks = lookedAt(on, beat, people);
	const partner =
		other ?? (talks ? spokenTo(on, looks, beat, people) : undefined);
	const two =
		partner === undefined || partner === on
			? undefined
			: aimed(partner, beat, table, stage, tallOf);
	const way = one.way;
	const here = way.at(-1)!;
	const goes = way.length > 1;
	const there =
		looks === undefined ? undefined : aimed(looks, beat, table, stage, tallOf);
	const bearer = people.get(one.thing?.by ?? on);
	const own = bearer ? stoodAt(bearer, beat.to).yaw : 0;
	const gaze = goes
		? facing(way[0]!, here, own)
		: there && gap(there.way.at(-1)!, here) > GOES
			? facing(here, there.way.at(-1)!, own)
			: own;
	const line = two ? facing(here, two.way.at(-1)!, gaze) : gaze;
	const middle = two?.way.at(-1) ?? there?.way.at(-1) ?? here;
	const open = stage.shots[stage.opening]!.eye;
	const [dx, dz] = [
		open[0] - (here[0] + middle[0]) / 2,
		open[2] - (here[1] + middle[1]) / 2,
	];
	// (One lens for all of them: whoever looks to the left goes on doing so.)
	const left = Math.sin(line + QUARTER) * dx + Math.cos(line + QUARTER) * dz;
	// (A thing in a hand is seen from the side of that hand.)
	const lefts =
		one.thing?.by === undefined ? left >= 0 : one.thing.hand === "left";
	const side = line + (lefts ? QUARTER : -QUARTER);
	/** (It goes with whoever walks, if all do who are in it; else it stays, and has all of the way.) */
	const along = goes && size !== "far" && (!two || two.way.length > 1);
	const moves =
		how === "push-in"
			? "in"
			: how === "pull-out"
				? "out"
				: how === "round"
					? "round"
					: along
						? "with"
						: undefined;
	const past = talks && two;
	const frame: Frame = {
		of: past ? [two, one] : two ? [one, two] : [one],
		size:
			size ??
			(how === "face" || how === "pull-out"
				? "close"
				: two && !talks
					? "knees"
					: how === "follow" || how === "low"
						? "knees"
						: "chest"),
		from: talks && two ? "back" : (from ?? (two ? "side" : "front")),
		height: height ?? (how === "low" ? "low" : "eye"),
		line: past ? line + Math.PI : line,
		side,
		...(moves && { moves }),
		...(past && { past: true as const }),
		...(shakes && { shakes: struck(beat, table.casts) }),
	};
	const heads = frame.of.flatMap((it) =>
		it && !it.thing
			? it.way.map((at) => ({
					who: it.id,
					at,
					...(it.sits !== undefined && { sits: it.sits }),
				}))
			: [],
	);
	const seen = new Set(heads.map(({ who }) => who));
	const by = [...people].flatMap(([who, track]) =>
		seen.has(who) || !beat.now.at.has(who)
			? []
			: [{ who, at: stoodAt(track, beat.from).at }],
	);
	return { of: { heads, low: [], by }, camera: { how: how ?? "face", frame } };
}

/** Seconds from the beginning of a beat until a spell lands in it. */
const struck = ({ from, to }: Laid, casts: Timetable["casts"]) => {
	const [first] = casts
		.flatMap(({ from: begins, lands }) =>
			begins >= from - 0.01 && lands !== undefined && lands < to ? [lands] : [],
		)
		.toSorted((a, b) => a - b);
	return first === undefined ? 0 : first - from;
};
/** Whom or what somebody looks at in a beat. */
const lookedAt = (who: string, { from }: Laid, people: Timetable["people"]) =>
	people.get(who)?.looks.findLast((it) => it.from <= from + 0.01)?.at;
/** Over whose shoulder they are seen: whom they look at, or who is nearest. */
function spokenTo(
	who: string,
	looks: string | undefined,
	{ from, now }: Laid,
	people: Timetable["people"],
) {
	if (looks !== undefined && looks !== who && people.has(looks)) return looks;
	const { at } = stoodAt(people.get(who)!, from);
	const [next] = [...people]
		.filter(([it]) => it !== who && now.at.has(it))
		.map(([it, track]) => ({ it, far: gap(stoodAt(track, from).at, at) }))
		.toSorted((a, b) => a.far - b.far);
	return next?.it;
}
/** Where someone or something is, all through a beat. */
function aimed(
	id: string,
	beat: Laid,
	{ people, things }: Pick<Timetable, "people" | "things">,
	stage: StagePlan,
	tallOf: ReturnType<typeof tallIn>,
): Aimed | undefined {
	const { from, before, now } = beat;
	const track = people.get(id);
	if (track) {
		if (!before.at.has(id) && !now.at.has(id)) return undefined;
		const walk = wentIn(track, beat);
		const steps = walk?.steps;
		const way = steps
			? [0, 0.25, 0.5, 0.75, 1].map((part) => {
					const [a, b] = [steps[0]!.when, steps.at(-1)!.when];
					return stepAt(steps, a + (b - a) * part).at;
				})
			: [stoodAt(track, from).at];
		const { sits } = seated(people, id, beat.to);
		const fell = track.moves.findLast(
			(it) =>
				it.act === "startle" &&
				it.from < beat.to &&
				(it.how === "down" || it.how === "flat" || it.how === "prone"),
		);
		const up = track.moves.findLast(
			(it) => it.act === "walk" || it.act === "rise",
		);
		const lies = fell && !(up && up.from > fell.from) ? fell : undefined;
		const { how, rises } =
			lies?.act === "startle" && "rises" in lies
				? lies
				: { how: lies?.act === "startle" && lies.how, rises: Infinity };
		return {
			id,
			way,
			...(sits !== undefined && { sits }),
			...(walk?.rides !== undefined && { rides: true as const }),
			...((how === "down" || how === "flat" || how === "prone") &&
				rises > from && {
					down: {
						yaw: stoodAt(track, from).yaw,
						...FALLEN[how],
						...((lies!.from >= from || rises < beat.to) && {
							stands: true as const,
						}),
					},
				}),
		};
	}
	const stay = things.get(id)?.findLast((it) => it.from <= from + 0.01);
	if (stay) {
		if ("by" in stay && stay.by !== undefined)
			return had(id, stay.by, stay.turned ? OTHER : HELD, people, from);
		if ("worn" in stay && stay.worn !== undefined)
			return had(id, stay.worn, WORN, people, from);
		if ("at" in stay && stay.at !== undefined) {
			const top = now.bears.get(id)?.high;
			const tall = top === undefined ? tallOf(id) : undefined;
			const under = stay.high ?? 0;
			return {
				id,
				way: [stay.at],
				// (Of what other things lie on, it is the top that is looked at; of what is tall, the middle.)
				thing: {
					high: top ?? under + (tall ?? 0) / 2,
					...(tall !== undefined && { tall }),
				},
			};
		}
	}
	const mark = stage.marks[id];
	return mark && { id, way: [mark.at], thing: { high: mark.high ?? 0.8 } };
}
function had(
	id: string,
	by: string,
	{ high, aside, ahead }: typeof HELD,
	people: Timetable["people"],
	t: number,
): Aimed {
	const { at, yaw } = stoodAt(people.get(by)!, t);
	const way = [
		[
			at[0] + ahead * Math.sin(yaw) - aside * Math.cos(yaw),
			at[1] + ahead * Math.cos(yaw) + aside * Math.sin(yaw),
		],
	] as const;
	const hand = aside < 0 ? "left" : "right";
	return { id, way, thing: { high, by, hand } };
}
