/** What a stage at a station is made of: the station's own plan, and the land behind it. */
import {
	type GroundPlan,
	planned as groundPlanned,
} from "../../algorithms/grounds";
import { built, type Built } from "../../algorithms/house/pieces";
import {
	GROUND,
	laid,
	planned,
	type StationPlan,
	without,
} from "../../algorithms/station";
import type { StagePlan } from "../../play";
import type { Walks } from "../grounds/overhead";

export type StationSet = {
	plan: StationPlan;
	behind: GroundPlan;
	walks: Walks;
	shots: StagePlan["shots"];
};
/** How high one stands there, from the top of the rails: on a platform, or beside the rails. */
export function standsOn({ platforms }: StationPlan, x: number, z: number) {
	const on = platforms.find(
		(it) => z <= it.front && z >= it.back && x >= it.x[0] && x <= it.x[1],
	);
	return on ? on.high : GROUND;
}
/** So far one sees the line go, to either side. */
const LINE = 420;
/** The ground that the rails and the platforms lie on. */
export function yardOf({ platforms, tracks, holes, crossings }: StationPlan) {
	const zs = [
		...platforms.flatMap(({ front, back }) => [front, back]),
		...tracks.map(({ z }) => z),
		...crossings.flatMap((it) => it.z),
	];
	const [low, high] = [Math.min(...zs) - 1.6, Math.max(...zs) + 3.4];
	const shape: Built = built();
	for (const it of without({ x: [-LINE, LINE], z: [low, high] }, holes))
		laid(shape, it, 0.012, {
			stuff: "ballast",
			tint: [0.43, 0.41, 0.375],
			seed: 77,
		});
	return {
		shape,
		within: (_: number, z: number) => Math.min(z - low, high - z),
	};
}

export function stationSet(
	_: string,
	values: Readonly<Record<string, unknown>> = {},
): StationSet {
	const own = planned(values, 7);
	const plan = {
		...own,
		tracks: own.tracks.map((it) => ({
			...it,
			x: [it.stops ? it.x[0] : -LINE, LINE] as const,
		})),
	};
	const behind = groundPlanned(
		"square",
		{
			town: "none",
			beyond: "hills",
			trees: "none",
			lamps: "none",
			benches: 0,
			bins: 0,
			planters: 0,
			floor: "gravel",
		},
		7,
	);
	return {
		plan,
		behind,
		walks: { marks: {}, ways: [], seats: {} },
		shots: {
			wide: { means: "", eye: [0, 2.5, 9], to: [0, 2, -4], fov: 40 },
			medium: { means: "", eye: [0, 2.5, 9], to: [0, 2, -4], fov: 40 },
			above: { means: "", eye: [0, 6, 9], to: [0, 2, -4], fov: 40 },
		},
	};
}
