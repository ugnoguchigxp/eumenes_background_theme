/** What is soft on things to sit and lie on: cushions, pillows and cloth that hangs over an edge. */
import {
	bent,
	boxed,
	cornered,
	curve,
	meshOf,
	type Outline,
	rounds,
	type Solid,
	type V,
} from "../../algorithms/solid";
import type { StuffName } from "../../parts/household/kinds";
import type { Part } from "./thing";

/** What they may be covered with, and what goes with each. */
export const cloths = [
	"upholstery",
	"felt",
	"nap-blue",
	"cushion-red",
] as const;
export const covers = [...cloths, "brown-leather"] as const;
export type Cover = (typeof covers)[number];
export const beside: Record<Cover, StuffName> = {
	upholstery: "nap-blue",
	felt: "upholstery",
	"nap-blue": "upholstery",
	"cushion-red": "upholstery",
	"brown-leather": "felt",
};

/** Where a piece goes that is made on the floor over the middle: it may be turned there, but not be the other way round. */
export type To = (at: V) => V;
export const moved =
	(x: number, y: number, z: number): To =>
	([a, b, c]) => [a + x, b + y, c + z];
/** Stood up, so that its upper side looks ahead: its foot at y = 0, and its back at z = 0. */
export const stoodUp =
	(deep: number): To =>
	([x, y, z]) => [x, deep / 2 - z, y];
/** One after the other. */
export const inOrder =
	(...all: readonly To[]): To =>
	(at) =>
		all.reduce((own, to) => to(own), at);
/** Leans back about the line along x that goes through a place, so many radians. */
export const leant = (by: number, [, high, far]: V): To => {
	const [c, s] = [Math.cos(by), Math.sin(by)];
	return ([x, y, z]) => [
		x,
		high + c * (y - high) + s * (z - far),
		far - s * (y - high) + c * (z - far),
	];
};
/** Adds something, and moves that alone. */
export function put(out: Solid, make: () => void, to: To) {
	const first = out.position.length / 3;
	make();
	bent(out, to, first);
}

/** A cushion like a box, its foot at y = 0; `crown`: how much higher its middle is than its edges, of `high`; `steps`: round each corner. */
export function cushion(
	out: Solid,
	[wide, high, deep]: V,
	to: To,
	{
		round = 0.02,
		crown = 0.012,
		steps = 3,
	}: { round?: number; crown?: number; steps?: number } = {},
) {
	const half = Math.min(wide, deep) / 2;
	const edge = high - crown;
	const own = Math.min(round, edge * 0.45, half * 0.4);
	put(
		out,
		() =>
			boxed(
				out,
				cornered(wide, deep, Math.min(own * 1.3 + 0.004, half), steps),
				rounds(
					[
						[-0.3 * half, 0],
						[0, 0, own * 0.7],
						[0, edge, own],
						// (So round that no line is seen where it bends.)
						[-0.32 * half, edge + 0.75 * crown, 9],
						[-0.6 * half, high, 9],
						[-0.9 * half, high],
					],
					steps,
				),
			),
		to,
	);
}
/** Of a cushion so large, how wide and deep the middle is where it is flat. */
export const flatOf = (wide: number, deep: number) => {
	const less = 1.24 * (Math.min(wide, deep) / 2);
	return { wide: wide - less, deep: deep - less };
};

/** Nearly a rectangle, its sides a little bowed; drawn in, it is as much smaller all over. */
function bowed(wide: number, deep: number, sides = 32): Outline {
	const half = Math.min(wide, deep) / 2;
	const power = 5;
	return (inward) => {
		const k = 1 - inward / half;
		return Array.from({ length: sides }, (_, i) => {
			const turn = ((i + 0.5) / sides) * Math.PI * 2;
			const [c, s] = [Math.cos(turn), Math.sin(turn)];
			// (Close together at its corners, and far apart where it is all but straight.)
			const [x, z] = [c, s].map(
				(v) => Math.sign(v) * Math.abs(v) ** (2 / power),
			) as [number, number];
			const [a, b] = [
				(Math.sign(x) * Math.abs(x) ** (power - 1)) / wide,
				(Math.sign(z) * Math.abs(z) ** (power - 1)) / deep,
			];
			const long = Math.hypot(a, b);
			return {
				at: [((k * wide) / 2) * x, ((k * deep) / 2) * z] as const,
				look: [a / long, b / long] as const,
			};
		});
	};
}
/** A pillow, full in the middle and thin at its seam, its foot at y = 0. */
export function pillow(out: Solid, [wide, high, deep]: V, to: To) {
	const half = Math.min(wide, deep) / 2;
	const thin: To = ([x, y, z]) => {
		const corner = ((2 * x) / wide) ** 4 * ((2 * z) / deep) ** 4;
		return [x, high / 2 + (y - high / 2) * (1 - 0.6 * corner), z];
	};
	put(
		out,
		() =>
			boxed(
				out,
				bowed(wide, deep),
				curve(
					[
						[-0.92 * half, 0],
						[-0.45 * half, 0.07 * high],
						[-0.1 * half, 0.32 * high],
						[0, 0.5 * high],
						[-0.1 * half, 0.68 * high],
						[-0.45 * half, 0.93 * high],
						[-0.92 * half, high],
					],
					14,
				),
			),
		inOrder(thin, to),
	);
}

/** The same outline with places all along its sides, about so far apart: what goes round it can wave there. */
export function combed(outline: Outline, each: number): Outline {
	const plain = outline(0);
	const next = <T>(all: readonly T[], i: number) => all[(i + 1) % all.length]!;
	const counts = plain.map(({ at: [x, z] }, i) => {
		const [a, b] = next(plain, i).at;
		return Math.max(1, Math.round(Math.hypot(a - x, b - z) / each));
	});
	return (inward) => {
		const own = outline(inward);
		return own.flatMap((from, i) => {
			const to = next(own, i);
			return Array.from({ length: counts[i]! }, (_, k) => {
				const t = k / counts[i]!;
				const between = (one: "at" | "look") =>
					[0, 1].map((n) => from[one][n]! * (1 - t) + to[one][n]! * t) as [
						number,
						number,
					];
				const [a, b] = between("look");
				const long = Math.hypot(a, b);
				return { at: between("at"), look: [a / long, b / long] as const };
			});
		});
	};
}

/** The parts of a thing out of its boxes, by name and stuff: those that nothing was put into are not there. */
export const partsOf = (
	all: readonly (readonly [name: string, stuff: StuffName, box: Solid])[],
): Part[] =>
	all.flatMap(([name, stuff, box]) =>
		box.index.length ? [{ name, stuff, shape: meshOf(box) }] : [],
	);
