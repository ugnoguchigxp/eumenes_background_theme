/**
 * Which second of a work it is. The time itself comes from whoever calls: seconds that only ever grow, from
 * wherever they like. The second is worked out from when the clock was last set going, never added up.
 */
import type { Timetable } from "../play";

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
	/** Goes to where an event begins. */
	again(event: string, now: number): void;
	/**
	 * From now on it goes by other tables: as far into the event it was at as before, where that is still there. It
	 * goes on if it did, and what has not begun yet begins with what comes first now.
	 */
	change(tables: readonly Timetable[], now: number): void;
};

export function createClock(from: readonly Timetable[]): Clock {
	let tables = from;
	const seconds = () => tables.at(-1)?.to ?? 0;
	const events = () => tables.flatMap(({ events }) => events);
	/** The second it was at when it was last set, and since when it has been going. */
	let [set, since]: [number, number | undefined] = [0, undefined];
	const at = (now: number) =>
		since === undefined
			? set
			: Math.min(seconds(), set + Math.max(0, now - since));
	const playing = (now: number) => since !== undefined && at(now) < seconds();
	function to(second: number, now: number, goes = playing(now)) {
		if (Number.isNaN(second)) throw new RangeError("the time is no number");
		set = Math.min(seconds(), Math.max(0, second));
		since = goes ? now : undefined;
	}
	return {
		seconds,
		at,
		playing,
		play(now) {
			if (playing(now)) return;
			const t = at(now);
			const cut = tables
				.flatMap(({ words }) => words)
				.find(({ from, to }) => from < t && t < to);
			[set, since] = [cut?.from ?? t, now];
		},
		stop(now) {
			[set, since] = [at(now), undefined];
		},
		to,
		again(event, now) {
			const found = events().find(({ id }) => id === event);
			if (!found) throw new RangeError(`no such event: ${event}`);
			to(found.from, now);
		},
		change(other, now) {
			const [t, goes] = [at(now), playing(now)];
			const old = t > 0 && events().findLast(({ from }) => from <= t);
			tables = other;
			const same = old && events().find(({ id }) => id === old.id);
			to(
				same
					? Math.min(same.from + t - old.from, Math.max(same.from, same.to))
					: t,
				now,
				goes,
			);
		},
	};
}
