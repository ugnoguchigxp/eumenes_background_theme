/** Where it is seen from, by the second of the fight: six shots, all from the side that both are open to. */
import type { Seen } from "../../src/player";
import { eased } from "../../scripts/play/acting/turns";
import { BLOWS } from "./exchange";
import type { V } from "../../film/fighting/body";

type Shot = {
	from: number;
	begins: Seen;
	ends: Seen;
	over?: readonly [number, number];
};
const seen = (eye: V, to: V, fov: number): Seen => ({ eye, to, fov });
const shots: readonly Shot[] = [
	// Both of them, and slowly nearer.
	{
		from: 0,
		begins: seen([0.1, 1.2, 5.4], [-0.05, 1.02, 0], 30),
		ends: seen([-0.25, 1.15, 4.3], [-0.25, 1.05, 0], 30),
		over: [0, 1.9],
	},
	// Over Ash's shoulder: what it does to Bo is to be seen in his face.
	{
		from: 2.02,
		begins: seen([-2.2, 1.5, 2.2], [0, 1.24, 0], 32),
		ends: seen([-1.75, 1.3, 2.15], [0.2, 1.16, 0], 32),
		over: [2.02, 3.2],
	},
	// Bo alone with it.
	{
		from: BLOWS.hook + 0.2,
		begins: seen([0.55, 1.05, 3.1], [0.85, 1.08, 0], 34),
		ends: seen([0.3, 1.14, 3], [0.74, 1.12, 0], 33),
		over: [3.4, 4.7],
	},
	// From low down, as he comes.
	{
		from: 4.72,
		begins: seen([-0.5, 0.75, 4.4], [0.3, 1, 0], 32),
		ends: seen([-0.3, 0.7, 3.9], [-0.1, 0.98, 0], 32),
		over: [4.72, 5.5],
	},
	{
		from: 5.98,
		begins: seen([0.35, 0.45, 3.1], [-0.14, 0.94, 0], 39),
		ends: seen([0.1, 0.4, 2.85], [-0.12, 1, 0], 38),
		over: [5.98, 6.6],
	},
	// He comes down before us, and Ash stands behind him.
	{
		from: 6.66,
		begins: seen([2.75, 0.55, 1.75], [0.4, 0.72, -0.25], 38),
		ends: seen([2.85, 0.42, 1.55], [0.42, 0.62, -0.25], 40),
		over: [6.66, 8.8],
	},
];
const mixed = (a: V, b: V, t: number): V => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
];

/** `shaken`: metres that a blow moves it by. */
export function view(
	second: number,
	shaken: V = [0, 0, 0],
): Seen & { shot: number } {
	const shot = shots.findLastIndex(({ from }) => from <= second);
	const { begins, ends, from, over = [from, from + 1] } = shots[shot]!;
	const much = eased(second, ...over);
	const eye = mixed(begins.eye, ends.eye, much);
	const to = mixed(begins.to, ends.to, much);
	return {
		shot,
		eye: [eye[0] + shaken[0], eye[1] + shaken[1], eye[2] + shaken[2]],
		to: [to[0] + 0.6 * shaken[0], to[1] - 0.8 * shaken[1], to[2]],
		fov: begins.fov + (ends.fov - begins.fov) * much,
	};
}
