/**
 * What a floor is like, in layers of numbers: how it is laid, what its face is like, its plan of colours, and what has come
 * onto it since. Metres all of it. A colour is the place that it has in a list of eight, which whoever has the floor brings
 * along (`Tone`). Whoever draws a floor reads this and nothing else, so it knows of no kind of floor by its name.
 */
import type { LayingName } from "./laying";
import type { Plan } from "./plans";
import type { Water } from "./water";

/** The places in the list of colours that mean something: what most of it is of, a line along its edge, what a mat is bound with, and what lies between the pieces. */
export const tones = { own: 0, line: 1, hem: 6, joint: 7 } as const;
export const TONES = 8;

export type Laid = {
	/** By a table (./laying.ts), or each piece round one of many points: in order it has six sides, and out of it as broken stone has. */
	by: LayingName | "points";
	/** How large a cell of the table is, or how far apart the points are. */
	unit: readonly [number, number];
	/** By how much of a piece each row begins otherwise, as boards do; 0 to 1. */
	slides?: number;
	/** Where its first piece begins; and radians that all of it is turned about that. */
	from?: readonly [x: number, z: number];
	turned?: number;
	/** It is set in bows across the way, each so many metres wide. */
	bows?: number;
	/** Of points: how far off their places they are, 0 to 1; and how round each piece is, 0 to 1. */
	loose?: number;
	rounded?: number;
	/** Metres between two pieces, how deep that is, and over how many metres a piece falls off towards it. */
	joint: number;
	deep: number;
	bevel: number;
	/** How far one is tilted next to another, and how much lighter or darker one is. */
	tilts?: number;
	varies?: number;
	/** Every other one is of the second colour, or each is of any of the first seven. */
	colours?: "turns" | "any";
	/** Metres of cloth along the long sides of each. */
	hem?: number;
};
/** Fibres that run along a piece: how many times as long as wide, how wide, how much they show, and how high they are. */
type Grain = { long: number; wide: number; shows: number; high: number };
type Mottle = { wide: number; shows: number; high: number };
/** Something that comes again and again on its face. */
export const stamps = [
	"dots",
	"weave",
	"lozenges",
	"ribs",
	"waves",
	"bars",
] as const;
export type Stamp = {
	as: (typeof stamps)[number];
	pitch: number;
	high: number;
	shows: number;
};
export type Pile = {
	high: number;
	/** Metres from tuft to tuft, and how much of that a tuft is thick. */
	pitch: number;
	thick: number;
	/** 0: cut off, 1: each a loop. */
	loops: number;
	/** How far a tuft's own tip is from where it would be. */
	splays: number;
	/** Metres that they lean at their tips, how wildly, and over how many metres that changes. */
	leans: number;
	wild: number;
	over: number;
	/** Metres between the lines that were drawn over it to and fro, as by who has cleaned it. */
	lines?: number;
	/** Metres that a tile of it is wide, each turned by a quarter from the next. */
	tiles?: number;
	/** How much one lot of wool differs from the next. */
	lots: number;
};
export type Surface = {
	/** All of it, from edge to edge, about its middle; how round its corners are, or that it is an oval. */
	size: readonly [wide: number, long: number];
	corner: number;
	oval?: true;
	laid?: Laid;
	grain?: Grain;
	mottle?: Mottle;
	stamp?: Stamp;
	/** 0, a mirror, to 1. */
	rough: number;
	/** How much light its fluff catches, how much water it draws in, and whether it is metal: 0 to 1. */
	sheen?: number;
	pores: number;
	metal?: number;
	/** How much light goes into it and comes out elsewhere, as in snow. */
	through?: number;
	/** Crystals: how wide, how many of them one sees shine, and how brightly. */
	glints?: { wide: number; many: number; bright: number };
	plan?: Plan;
	/** A line along both sides of it, from so far in to so far. */
	line?: readonly [from: number, to: number];
	pile?: Pile;
	/** How wet all of it is, 0 to 1. */
	wet?: number;
	/** Where feet have worn it paler and smoother, 0 to 1. */
	worn?: number;
	/** How high it lies, and the water in its hollows. */
	heights?: Water;
};

/** Metres that its tufts lean out over the edge. */
export const beyond = ({ pile }: Pick<Surface, "pile">) =>
	pile && pile.high > 0.02
		? Math.min(0.06, pile.leans * (1 + 1.5 * pile.wild))
		: 0;
/** Metres in from its edge, or out of it if that is less than 0. */
export function inFrom(
	{ size, corner, oval }: Pick<Surface, "size" | "corner" | "oval">,
	x: number,
	z: number,
) {
	const [a, b] = [size[0] / 2, size[1] / 2];
	if (oval) {
		const far = Math.hypot(x / a, z / b);
		return (1 - far) * Math.min(a, b);
	}
	const [p, q] = [Math.abs(x) - a + corner, Math.abs(z) - b + corner];
	return (
		corner -
		Math.hypot(Math.max(p, 0), Math.max(q, 0)) -
		Math.min(Math.max(p, q), 0)
	);
}
