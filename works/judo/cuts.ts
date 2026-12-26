/** In which order it is shown: each throw at its own speed, and once more slowly from another side. */
import type { Seen } from "../../src/player";
import type { V } from "../../film/fighting/body";
import { clockOf } from "../../film/fighting/tracks";
import { eased } from "../../scripts/play/acting/turns";
import { kaeshi } from "./kaeshi";
import { kouchi } from "./kouchi";
import { osoto } from "./osoto";
import type { Throw } from "./pair";
import { seoi } from "./seoi";
import { tomoe } from "./tomoe";

type Cut = {
	thrown: Throw;
	slow: boolean;
	/** Which second of the throw it begins with. */
	from: number;
	begins: Seen;
	ends: Seen;
};
const seen = (eye: V, to: V, fov: number): Seen => ({ eye, to, fov });
const cuts: readonly Cut[] = [
	{
		thrown: kouchi,
		slow: false,
		from: -0.6,
		begins: seen([-0.6, 1.25, 4.1], [0, 0.88, 0], 34),
		ends: seen([-0.2, 1.05, 3.9], [0.25, 0.7, 0], 34),
	},
	{
		// Low, where the foot is taken away.
		thrown: kouchi,
		slow: true,
		from: 0,
		begins: seen([-1.3, 0.6, 3.1], [0.02, 0.8, 0], 39),
		ends: seen([-0.7, 0.5, 3.1], [0.35, 0.58, 0], 38),
	},
	{
		thrown: osoto,
		slow: false,
		from: -0.4,
		begins: seen([0.5, 1.25, 4.1], [0.05, 0.88, 0], 34),
		ends: seen([0.2, 1.05, 3.9], [0.3, 0.7, 0], 34),
	},
	{
		// From white's own side: the leg that reaps goes by before us.
		thrown: osoto,
		slow: true,
		from: 0,
		begins: seen([-1.75, 1, -3.1], [0.1, 0.92, -0.1], 40),
		ends: seen([-1.2, 0.85, -3.25], [0.3, 0.72, 0], 40),
	},
	{
		thrown: seoi,
		slow: false,
		from: -0.4,
		begins: seen([-0.3, 1.25, 4.2], [0, 0.88, 0], 35),
		ends: seen([-0.6, 1.05, 4.1], [-0.4, 0.72, 0], 35),
	},
	{
		// From before them, on the side of the shoulder that he goes over.
		thrown: seoi,
		slow: true,
		from: 0,
		begins: seen([-2.4, 0.95, -2.8], [0, 0.9, 0], 39),
		ends: seen([-2.75, 0.85, -2.7], [-0.4, 0.84, 0], 47),
	},
	{
		thrown: tomoe,
		slow: false,
		from: -0.4,
		begins: seen([-0.5, 1.2, 4.3], [-0.2, 0.86, 0], 36),
		ends: seen([-1.5, 1, 4.5], [-1.3, 0.62, 0], 40),
	},
	{
		// Low, across the mat: he goes by against the garden.
		thrown: tomoe,
		slow: true,
		from: 0,
		begins: seen([0.3, 0.55, -3.5], [-0.15, 0.72, 0], 38),
		ends: seen([-1.5, 0.45, -4], [-1.2, 0.62, 0], 44),
	},
	{
		thrown: kaeshi,
		slow: false,
		from: -0.4,
		begins: seen([-0.5, 1.2, 4.3], [-0.2, 0.86, 0], 36),
		ends: seen([-1.7, 1, 4.5], [-1.4, 0.72, 0], 40),
	},
	{
		// From where he is going to stand: he comes over towards us.
		thrown: kaeshi,
		slow: true,
		from: 0,
		begins: seen([-2.3, 0.8, 3.4], [-0.05, 0.82, 0], 35),
		ends: seen([-5, 0.8, 2.6], [-1.6, 0.76, 0], 42),
	},
];
/** So slowly: how he is brought off his balance; and the throw, until just before he is down. That goes at full speed again, and is as hard as it is. */
const SLOW = { breaks: 0.34, throws: 0.3 } as const;
const SNAPS = 0.05;
/** So long he lies there before the next. */
const RESTS = { slow: 1.05, full: 1.2 } as const;

let begins = 0;
const placed = cuts.map((cut) => {
	const { thrown, slow, from } = cut;
	const { sets, lands } = thrown;
	const long = lands + (slow ? RESTS.slow : RESTS.full) - from;
	const clock = clockOf(
		slow
			? [
					{ from: 0, to: sets - from, rate: SLOW.breaks },
					{ from: sets - from, to: lands - SNAPS - from, rate: SLOW.throws },
				]
			: [],
		long,
	);
	const starts = begins;
	begins += clock.long;
	return {
		...cut,
		starts,
		ends: { at: begins, seen: cut.ends },
		/** At which second of the film a second of this throw is, and the other way round. */
		film: (second: number) => starts + clock.film(second - from),
		second: (film: number) => from + clock.fight(film - starts),
	};
});
export const LONG = begins;
export const showings: readonly Pick<
	(typeof placed)[number],
	"thrown" | "slow" | "from" | "film" | "starts"
>[] = placed;

const mixed = (a: V, b: V, t: number): V => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
];
/** How much the mat moves the camera, in metres, when he comes down on it. */
const SHAKES = 0.014;
export function shown(time: number) {
	const cut = placed.findLast(({ starts }) => starts <= time) ?? placed[0]!;
	const { thrown, starts, ends, begins } = cut;
	const second = cut.second(time);
	const down = cut.film(thrown.lands);
	const much = eased(time, starts, Math.min(down + 0.5, ends.at));
	const since = time - down;
	const shakes =
		since > 0 ? SHAKES * (thrown.onFeet ? 0.4 : 1) * Math.exp(-since * 9) : 0;
	const [x, y] = [shakes * Math.sin(since * 47), shakes * Math.cos(since * 61)];
	const eye = mixed(begins.eye, ends.seen.eye, much);
	const to = mixed(begins.to, ends.seen.to, much);
	const view: Seen = {
		eye: [eye[0] + x, eye[1] + y, eye[2]],
		to: [to[0] + 0.6 * x, to[1] - 0.8 * y, to[2]],
		fov: begins.fov + (ends.seen.fov - begins.fov) * much,
	};
	return { cut: placed.indexOf(cut), thrown, slow: cut.slow, second, view };
}
