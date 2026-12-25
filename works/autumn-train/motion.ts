import { keyframes } from "../../film/animation";

const turn = keyframes([
	[5, 0],
	[6.8, 1],
]);
const smile = keyframes([
	[7, 0],
	[8.35, 1],
	[11, 0.92],
	[15, 0.64],
]);
const push = keyframes([
	[8, 0],
	[14.8, 1],
]);
/** Camera and actor are in the same carriage. The light flickers as trees pass. */
export function motion(t: number) {
	const p = push(t);
	return {
		turn: turn(t),
		smile: smile(t),
		push: p,
		sway: 0.004 * Math.sin(4.35 * t) + 0.0015 * Math.sin(11 * t),
		sun:
			1 -
			0.35 * Math.pow(Math.max(0, Math.sin(2.63 * t) * Math.cos(t * 0.7)), 6),
	};
}
