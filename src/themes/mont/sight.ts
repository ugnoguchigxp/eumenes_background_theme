import { BY_DAY, LOOKS } from "./glsl";
import type { About } from "./light";
import { PLAIN, type Along } from "./load";

/** So much of the sky's light comes to one who stands on the sands: there the eye takes things as they are. */
const OPEN = 0.72;
/** How far it makes up for less light, and how many times it can make of it what it is: a cellar stays darker than a street. */
const [FOLLOWS, MOST] = [0.75, 7] as const;
/** What it takes for bright enough in a room, by day or by night. */
const ENOUGH = 0.36;
/** From here one looks through the church's west doors into its nave. */
const DOORS = "terrace";
/** Seconds until it has mostly grown used to other light: to the dark, and back to the day. */
const [TO_DARK, TO_LIGHT] = [1.6, 0.7] as const;

const between = (list: readonly number[], at: number) => {
	const k = Math.max(0, Math.min(list.length - 1, at));
	const [a, b] = [list[Math.floor(k)]!, list[Math.ceil(k)]!];
	return a + (b - a) * (k - Math.floor(k));
};

/** What is known of the way beyond its floor (./load.ts), by the number of a place on it, or between two of them. */
export function createSight(along: Along) {
	let now = Number.NaN;
	let about: About = { roof: 0, day: 1, lamps: 0 };
	const station = (at: number) =>
		Math.max(0, Math.min(along.seen.length - 1, Math.round(at / along.every)));
	const open = along.groups.indexOf("");
	/** Of each place the number of the part of the way it is on. */
	const whose = along.sky.map((_, k) =>
		Math.max(
			0,
			along.parts.findLastIndex(([, first]) => first <= k),
		),
	);
	const partAt = (at: number) =>
		whose[Math.max(0, Math.min(whose.length - 1, Math.floor(at)))]!;
	/** Of each place whether it is in one of those parts. */
	const within = (parts: readonly string[]) =>
		whose.map((k) => (parts.includes(along.parts[k]![0]) ? 1 : 0));
	const [roofed, deep] = [within(along.roofed), within(along.deep)];
	return {
		/** 0 under the sky, 1 under a roof. */
		roof: (at: number) => between(roofed, at),
		/** How many of the files that come later one cannot do without there: the street, and then the rooms (./load.ts). */
		needs(at: number) {
			const part = partAt(at);
			const gone = along.gone[part]!;
			if (gone === 0) return 0;
			const outside = gone === 2 ** along.groups.indexOf(PLAIN);
			return outside && along.parts[part]![0] !== DOORS ? 1 : 2;
		},
		/** Whether what stands outside is all gone there, and the sky with it. */
		shut: (at: number) =>
			open >= 0 && Math.floor(along.gone[partAt(at)]! / 2 ** open) % 2 === 1,
		/** Bits of the groups that are seen from there, and of the abbey's outsides that are gone; and whether no sun comes there. */
		groupsAt(at: number) {
			return {
				seen: along.seen[station(at)]!,
				gone: along.gone[partAt(at)]!,
				deep: deep[Math.floor(at)] === 1,
			};
		},
		/**
		 * How many times what it is the eyes make of the light there: `day` is how bright an even sky is, `night` how much the
		 * lamps are lit. They take a while to follow, `dt` seconds after the last time; none at all if there was none.
		 */
		used(at: number, day: number, night: number, dt: number, still: boolean) {
			const inside = between(roofed, at);
			const looks = LOOKS.outside + (LOOKS.inside - LOOKS.outside) * inside;
			const byDay = day * (between(along.sky, at) / 1000) ** looks;
			const byLamps =
				0.8 *
				(night + (1 - night) * BY_DAY * inside) *
				(between(along.lamps, at) / 1000) ** looks;
			const here = byDay + byLamps;
			const usual = OPEN ** looks * (day + (ENOUGH - day) * inside);
			const wanted = Math.max(
				1,
				Math.min(MOST, (usual / Math.max(here, 1e-4)) ** FOLLOWS),
			);
			if (still || Number.isNaN(now)) now = wanted;
			else {
				const slow = wanted > now ? TO_DARK : TO_LIGHT;
				now *= (wanted / now) ** (1 - Math.exp(-dt / slow));
			}
			about = {
				roof: inside,
				day: (byDay * now) / usual,
				lamps: (byLamps * now) / usual,
			};
			return now;
		},
		/** What was about one when `used` was last asked for. */
		get about() {
			return about;
		},
	};
}
