import {
	both,
	counted,
	listed,
	placed,
	positive,
	seeded,
	within,
} from "../limits";
import type { V } from "../vector";
import type { Breaks, Columns, Foot } from "./shape";

/** Corners of one piece; feet, places of a line or columns: more than anything here has, and still made in some seconds. */
const CORNERS = 1_000_000;
const MANY = 1000;
const COLUMNS = 10_000;

/** How a face is broken. Blocks that stand out further than they are wide, or than the piece allows, turn its face over. */
function broken({ block, push, step, seed }: Breaks, most: number) {
	both("block", block, 0, Infinity);
	for (const wide of block) positive("block", wide);
	within("push", push, 0, Math.min(most, ...block));
	positive("step", step);
	seeded(seed);
}
/** The corners a piece comes to, before it is begun. */
export const fits = (columns: number, rows: number) =>
	within(
		"corners of a piece (a larger step helps)",
		columns * rows,
		0,
		CORNERS,
	);

/** Stops feet that no wall and no columns could stand on, before anything is counted from them. */
export function checkFeet(feet: readonly Foot[]) {
	listed("feet", feet, 2, MANY);
	for (const { x, z, low, high, back } of feet) {
		for (const [name, value] of Object.entries({ x, z, low, high }))
			placed(`a foot's ${name}`, value);
		if (back) listed("places of a foot's back", back, 2, MANY);
	}
}
/** What is wrong with a foot, if anything is. (Told of by `meshOf`: a theme may have such feet under its ground.) */
export function wrongFoot(feet: readonly Foot[]) {
	for (const { low, high, rough = 1 } of feet) {
		if (!(high > low))
			return `a foot's high ${high} is not over its low ${low}`;
		if (!(rough >= 0 && rough <= 1))
			return `a foot's rough goes from 0 to 1, not ${rough}`;
	}
	return undefined;
}
/** The same for what the feet come to: `long` metres, and `tall` at most. */
export function footed(long: number, tall: number) {
	positive("the way along the feet", long);
	positive("the height over the feet", tall);
}
export function checkWall(breaks: Breaks & { lean: number }, tall: number) {
	broken(breaks, tall / 2);
	within("lean", breaks.lean, -0.5, 1);
}
export function checkStack(
	{
		high,
		wide,
		stretch,
		...where
	}: Record<"x" | "z" | "low" | "high" | "wide" | "stretch" | "turn", number>,
	breaks: Breaks,
) {
	for (const [name, value] of Object.entries(where)) placed(name, value);
	positive("high", high);
	positive("wide", wide);
	within("stretch", stretch, 0.4, 2.5);
	broken(breaks, wide);
}
export function checkLimb(
	line: readonly (readonly [V, number])[],
	breaks: Breaks,
) {
	listed("places of a line", line, 2, MANY);
	for (const [at, radius] of line) {
		listed("numbers of a place", at, 3, 3);
		for (const value of at) placed("a place of a line", value);
		positive("a limb's radius", radius);
	}
	broken(breaks, Math.min(...line.map(([, radius]) => radius)));
}
export function checkColumns(
	{ wide, deep, seed, ragged, under }: Required<Columns>,
	long: number,
	tallest: number,
) {
	positive("wide", wide);
	counted("deep", deep, 1, COLUMNS);
	seeded(seed);
	within("columns", (long / wide) * deep, 0, COLUMNS);
	// (The lowest row is just over half as high as the feet ask: lower, and it would end under its own foot.)
	within("under", under, 0, tallest);
	within("ragged", ragged, 0, tallest * 0.57 + under);
}
