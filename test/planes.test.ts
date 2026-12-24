/** What looks for faces in one plane finds them, and only where they are to be seen. */
import { expect, test } from "bun:test";
import { STRIDE } from "../src/parts/megacity/kinds";
import { flickers, walked } from "./planes";

const Kind = { wall: 0, trim: 1, glass: 2 };
type Put = readonly [
	kind: number,
	at: readonly [s: number, h: number, u: number],
	size: readonly [number, number, number],
];
/** What flickers where these boxes stand along a straight way. */
function found(...boxes: Put[]) {
	const rows = boxes.flatMap(([kind, [s, h, u], size]) => {
		const row = Array.from({ length: STRIDE }, () => 0);
		[row[0], row[1], row[2]] = [s, h, u];
		[row[4], row[5], row[6]] = size;
		[row[7], row[12], row[13]] = [kind, s, u];
		return row;
	});
	const scene = walked({
		road: { at: (x) => ({ x, y: 0, z: 0 }) },
		cuts: 1,
		build: (index) => ({ origin: [0, 0], lists: index ? [] : [rows] }),
		kinds: Kind,
		plain: [],
		clear: [Kind.glass],
	});
	return flickers(scene, 0, 1);
}
/** A house's front, 5 m to the side. */
const front: Put = [Kind.wall, [12, 0, 7], [10, 6, 4]];

test("two faces in one plane are found, and none a hand's breadth apart", () => {
	expect(found(front, [Kind.trim, [12, 1, 5.5], [3, 1, 1]])).toMatchObject([
		{ area: 3, of: ["trim", "wall"] },
	]);
	expect(found(front, [Kind.trim, [12, 1, 5.44], [3, 1, 1]])).toEqual([]);
});

test("what is hidden is passed over, but not what is behind glass", () => {
	const both = [front, [Kind.trim, [12, 1, 5.5], [3, 1, 1]]] as const;
	const before = [
		[12, 0, 4],
		[24, 8, 0.2],
	] as const;
	expect(found(...both, [Kind.wall, ...before])).toEqual([]);
	expect(found(...both, [Kind.glass, ...before])).toHaveLength(1);
});
