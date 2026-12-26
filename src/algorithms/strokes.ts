/** The strokes of a shovel in numbers: for whoever plays them, and for the hole that comes open by them. */

/** Seconds of one stroke. */
export const STROKE = 2.7;
/**
 * Seconds within a stroke: when its blade strikes the ground, when a foot is on it, when it has been trodden down, from
 * when to when its handle is borne down, so that the ground heaves, when the blade is up with what is on it, when that is
 * flung off, and when all of it has come down again.
 */
export const STROKES = {
	strikes: 0.42,
	treads: 0.8,
	sunk: 1.04,
	bears: 1.14,
	heaved: 1.54,
	up: 1.86,
	flings: 2.14,
	lands: 2.64,
} as const;

/** How many strokes a hole comes open in that is so for `long` seconds, from the first of them until all has come down. */
export const strokesTo = (long: number) =>
	Math.round((long - STROKES.lands) / STROKE) + 1;
