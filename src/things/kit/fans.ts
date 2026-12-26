/** A fan such as cools a computer: a square frame, its blades, and a ring that may shine. */
import { raised } from "../../algorithms/solid";
import type { StuffName } from "../../parts/household/kinds";
import { type Heap, patch, ringOf, round, roundOf, sheet } from "./heap";
import type { To } from "./soft";

/** How many blades it has, and how many sides what is round on it. */
const BLADES = 7;
const ROUND = 20;
/** Metres: none is deeper; and how deep one is, as a share of its size: so each is the same as any other but for its size. */
export const DEEP = 0.025;
const THICK = 0.178;
/** How far its hole goes from its middle, as a share of its size. */
export const HOLE = 0.47;

/**
 * One so large, about the middle of its front, which looks along +z before it is moved. `lit`: the name and the stuff of its
 * ring, if it has one.
 */
export function fan(
	into: Heap,
	size: number,
	to: To,
	{
		lit,
		frame = "dark-plastic",
	}: {
		lit?: readonly [name: string, stuff: StuffName];
		/** Nothing, if it is in something that has a hole for it. */
		frame?: StuffName | "none";
	} = {},
) {
	const far = size * (lit ? HOLE - 0.04 : HOLE);
	const deep = Math.min(DEEP, size * THICK);
	into.moved(() => {
		if (frame !== "none")
			raised(
				into.of(frame),
				[
					roundOf([0, 0], [size, size], size * 0.08, 2),
					ringOf([0, 0], far, ROUND),
				],
				[-deep, 0],
				{ flush: true },
			);
		// (Made upright, and laid down so that its lid looks ahead.)
		into.moved(
			() =>
				round(
					into.of("graphite"),
					[0, 0],
					[-deep * 0.8, -deep * 0.08],
					size * 0.155,
					{
						sides: 9,
						lid: true,
					},
				),
			([a, b, c]) => [a, -c, b],
		);
		const each = (Math.PI * 2) / BLADES;
		for (let i = 0; i < BLADES; i++) {
			// (Each is bowed forward, and slants from its fore edge to its hind one.)
			const [from, near, tip] = [i * each, size * 0.14, far * 0.97];
			const edge = (start: number) =>
				[0, 0.5, 1].map((t) => {
					const at = from + start + each * 0.42 * t * t;
					const r = near + (tip - near) * t;
					return [r * Math.cos(at), r * Math.sin(at)] as const;
				});
			const outline = [...edge(0), ...edge(each * 0.72).toReversed()];
			into.moved(
				() => {
					const out = into.of("graphite");
					sheet(out, [outline], 0);
					sheet(out, [outline], -deep * 0.008, -1);
				},
				([x, y, z]) => {
					const turn = Math.atan2(y, x) - from;
					const own = turn - Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
					return [x, y, z - deep * (0.16 + 0.45 * (own / each))];
				},
			);
		}
		if (!lit) return;
		sheet(
			into.of(lit[1], lit[0]),
			[ringOf([0, 0], size * 0.485, ROUND), ringOf([0, 0], far, ROUND)],
			0.0008,
		);
	}, to);
}

/** Holes for air, drawn: dark bars side by side in a rectangle about a place, on a face that looks along +z at `far`. */
export function vents(
	into: Heap,
	[x, y]: readonly [number, number],
	[wide, high]: readonly [number, number],
	far: number,
	{
		each = 0.009,
		upright = false,
		stuff = "well",
		look = 1,
	}: {
		each?: number;
		upright?: boolean;
		stuff?: StuffName;
		look?: 1 | -1;
	} = {},
) {
	const long = upright ? wide : high;
	const many = Math.max(1, Math.round(long / each));
	const step = long / many;
	for (let i = 0; i < many; i++) {
		const at = -long / 2 + step * (i + 0.5);
		const [a, b] = [at - step * 0.24, at + step * 0.24];
		if (upright)
			patch(
				into.of(stuff),
				[x + a, y - high / 2],
				[x + b, y + high / 2],
				far,
				look,
			);
		else
			patch(
				into.of(stuff),
				[x - wide / 2, y + a],
				[x + wide / 2, y + b],
				far,
				look,
			);
	}
}
