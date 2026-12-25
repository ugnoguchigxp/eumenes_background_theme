/** What may lie on a thing that stands somewhere, as a table: found by its shape, so that it holds whatever is asked of it. */
import type { V } from "../algorithms/vector";
import type { Tabletop } from "../play";
import type { Thing } from "../things/kit/thing";

/** Metres that a top's edge may be rounded off, and that two of its boards are apart. */
const ROUNDED = 0.012;
const APART = 0.01;
/** How much of what lies on a top may stand out over its edge. */
const OVER = 0.2;
/** How far one looks for its edge, by steps of how many metres. */
const FAR = 3;
const STEP = 0.02;
/**
 * What is larger is carried before one's belly, in both arms: it would go through the edge of a top that is higher than
 * that, and so nothing larger lies there.
 */
const BELLY = 0.85;
const SMALL = 0.25;
/** Where the feet of whoever stands before it would get under it: how far aside and how high, and how far as seen from its place. */
const FEET = [-0.15, -0.08, 0, 0.08, 0.15] as const;
const TOES = 0.02;
const UNDER = -0.05;

type Face = readonly [V, V, V];
const facesOf = ({ parts }: Thing) =>
	parts.flatMap(({ shape: { position, index } }) =>
		Array.from(
			{ length: index.length / 3 },
			(_, i) =>
				[0, 1, 2].map((k) => {
					const at = index[i * 3 + k]! * 3;
					return [position[at]!, position[at + 1]!, position[at + 2]!];
				}) as unknown as Face,
		),
	);
/** Where a line along `along` through a place of the two other ways goes through a face, if it does. */
function through(face: Face, along: 1 | 2, x: number, other: number) {
	const b = along === 1 ? 2 : 1;
	const share = face.map((_, i) => {
		const [p, q] = [face[(i + 1) % 3]!, face[(i + 2) % 3]!];
		return (q[0] - p[0]) * (other - p[b]) - (q[b] - p[b]) * (x - p[0]);
	});
	const all = share.reduce((sum, it) => sum + it, 0);
	if (!all || !(share.every((it) => it >= 0) || share.every((it) => it <= 0)))
		return undefined;
	return face.reduce((sum, at, i) => sum + (at[along] * share[i]!) / all, 0);
}

/** How high a thing's top is, and how large another may be that lies on it over its place; nothing, if it has none there. */
export function bearingOf(thing: Thing): Tabletop | undefined {
	const high = thing.spots?.top?.at[1];
	if (high === undefined) return undefined;
	const faces = facesOf(thing);
	const top = faces.filter((face) => face.every(([, y]) => y > high - ROUNDED));
	const over = (x: number, z: number) =>
		[0, -APART, APART].some((by) =>
			top.some((face) => through(face, 1, x, z + by) !== undefined),
		);
	const far = (x: number, z: number) => {
		let steps = 0;
		while (steps * STEP < FAR && over(x * steps * STEP, z * steps * STEP))
			steps++;
		return Math.max(0, steps - 1) * STEP;
	};
	const most = (...ways: number[]) => (2 * Math.min(...ways)) / (1 - 2 * OVER);
	const aside = Math.min(far(1, 0), far(-1, 0));
	const wide = most(aside);
	const deep = Math.min(
		most(far(0, 1), far(0, -1)),
		high > BELLY ? SMALL : Infinity,
	);
	if (!wide || !deep) return undefined;
	const closed = FEET.some((x) =>
		faces.some((face) => (through(face, 2, x, TOES) ?? -FAR) > UNDER),
	);
	return { high, wide, deep, aside, ...(closed && { closed }) };
}
