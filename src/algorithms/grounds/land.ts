/** The land round a square, in numbers alone: level where one is, and beyond it hills, mountains, water or a town. */
import { type Field, heightAt } from "../field";
import { mountain, mountainKinds } from "../mountain";
import { fbm2 } from "../value-noise";
import { clamp, mix, smooth } from "../vector";
import { type Layout, layouts } from "./layouts";
import type { GroundPlan } from "./plan";
import { standsAt } from "./plan";

/** So far below what one stands on is the water: before a quay, and before a shore. */
export const WATER = { quay: -1.35, shore: -2.6 } as const;
/** The mountains' own field: metres along its side, and so far off is its middle. */
const [MASSIF, OFF] = [9000, 5200] as const;
/** All squares have the same mountains behind them: they take a second or two to make. */
let massif: Field | undefined;
const mountains = () =>
	(massif ??= mountain(
		{ ...mountainKinds.range, metres: MASSIF, cells: 128 },
		41,
	));

/** Within so many metres of the middle nothing rises or falls but steps, a quay and a shore. */
const LEVEL = 34;
export type Land = {
	/** How high the ground is, under water too. */
	at(x: number, z: number): number;
	/** Metres in from the edge of what is paved. */
	paved(x: number, z: number): number;
	/** Metres from the shore, less than 0 in the water; and how thick the woods are, 0 to 1. */
	dry(x: number, z: number): number;
	woods(x: number, z: number): number;
	/** How high the water stands, if there is any. */
	water?: number;
};
export function landOf(plan: GroundPlan): Land {
	const { beyond } = plan.scenery;
	const layout: Layout = layouts[plan.layout];
	const stands = standsAt(plan);
	const { quay } = layout;
	const { seed } = plan;
	const wet = !!quay || beyond === "sea" || beyond === "lake";
	const water = wet ? (quay ? WATER.quay : WATER.shore) : undefined;
	const far = beyond === "mountains" ? mountains() : undefined;
	/** A shore lies behind all houses and all paving, and at the least so far off: it winds a little, and slopes for some metres. */
	const shoreAt =
		13 +
		Math.max(
			27,
			layout.ends ?? 0,
			...plan.houses.flatMap(({ z, turn, asked: { wide, deep } }) =>
				[-0.5, 0.5].map(
					(side) =>
						Math.max(0, deep * Math.cos(turn)) +
						side * wide * Math.sin(turn) -
						z,
				),
			),
		);
	/** Metres in from the water. */
	const dry = (x: number, z: number) => {
		if (!wet) return 99;
		if (quay) {
			// Along the quay's edge, and along its arm; far off the shore bends back, and round a lake.
			const near = Math.max(
				z - quay.z,
				Math.min(quay.from - x, Math.max(z + 90, quay.from - 14 - x)),
			);
			const coast = z + 90 - x - 60 * fbm2(x / 90, z / 90, seed + 3);
			return beyond === "lake" || beyond === "mountains" || beyond === "hills"
				? Math.max(near, -z - 260 + 60 * fbm2(x / 80, 3, seed + 5), x - 240)
				: Math.max(near, Math.min(coast, -x - 40) * 0.6);
		}
		const shore = z + shoreAt + 7 * (fbm2(x / 40, 0.5, seed + 3) - 0.5);
		const side = Math.max(0, Math.abs(x) - 60) * 0.12;
		return beyond === "lake"
			? Math.max(
					shore,
					-z - 330 + 90 * fbm2(x / 110, 3, seed + 5),
					Math.abs(x) - 300,
				)
			: shore - side;
	};
	// (Fields go up a little behind: or one would not see them.)
	const slope =
		beyond === "fields"
			? 0.75
			: beyond === "none" || beyond === "city"
				? 0.12
				: 1;
	return {
		water,
		dry,
		paved: layout.paved,
		at(x, z) {
			const near = stands(x, z);
			const inland = wet ? dry(x, z) : 99;
			let high = near;
			// (A quay goes straight down; a shore, and the coast that a quay ends at, slopes.)
			const sheer = quay && Math.abs(x) < 60 && z > -60;
			if (sheer) high = inland < 0 ? Math.max(-6, -3.2 + inland * 0.1) : near;
			else if (inland < 9)
				high = mix(
					Math.max(-24, -4 + inland * 0.12),
					near,
					smooth(0, 9, inland),
				);
			const off = Math.hypot(x, z);
			if (off < LEVEL) return high;
			const land = wet ? smooth(6, 90, inland) : 1;
			const hill =
				land *
				slope *
				(smooth(LEVEL, 520, off) *
					mix(18, 85, fbm2(x / 260, z / 260, seed + 7)) +
					smooth(LEVEL, 160, off) * 7 * fbm2(x / 45, z / 45, seed + 8));
			// (Behind whoever watches it need not be anything.)
			const rock = far
				? Math.max(0, heightAt(far, x, z + OFF)) * smooth(600, 2600, off) * 1.05
				: 0;
			return high + hill + rock;
		},
		woods(x, z) {
			const off = Math.hypot(x, z);
			if (off < 26 || (wet && dry(x, z) < 6)) return 0;
			const thick =
				beyond === "forest"
					? smooth(27, 38, off)
					: beyond === "fields"
						? // (Only here and there a copse.)
							smooth(60, 150, off) *
							smooth(0.6, 0.66, fbm2(x / 34, z / 34, seed + 9))
						: beyond === "none" || beyond === "city"
							? smooth(90, 420, off) *
								smooth(0.55, 0.62, fbm2(x / 120, z / 120, seed + 9)) *
								(beyond === "none" ? 0 : 0.8)
							: smooth(30, 90, off) *
								smooth(0.42, 0.56, fbm2(x / 70, z / 70, seed + 9));
			// (In a dry land there is little of it.)
			return clamp(plan.scenery.town === "adobe" ? 0.3 * thick : thick);
		},
	};
}
