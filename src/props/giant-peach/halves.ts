/**
 * The giant peach cut in two from its tip to its stalk, by the plane x = 0: the halves roll away to either side, each on
 * its round back, and show their flesh and the hollow of the stone. Numbers alone; metres from the middle of the whole.
 */
import type { Mesh } from "../../algorithms/mesh";
import { add, scale, sub, unit, type V } from "../../algorithms/vector";
import { sheet } from "../sheet";
import { BELOW, downOf, facing, fruit, leaves, skin } from "./shape";

/** How far a half has rolled when the peach is as open as it gets, in radians. */
const ROLLED = 0.82;
/** The hollow of the stone: half as high and as wide as that, its middle so far below the middle, and how deep it is. */
export const HOLLOW = { wide: 0.118, low: -0.012, deep: 0.108 };
/** Where the hands pull the halves apart: down from the tip, and round from the front, in radians. */
const PULLED = { down: Math.PI * 0.22, round: Math.PI / 2 - 0.06 };
const ROWS = 44;

/** Which half: that on the side of +x, or that of -x. */
export type Side = 1 | -1;

/** Of the fruit, what is on one side. */
export const half = (side: Side): Mesh =>
	fruit(ROWS, 36, side > 0 ? 0 : Math.PI);

/** The cut face of one half: flesh, redder about the hollow. */
export function cut(side: Side): Mesh {
	// The rim goes down the front and up the back, corner by corner as the half's own edges do.
	const rim: V[] = [
		...Array.from({ length: ROWS + 1 }, (_, i) => skin(downOf(i, ROWS), 0)),
		...Array.from({ length: ROWS }, (_, i) =>
			skin(downOf(ROWS - 1 - i, ROWS), Math.PI),
		),
	].map(([, y, z]) => [0, y, z] as const);
	if (side < 0) rim.reverse();
	const { wide, low, deep } = HOLLOW;
	// From the skin (0) to the hollow's edge (1), and down to its bottom (2).
	const rings = [0, 0.05, 0.35, 0.7, 1, 1.02, 1.3, 1.6, 1.85, 2];
	return sheet(
		rings.map((ring) =>
			rim.map((edge) => {
				const angle = Math.atan2(edge[2], edge[1] - low);
				const lip: V = [
					0,
					low + wide * Math.cos(angle),
					wide * Math.sin(angle),
				];
				if (ring <= 1)
					return {
						at: add(scale(edge, 1 - ring), scale(lip, ring)),
						out: [-side, 0, 0] as V,
						much: ring < 0.06 ? 0.55 : 0.06 + 0.75 * ring ** 5,
					};
				const down = ((ring - 1) * Math.PI) / 2;
				const at: V = [
					side * deep * Math.sin(down),
					low + (lip[1] - low) * Math.cos(down),
					lip[2] * Math.cos(down),
				];
				return {
					at,
					out: unit(sub([0, low, 0], [at[0] * 1.2, at[1], at[2]])),
					much: 0.8 - 0.35 * (ring - 1),
				};
			}),
		),
	);
}
/** The leaf that goes with one half. */
export const leafOf = (side: Side): Mesh => leaves()[side > 0 ? 0 : 1]!;

/** Of each half, the places of its skin and of its cut face. */
const places: Record<Side, readonly V[]> = {
	1: placesOf(1),
	[-1]: placesOf(-1),
};
function placesOf(side: Side): V[] {
	return [half(side), cut(side)].flatMap(({ position }) =>
		Array.from({ length: position.length / 3 }, (_, i): V => [
			position[i * 3]!,
			position[i * 3 + 1]!,
			position[i * 3 + 2]!,
		]),
	);
}

/** How a half lies: turned about z by so many radians, and then moved. */
export type Lay = { x: number; y: number; turn: number };
export const laid = ([x, y, z]: V, lay: Lay): V => {
	const [s, c] = [Math.sin(lay.turn), Math.cos(lay.turn)];
	return [lay.x + x * c - y * s, lay.y + x * s + y * c, z];
};
/**
 * How a half lies when the peach is open so far, 0 to 1. It rolls on what it lies on, which is `BELOW` under the middle,
 * and never past the cut's own plane into the other.
 */
export function rolled(side: Side, much: number): Lay {
	const angle = ROLLED * Math.min(1, Math.max(0, much));
	const turned = { x: 0, y: 0, turn: -side * angle };
	let low = Infinity;
	let near = Infinity;
	for (const place of places[side]) {
		const [x, y] = laid(place, turned);
		low = Math.min(low, y);
		near = Math.min(near, side * x);
	}
	return {
		x: side * Math.max(BELOW * angle, -near),
		y: -BELOW - low,
		turn: turned.turn,
	};
}
/** Where a hand is that pulls one half: on its upper skin, and it goes with it. */
export function pulled(side: Side, much: number) {
	const { down } = PULLED;
	const round = side * PULLED.round;
	const lay = rolled(side, much);
	const into = scale(facing(down, round), -1);
	return {
		palm: laid(skin(down, round), lay),
		into: laid(into, { x: 0, y: 0, turn: lay.turn }),
	};
}
/** Where the middle of what lies in the hollows is, from the middle of the whole. */
export const INSIDE: V = [0, -0.025, 0];
