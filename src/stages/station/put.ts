/** A station in the world of a stage: turned and moved, for those who watch to have before them what is played on; and how high one stands there. */
import { understood } from "../../algorithms/values";
import { stairsValues, treadsOf } from "../../algorithms/climbs";
import { built, type Built, type P } from "../../algorithms/house/pieces";
import {
	GROUND,
	laid,
	type Light,
	type Rect,
	type StationPlan,
	without,
} from "../../algorithms/station";

export type Put = { x: number; z: number; turn: number };
/** Where a place of the station is on the stage, and where one of the stage is at the station. */
export function outOf({ x, z, turn }: Put, [a, b]: P): P {
	const [c, s] = [Math.cos(turn), Math.sin(turn)];
	return [x + c * a + s * b, z - s * a + c * b];
}
export function into({ x, z, turn }: Put, [a, b]: P): P {
	const [c, s] = [Math.cos(turn), Math.sin(turn)];
	return [c * (a - x) - s * (b - z), s * (a - x) + c * (b - z)];
}
/** A rectangle there, turned by quarters. */
export function rectOut(put: Put, { x, z }: Rect): Rect {
	const [a, b] = [outOf(put, [x[0], z[0]]), outOf(put, [x[1], z[1]])];
	return {
		x: [Math.min(a[0], b[0]), Math.max(a[0], b[0])],
		z: [Math.min(a[1], b[1]), Math.max(a[1], b[1])],
	};
}
/** Metres from a place into a rectangle, less than 0 outside it. */
export function inside({ x, z }: Rect, [a, b]: P) {
	const [dx, dz] = [Math.min(a - x[0], x[1] - a), Math.min(b - z[0], z[1] - b)];
	return dx >= 0 && dz >= 0
		? Math.min(dx, dz)
		: -Math.hypot(Math.min(0, dx), Math.min(0, dz));
}

/** Steps higher than these lead to a bridge, and nobody plays there. */
const LOW = 2;
type Level = Rect & { y: number };
/** All that one stands on: platforms, floors, houses and each step before them. */
function levelsOf({ platforms, floors, houses, flights }: StationPlan) {
	const all: Level[] = [
		...platforms.map(({ x, front, back, high }) => ({
			x,
			z: [back, front] as const,
			y: high,
		})),
		...floors,
		...houses.map(({ at: [x, y, z], turn, wide, deep }) => ({
			...rectOut({ x, z, turn }, { x: [-wide / 2, wide / 2], z: [-deep, 0] }),
			y,
		})),
	];
	for (const { on, kind, asked, x, y, z, turn } of flights) {
		if (on >= 0 || kind !== "stairs" || y !== GROUND) continue;
		const own = understood(stairsValues, asked);
		if (own.rise > LOW) continue;
		const treads = treadsOf(own);
		for (const [k, { far, high }] of treads.entries())
			all.push({
				...rectOut(
					{ x, z, turn },
					{
						x: [-own.wide / 2, own.wide / 2],
						z: [-(treads[k + 1]?.far ?? far) - 0.02, -far],
					},
				),
				y: y + high,
			});
	}
	return all;
}
/** How high one stands at a place of the stage, from the top of the rails: on a platform, in a house, on the steps before it, or on the ground. */
export function heightsOn(plan: StationPlan, put: Put) {
	const levels = levelsOf(plan).map(({ y, ...it }) => {
		const { x, z } = rectOut(put, it);
		return [x[0], x[1], z[0], z[1], y] as const;
	});
	return ([x, z]: P) => {
		// (It is asked for thousands of times for each picture, for the shadows about feet.)
		let high = GROUND;
		for (const [left, right, back, front, y] of levels)
			if (y > high && x >= left && x <= right && z >= back && z <= front)
				high = y;
		return high;
	};
}

/** So far one sees the line go, to either side. */
export const LINE = 420;
/** The ground that the rails, the platforms and the houses stand on: what lies open of it is ballast. */
export function yardOf({
	asked,
	platforms,
	tracks,
	holes,
	crossings,
	floors,
	houses,
}: StationPlan) {
	const zs = [
		...platforms.flatMap(({ front, back }) => [front, back]),
		...tracks.map(({ z }) => z),
		...crossings.flatMap((it) => it.z),
	];
	const strip: Rect = {
		// (Where rails end there is none of it past their ends.)
		x: [asked.laid === "terminus" ? -asked.long / 2 - 0.5 : -LINE, LINE],
		z: [Math.min(...zs) - 1.6, Math.max(...zs) + 3.4],
	};
	const shape: Built = built();
	for (const it of without(strip, holes))
		laid(shape, it, 0.012, {
			stuff: "ballast",
			tint: [0.43, 0.41, 0.375],
			seed: 77,
		});
	const level = [
		strip,
		...floors,
		...houses.map(({ at: [x, , z], turn, wide, deep }) =>
			rectOut(
				{ x, z, turn },
				{
					x: [-wide / 2 - 0.6, wide / 2 + 0.6],
					z: [-deep, 0],
				},
			),
		),
	];
	return {
		shape,
		/** Metres to its edge, less than 0 outside it. */
		within: (at: P) => Math.max(...level.map((it) => inside(it, at))),
	};
}
/** The same row on the stage, from its end that has the least x and z: it goes along x, or if `apart` is less than 0 along z. */
export function rowOn(put: Put, it: Light): Light {
	const long = it.apart * it.more;
	const [a, b] = [0, long].map((on) => outOf(put, [it.x + on, it.z])) as [P, P];
	const aside = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]);
	return {
		...it,
		x: Math.min(a[0], b[0]),
		z: Math.min(a[1], b[1]),
		apart: aside ? -it.apart : it.apart,
	};
}
