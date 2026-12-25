/**
 * Which second of a work it is. The time itself comes from whoever calls: seconds that only ever grow, from
 * wherever they like. The second is worked out from when the clock was last set going, never added up.
 */
import { playedAt, type Played, type Timetable } from "../play";

export type Clock = {
	/** The last second. */
	seconds(): number;
	/** The second of the work at the time `now`. */
	at(now: number): number;
	/** Whether it goes on by itself; at the end it does not. */
	playing(now: number): boolean;
	/**
	 * Sets it going. Where it stands in the middle of somebody's words, from the beginning of the beat that they belong
	 * to: half a sentence says nothing, and what was done to it is done again with it.
	 */
	play(now: number): void;
	stop(now: number): void;
	/** Goes to a second, on which it stands or from which it goes on, as it did before. */
	to(second: number, now: number): void;
	/** How many times as fast as usual it goes. */
	speed(): number;
	/** From now on it goes so many times as fast. */
	hasten(speed: number, now: number): void;
	/** Goes to where an event begins. */
	again(event: string, now: number): void;
	/**
	 * From now on it goes by other tables: as far into the event it was at as before, where that is still there. It
	 * goes on if it did, and what has not begun yet begins with what comes first now.
	 */
	change(tables: readonly Timetable[], now: number): void;
	/**
	 * Has it wait at the end of the beat that is being played, for a work that is being written on: a moment before, so
	 * that nothing of the next is to be seen or heard yet. Whoever goes elsewhere or sets it going does not wait.
	 */
	hold(now: number): void;
	/** Goes on, if it did before it was to wait: from the end of that beat, whatever comes after it by now. */
	release(now: number): void;
};

/** Seconds before the end of a beat at which it is waited. */
const BEFORE = 1e-3;

export function createClock(from: readonly Timetable[]): Clock {
	let tables = from;
	const seconds = () => tables.at(-1)?.to ?? 0;
	const events = () => tables.flatMap(({ events }) => events);
	/** The second it was at when it was last set, and since when it has been going. */
	let [set, since]: [number, number | undefined] = [0, undefined];
	let speed = 1;
	/** What it waits after, if it does: a beat, or how a scene begins of which no beat has. And the second it was at. */
	let wait: ({ set: number } & Partial<Played>) | undefined;
	/**
	 * From where it goes on: where the beat is over that it waits after, or from the scene's beginning (there a beat may
	 * have come that begins with it). If that is gone, where it was.
	 */
	const over = ({ scene, beat, set }: NonNullable<typeof wait>) =>
		beat === undefined
			? (tables.find((table) => table.scene === scene)?.from ?? set)
			: Math.max(
					0,
					...events().flatMap((it) => (it.beat === beat ? [it.to] : [])),
				) || set;
	/** How far it goes by itself. */
	const until = () => {
		if (!wait) return seconds();
		return wait.beat === undefined
			? wait.set
			: Math.max(0, over(wait) - BEFORE);
	};
	const at = (now: number) =>
		since === undefined
			? set
			: Math.min(
					Math.max(set, until()),
					set + speed * Math.max(0, now - since),
				);
	const playing = (now: number) => since !== undefined && at(now) < until();
	/** Whether it is to go on, if only later: whoever waits is. */
	const goes = (now: number) =>
		since !== undefined && (wait !== undefined || at(now) < seconds());
	function to(second: number, now: number, on = goes(now)) {
		if (Number.isNaN(second)) throw new RangeError("the time is no number");
		set = Math.min(seconds(), Math.max(0, second));
		since = on ? now : undefined;
	}
	/** It waits no longer. */
	function leave(now: number) {
		if (!wait) return;
		if (since !== undefined && !playing(now)) to(over(wait), now, true);
		// (Whoever has stopped it stands there too: of a scene without a beat all is as it begins.)
		else if (since === undefined && wait.beat === undefined)
			set = Math.min(set, over(wait));
		wait = undefined;
	}
	return {
		seconds,
		at,
		playing,
		play(now) {
			if (playing(now)) return;
			if (wait && since !== undefined) return leave(now);
			wait = undefined;
			const t = at(now);
			const cut = tables
				.flatMap(({ words }) => words)
				.find(({ from, to }) => from < t && t < to);
			[set, since] = [cut?.from ?? t, now];
		},
		stop(now) {
			[set, since] = [at(now), undefined];
		},
		to(second, now) {
			to(second, now);
			wait = undefined;
		},
		speed: () => speed,
		hasten(wanted, now) {
			if (!(wanted > 0 && wanted < Infinity))
				throw new RangeError(`no speed: ${wanted}`);
			to(at(now), now, since !== undefined);
			speed = wanted;
		},
		again(event, now) {
			const found = events().find(({ id }) => id === event);
			if (!found) throw new RangeError(`no such event: ${event}`);
			to(found.from, now);
			wait = undefined;
		},
		change(other, now) {
			const [t, on] = [at(now), goes(now)];
			// (Of those that began together, one that is not over: a glance is, long before what is told with it.)
			const begun = t > 0 ? events().filter(({ from }) => from <= t) : [];
			// Where all are over, the one that was so last.
			const old =
				begun.findLast(({ to }) => t < to) ??
				begun.reduce<(typeof begun)[number] | undefined>(
					(last, it) => (last && last.to > it.to ? last : it),
					undefined,
				);
			tables = other;
			const same = old && events().find(({ id }) => id === old.id);
			to(
				same
					? Math.min(same.from + t - old.from, Math.max(same.from, same.to))
					: t,
				now,
				on,
			);
			// (Seconds of the tables before say nothing of these.)
			if (wait) wait.set = set;
		},
		hold(now) {
			// (At the end of the work too it is to go on, with whatever is written there.)
			const [t, on] = [at(now), since !== undefined];
			wait = { ...playedAt(tables, t), set: t };
			to(on ? Math.min(t, until()) : t, now, on);
		},
		release(now) {
			leave(now);
		},
	};
}
