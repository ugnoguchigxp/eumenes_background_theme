/** What all that takes one up or down has in common. */
import type { Built, Rgb } from "../house/pieces";
import type { V } from "../vector";

/** A piece that moves by itself: where it is at a second, from where it was built. The same second has it at the same place. */
export type Moving = { shape: Built; at(second: number): V };
/**
 * One way up: its foot lies at 0 and it goes up towards -z, `wide` across with all that belongs to it, `long` metres to
 * where one steps off, `rise` metres higher.
 */
export type Climb = {
	shape: Built;
	/** What one sees through. */
	panes: Built;
	moves: readonly Moving[];
	wide: number;
	long: number;
	rise: number;
	/** How high one stands there, if one can. */
	stands(x: number, z: number): number | undefined;
};
export type Paint = Rgb;
/** Of what steps and slopes there are. */
export const steps = ["wood", "stone", "concrete", "steel"] as const;
/** What keeps one from falling off at the side: iron bars, rails, sheets of steel, glass; or the wall that is there. */
export const guards = ["iron", "rails", "panel", "glass", "wall"] as const;
export type Guard = (typeof guards)[number];
