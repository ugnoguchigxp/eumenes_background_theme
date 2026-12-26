/** The line that a section is: how far from the middle it is at a height, how high over a place, and where it is cut. */
import type { Band, Section, XY } from "./kinds";

const EPS = 1e-6;
const between = ([a, b]: XY, [c, d]: XY, t: number): XY => [
	a + (c - a) * t,
	b + (d - b) * t,
];
/** Its corners, from the floor on. */
export const cornersOf = ({ from, bands }: Pick<Section, "from" | "bands">) => [
	from,
	...bands.map(({ to }) => to),
];

/** How far from the middle its wall is at a height: where it goes back and forth there, the nearest. */
export function halfAt(section: Pick<Section, "from" | "bands">, y: number) {
	const all = cornersOf(section);
	let near = Infinity;
	for (let i = 1; i < all.length; i++) {
		const [a, b] = [all[i - 1]!, all[i]!];
		if (y < a[1] - EPS || y > b[1] + EPS) continue;
		const flat = b[1] - a[1] < EPS;
		const x = flat
			? Math.min(a[0], b[0])
			: between(a, b, (y - a[1]) / (b[1] - a[1]))[0];
		near = Math.min(near, x);
	}
	return Number.isFinite(near) ? near : 0;
}
/** How high what is over a place is, so far from the middle: the lowest of it that is higher than one's knees. */
export function overAt(section: Pick<Section, "from" | "bands">, x: number) {
	const all = cornersOf(section);
	const at = Math.abs(x);
	let low = Infinity;
	for (let i = 1; i < all.length; i++) {
		const [a, b] = [all[i - 1]!, all[i]!];
		if (Math.max(a[1], b[1]) < 1.5) continue;
		if (at > Math.max(a[0], b[0]) + EPS || at < Math.min(a[0], b[0]) - EPS)
			continue;
		const wide = b[0] - a[0];
		const y =
			Math.abs(wide) < EPS ? a[1] : between(a, b, (at - a[0]) / wide)[1];
		low = Math.min(low, y);
	}
	return Number.isFinite(low) ? low : all.at(-1)![1];
}

/** The same section with a corner more at a height, where a door ends. */
export function cutAt<S extends string>(
	section: Section<S>,
	y: number,
): Section<S> {
	const all = cornersOf(section);
	const i = section.bands.findIndex(
		(_, k) => all[k]![1] < y - EPS && all[k + 1]![1] > y + EPS,
	);
	if (i < 0) return section;
	const [a, b] = [all[i]!, all[i + 1]!];
	const own = section.bands[i]!;
	const lower: Band<S> = {
		...own,
		to: between(a, b, (y - a[1]) / (b[1] - a[1])),
	};
	const bands = section.bands.toSpliced(i, 1, lower, { ...own, smooth: true });
	const { glazed } = section;
	return {
		...section,
		bands,
		...(glazed !== undefined && { glazed: glazed > i ? glazed + 1 : glazed }),
	};
}

/** Tells of what no vehicle can be built from. */
export function soundSection(section: Section) {
	const all = cornersOf(section);
	for (const [x, y] of all)
		if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0)
			throw new RangeError(`no section has a corner at ${x}, ${y}`);
	for (let i = 1; i < all.length; i++) {
		const [a, b] = [all[i - 1]!, all[i]!];
		if (b[1] < a[1] - EPS)
			throw new RangeError("a section goes down again on its way up");
		if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-4)
			throw new RangeError("a section has a band that is no wider than a line");
	}
	if (all[0]![1] !== 0) throw new RangeError("a section begins at the floor");
	if (all.at(-1)![0] > EPS)
		throw new RangeError("a section ends in the middle of the ceiling");
}
