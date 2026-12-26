/** The light of a scene as its beats are played: that which is written, and that which is made up where nothing is. */
import type { Laid } from "./by-rule";
import { COOL, type LightCue, sameLight, SHOCK_LONG } from "./lighting";
import type { Event } from "./script";
import type { Timetable } from "./timetable";

/** A light as it is written, from a second on. */
export function litBy(
	{ how, on }: Extract<Event, { do: "light" }>,
	from: number,
): LightCue {
	const of = on === undefined ? {} : { on };
	return how === "shock"
		? { from, until: from + SHOCK_LONG, how, ...of }
		: { from, how: how === "auto" ? "off" : how, ...of };
}

/** A spotlight is for a gesture that is a showpiece: to speak for long is none. */
const SPOT_GESTURES: ReadonlySet<string> = new Set(["kneel", "pose", "cheer"]);
/** What is a start for all to see: not to flinch, to keep one's feet, or to fall asleep, nor a face alone. */
const STARTS: ReadonlySet<string> = new Set([
	"back",
	"reel",
	"down",
	"slip",
	"flat",
]);
/** Seconds from one start that is lit to the next: seen again and again it is none. */
const STARTS_APART = 20;
const GLOOM_GESTURES: ReadonlySet<string> = new Set([
	"despair",
	"weep",
	"brood",
]);
const BRIGHT_MOODS: ReadonlySet<string> = new Set([
	"glad",
	"laughing",
	"relieved",
	"smitten",
]);

/** Picks lighting cues beat by beat without peeking ahead; explicit `light` events override until `auto`. */
export function lighting(
	table: Timetable,
	last: { speaker?: string },
): (beat: Laid) => void {
	const { people, lights, opens } = table;
	let mode: "auto" | "manual" = "auto";
	let sustained: LightCue & { since: number } = {
		from: table.from,
		how: "off",
		since: -Infinity,
	};

	const pushSustained = (
		next: Pick<LightCue, "how" | "on" | "pov">,
		at: number,
		force = false,
	) => {
		if (sameLight(sustained, next)) return;
		const radiantEdge = sustained.how === "radiant" || next.how === "radiant";
		// (To go out is never put off: it would be dark until the beat after, whoever has that.)
		const free = force || radiantEdge || next.how === "off";
		if (!free && at - sustained.since < COOL) return;
		const cue: LightCue = {
			from: at,
			how: next.how,
			...(next.on !== undefined && { on: next.on }),
			...(next.pov && { pov: true }),
		};
		lights.push(cue);
		sustained = { ...cue, since: at };
	};

	/** When that is seen which somebody starts at, or the start itself. */
	const momentOf = ({ events, spans }: Laid, event: Event) =>
		(event.do === "comeOpen" ? opens.get(event.what)?.from : undefined) ??
		spans[events.indexOf(event)]!.from;
	let started = -Infinity;
	const addShock = (at: number, on?: string) => {
		started = at;
		lights.push({
			from: at,
			until: at + SHOCK_LONG,
			how: "shock",
			...(on !== undefined && { on }),
		});
	};

	const targetOf = (who: string, { now }: Laid): string | undefined => {
		const candidates = [
			now.looks.get(who),
			people.get(who)?.looks.at(-1)?.at,
			last.speaker,
		];
		return candidates.find(
			(it) =>
				it !== undefined && it !== who && now.people.has(it) && now.at.has(it),
		);
	};

	/** Who is downcast, since they were seen to become so in this scene. */
	let low: string | undefined;
	/**
	 * Whoever has the gloom of this beat. It is theirs alone: it is over as soon as they feel otherwise, somebody else
	 * speaks or is of good cheer, and does not come back until they are downcast anew. To be `troubled` is no
	 * reason, for most of what is funny begins with it; nor is what somebody has felt since the scene before.
	 */
	const downcast = ({ events, now }: Laid) => {
		const falls = events.find(
			(it) =>
				(it.do === "feel" && it.mood === "sad") ||
				(it.do === "gesture" && GLOOM_GESTURES.has(it.how)),
		);
		if (falls && "who" in falls) low = falls.who;
		else if (low !== undefined && now.moods.get(low) !== "sad") low = undefined;
		const theirs = events.every(
			(it) =>
				!(it.do === "say" && it.who !== low) &&
				!(it.do === "feel" && BRIGHT_MOODS.has(it.mood)),
		);
		if (!theirs || (low !== undefined && !now.at.has(low))) low = undefined;
		return low;
	};

	return (beat) => {
		const { events, from, now } = beat;
		// (Kept up with where lighting is written, too: it may be left to the rule again.)
		const gloomy = downcast(beat);
		const explicit = events.find((it) => it.do === "light");
		if (explicit && explicit.do === "light") {
			if (explicit.how === "auto") {
				mode = "auto";
			} else if (explicit.how === "shock") {
				const cause =
					events.find((it) => it.do === "comeOpen") ??
					events.find((it) => it.do === "startle") ??
					events.find((it) => it.do === "feel" && it.mood === "surprised");
				addShock(cause ? momentOf(beat, cause) : from, explicit.on);
				return;
			} else {
				mode = "manual";
				pushSustained(
					{
						how: explicit.how,
						...(explicit.on !== undefined && { on: explicit.on }),
					},
					from,
					true,
				);
				return;
			}
		}
		if (mode === "manual") return;

		const comeOpen = events.find((it) => it.do === "comeOpen");
		const startle = events.find(
			(it) => it.do === "startle" && STARTS.has(it.how),
		);
		const cause = comeOpen ?? startle;
		if (cause) {
			const at = momentOf(beat, cause);
			const who =
				startle?.do === "startle"
					? startle.who
					: comeOpen?.do === "comeOpen"
						? comeOpen.what
						: undefined;
			if (at - started >= STARTS_APART) addShock(at, who);
		}

		// Sustained lighting priority: radiant (subjective POV) > spotlight > gloom > off.
		const smitten = [...now.moods].find(
			([who, mood]) => mood === "smitten" && now.at.has(who),
		)?.[0];
		if (smitten !== undefined) {
			const beloved = targetOf(smitten, beat);
			if (beloved !== undefined) {
				pushSustained({ how: "radiant", on: beloved, pov: true }, from);
				return;
			}
		}

		const showpiece = events.find(
			(it) => it.do === "gesture" && SPOT_GESTURES.has(it.how),
		);
		if (showpiece && showpiece.do === "gesture") {
			pushSustained({ how: "spotlight", on: showpiece.who }, from);
			return;
		}
		if (gloomy !== undefined) {
			pushSustained({ how: "gloom", on: gloomy }, from);
			return;
		}

		pushSustained({ how: "off" }, from);
	};
}
