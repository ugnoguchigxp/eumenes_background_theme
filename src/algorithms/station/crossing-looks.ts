/** How each time built what leads over the rails and under them, and the low walls between those who walk there and those who ride. */
import {
	type Built,
	type Frame,
	type Of,
	type P,
	type Rgb,
	toned,
} from "../house/pieces";
import { oblong, swept } from "../house/swept";
import type { V } from "../vector";
import type { Walls } from "./gallery";
import type { Era, Land } from "./values";

export type Style = {
	/** The walls, the windows and the roof; without them there is a parapet alone. */
	walls: Walls | "lattice" | "slabs";
	girder: "lattice" | "beam";
	pier: "iron" | "rail" | "steel" | "concrete";
	floor: Of;
};
export const concrete: Of = {
	stuff: "concrete",
	tint: [0.55, 0.545, 0.525],
	seed: 71,
};
const planks: Of = { stuff: "planks", tint: [0.42, 0.375, 0.32], seed: 72 };
const plain: Of = { stuff: "paint", tint: [0.62, 0.615, 0.59], seed: 73 };
export const styleOf = (land: Land, built: Era, paint: Rgb): Style => {
	const steel = {
		stuff: "folded",
		tint: [0.55, 0.57, 0.58],
		seed: 75,
	} as const;
	if (built === "1900")
		return land === "west"
			? { walls: "lattice", girder: "lattice", pier: "iron", floor: planks }
			: {
					walls: {
						of: "boards",
						tint: [0.47, 0.43, 0.36],
						inner: [0.55, 0.52, 0.45],
						paint,
						roof: {
							kind: "gable",
							of: { stuff: "corrugated", tint: [0.45, 0.44, 0.42], seed: 74 },
							under: { stuff: "planks", tint: [0.48, 0.43, 0.36], seed: 76 },
						},
						bay: 1.82,
					},
					girder: "lattice",
					pier: "iron",
					floor: planks,
				};
	if (built === "1950")
		return land === "west"
			? { walls: "slabs", girder: "beam", pier: "concrete", floor: concrete }
			: {
					walls: {
						of: "boards",
						tint: [0.56, 0.53, 0.45],
						inner: [0.6, 0.575, 0.5],
						paint,
						roof: {
							kind: "gable",
							of: { stuff: "corrugated", tint: [0.47, 0.46, 0.45], seed: 74 },
							under: { stuff: "planks", tint: [0.52, 0.48, 0.41], seed: 76 },
						},
						bay: 1.82,
					},
					girder: "beam",
					pier: "rail",
					floor: concrete,
				};
	return {
		walls: {
			of: built === "now" ? "glass" : "sheets",
			tint:
				built === "now"
					? [0.6, 0.605, 0.6]
					: land === "west"
						? toned(paint, 1.05)
						: [0.6, 0.6, 0.575],
			inner: [0.63, 0.625, 0.6],
			paint: built === "now" ? [0.56, 0.57, 0.57] : paint,
			roof: { kind: "flat", of: steel, under: { ...plain, seed: 77 } },
			bay: built === "now" ? 2.4 : 2,
		},
		girder: "beam",
		pier: "steel",
		floor: { stuff: "plaster", tint: [0.5, 0.5, 0.485], seed: 78 },
	};
};

/** The low walls between stairs and an escalator beside them. */
export function parted(
	shape: Built,
	f: Frame,
	parts: readonly number[],
	line: readonly P[],
	of: Of,
	style: Style,
) {
	for (const x of parts)
		swept(
			shape,
			f,
			line.map(([far, y], i): V => [
				x,
				y + 0.24,
				-far + (i ? (i === line.length - 1 ? 0.03 : 0) : -0.03),
			]),
			oblong(0.13, 1.4),
			typeof style.walls === "string"
				? of
				: { stuff: "paint", tint: style.walls.inner, seed: 94 },
			{ ends: true },
		);
}
