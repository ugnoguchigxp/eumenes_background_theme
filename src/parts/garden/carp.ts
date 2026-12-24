import { randomOf } from "../random";
import { mix } from "../vector";
import { toShore } from "./pond-shape";

/** The carp of a pond (./pond-shape.ts): some go about together, a few alone, and none comes to the edge. */

/** Metres in a second that they swim, on the mean. */
const PACE = 0.32;
/** How many go together, and how many go alone. */
const SCHOOLS = [7, 6, 6, 5, 5, 4, 4, 3] as const;
const ALONE = 14;
/** So many a pond has. */
export const CARP = SCHOOLS.reduce<number>((sum, many) => sum + many, ALONE);
/** Of ten so many are red on white, that and black, black with both, golden, and dark. */
const KINDS = [0, 0, 0, 1, 1, 2, 3, 3, 3, 4] as const;

type Way = (at: number) => readonly [l: number, v: number];
/** One way round, never nearer to the edge than `keeps` metres; `by`: near the bridge, where one sees them. */
function wayOf(random: () => number, keeps: number, by: boolean): Way {
	const middle = by
		? ([18.5 + 11.5 * random(), -4.5 + 9.5 * random()] as const)
		: ([17 + 15 * random(), -12 + 28 * random()] as const);
	const [wide, long] = [1.6 + 2.4 * random(), 2 + 3 * random()];
	const [turn, begin] = [Math.PI * random(), 2 * Math.PI * random()];
	const way = random() < 0.5 ? 1 : -1;
	const [p, q] = [6 * random(), 6 * random()];
	/** `near`: how much closer it keeps to where the water is widest, 0 to 1. */
	const round = (at: number, near: number): readonly [number, number] => {
		const a = begin + way * at;
		const x = long * Math.cos(a) + 0.5 * Math.cos(2.3 * a + p);
		const y = wide * Math.sin(a) + 0.4 * Math.sin(1.7 * a + q);
		const [l, v] = [
			middle[0] + x * Math.cos(turn) - y * Math.sin(turn),
			middle[1] + x * Math.sin(turn) + y * Math.cos(turn),
		];
		return [mix(l, 24, near), mix(v, 0, near)];
	};
	// (After ten times round it is where it began: `cos(2.3 a)`.)
	const all = Array.from({ length: 300 }, (_, k) => (k / 300) * 20 * Math.PI);
	const kept = [0, 0.15, 0.3, 0.45, 0.6, 0.75].find((near) =>
		all.every((at) => toShore(...round(at, near)) > keeps),
	);
	return (at) => round(at, kept ?? 0.9);
}

export type Carp = {
	/** Where it is at `clock`, by the pond's own places. */
	at: (clock: number) => readonly [l: number, v: number];
	/** For how large its model is; how deep its middle lies under the water. */
	size: number;
	deep: number;
	/** Which of five patterns it has. */
	kind: number;
	/** How fast its tail goes, and a chance of its own. */
	beat: number;
	own: number;
};
/** Those of the pond with that number. */
export function carpOf(seed: number): Carp[] {
	const random = randomOf(seed, 401);
	const all: Carp[] = [];
	/** `after`: how far it swims behind the first of its school, as the way turns; `aside`: metres beside the way. */
	const add = (way: Way, pace: number, after: number, aside: number) => {
		const [own, sways] = [random(), 6 * random()];
		// (There are more small ones than large ones.)
		const size = mix(0.58, 1.25, random() ** 1.5);
		all.push({
			at(clock) {
				const t =
					(clock * PACE * pace) / 4 -
					after +
					0.05 * Math.sin(clock * 0.23 + sways);
				const [l, v] = way(t);
				if (!aside) return [l, v];
				const [x, y] = way(t + 0.02);
				const far = Math.hypot(x - l, y - v) || 1;
				const off = aside * (0.8 + 0.2 * Math.sin(clock * 0.31 + sways));
				return [l - ((y - v) / far) * off, v + ((x - l) / far) * off];
			},
			size,
			deep: 0.03 + 0.13 * size + 0.15 * random(),
			kind: KINDS[Math.floor(random() * KINDS.length)]!,
			beat: 3.4 + 1.6 * own,
			own,
		});
	};
	for (const [k, many] of SCHOOLS.entries()) {
		const way = wayOf(random, 1.15, k < 5);
		const pace = 0.7 + 0.4 * random();
		for (let j = 0; j < many; j++)
			add(
				way,
				pace,
				j * 0.17 + 0.06 * random(),
				(j % 2 ? 1 : -1) * mix(0.18, 0.6, random()),
			);
	}
	for (let k = 0; k < ALONE; k++)
		add(wayOf(random, 0.55, k % 3 > 0), 0.75 + 0.5 * random(), 0, 0);
	return all;
}
