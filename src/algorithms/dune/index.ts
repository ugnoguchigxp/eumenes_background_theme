/**
 * Dunes as the wind lays them. `dune(values, seed)` gives the land; it reads nothing but the algorithms' own files,
 * and needs no page and no worker.
 */
import type { Field } from "../field";
import type { DuneKind } from "./kinds";
import { check, checkMade } from "./limits";
import { grow } from "./sand";

export { heightAt, type Field } from "../field";
export { duneKinds, type DuneKind, type Swell } from "./kinds";

/**
 * The dunes of this kind for this seed, the wind blowing toward +x. Each edge meets the opposite one: `heightAt` goes
 * on over them without end. The same values and seed lay the same dunes on the same engine. Values that no sound
 * dunes come of are told of (./limits.ts).
 */
export function dune(kind: DuneKind, seed: number): Field {
	check(kind, seed);
	const { cells, metres } = kind;
	const height = grow(kind, seed);
	checkMade(height);
	return { cells, metres, height, repeats: true };
}
