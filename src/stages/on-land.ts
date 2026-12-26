/** How high one stands on a stage that lies in open country (../places/nature): on the path there, or on the ground beside it. */
import type { Land } from "../places/nature/land";
import { PATH_HALF } from "../places/nature/lies";

/** The ground is drawn as a grid of so many metres, and even between its corners. */
const CELL = 0.5;
/** Metres over which one comes down from the path's edge onto what lies beside it. */
const EDGE = 0.4;

/** `middle`: where the stage's own lies in the land. `path`: how far off its middle that is on the stage, and how high it is there. */
export function groundOn(
	land: Land,
	[middleX, middleZ]: readonly [number, number],
	path: (x: number, z: number) => { away: number; high: number },
) {
	const corners = new Map<number, number>();
	function cornerAt(i: number, j: number) {
		const key = i * 1e5 + j;
		let own = corners.get(key);
		if (own === undefined)
			corners.set(key, (own = land.height(i * CELL, j * CELL)));
		return own;
	}
	function drawnAt(x: number, z: number) {
		const [a, b] = [x / CELL, z / CELL];
		const [i, j] = [Math.floor(a), Math.floor(b)];
		const [s, t] = [a - i, b - j];
		const along = (j: number) =>
			cornerAt(i, j) * (1 - s) + cornerAt(i + 1, j) * s;
		return along(j) * (1 - t) + along(j + 1) * t;
	}
	return (x: number, z: number) => {
		const { away, high } = path(x, z);
		const off = (away - PATH_HALF) / EDGE;
		if (off <= 0) return high;
		const ground = drawnAt(x + middleX, z + middleZ);
		return off < 1 ? high * (1 - off) + ground * off : ground;
	};
}
