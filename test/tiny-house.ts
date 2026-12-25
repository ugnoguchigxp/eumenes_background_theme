import { readFileSync } from "node:fs";
import { heldFiles } from "../src/parts/household/held-files";
import { kitchenFiles } from "../src/parts/household/kitchen-files";
import type { Household } from "../src/parts/household/load";
import { otherFiles } from "../src/parts/household/other-files";
import { readThing } from "../src/parts/household/read";
import { roomFiles } from "../src/parts/household/room-files";
import { createTownStreet } from "../src/places/town/street";
import { planRoom, roomsOf, type RoomPlan } from "../src/places/house/house";
import { alone, MM, plan, type Room } from "../src/places/house/kinds";
import { layers } from "../src/places/house/rooms";

/** All of the household's things, as the page reads them. */
export const household = Object.fromEntries(
	await Promise.all(
		Object.entries({
			...roomFiles,
			...otherFiles,
			...kitchenFiles,
			...heldFiles,
		}).map(async ([name, file]) => {
			const bytes = readFileSync(file);
			return [name, await readThing(new Uint8Array(bytes).buffer)] as const;
		}),
	),
) as Household;

const roadOf = (seed: number, only?: Room) =>
	createTownStreet(plan, seed, only && alone(only));
/** Twice round the house, or a dozen times through one room of it, with the hall between. */
export function planned(seed: number, only?: Room): RoomPlan[] {
	const road = roadOf(seed, only);
	return roomsOf(road, 0, 2400)
		.slice(0, only && only !== "garden" ? 24 : 20)
		.map((found) => planRoom(road, found, layers, "summer"));
}
/** Where one walks in a room that `planned` found, in its millimetres: how far aside, and how high, so far along it. */
export function wayIn(
	{ place, mirrored, start, end, from, to }: RoomPlan,
	seed: number,
	only?: Room,
) {
	const road = roadOf(seed, only);
	const [c, s] = [Math.cos(place.heading), Math.sin(place.heading)];
	const points: (readonly [x: number, y: number, z: number])[] = [];
	for (let at = Math.max(0, from - 2); at <= to + 2; at += 0.25) {
		const p = road.at(at);
		const [dx, dz] = [p.x - place.x, p.z - place.z];
		const aside = (mirrored ? -1 : 1) * (c * dz - s * dx);
		points.push([aside / MM, (c * dx + s * dz) / MM, (p.y - place.y) / MM]);
	}
	return {
		points: points.filter(([, y]) => y >= start - 62 && y <= end + 62),
		at(y: number): readonly [x: number, z: number] {
			const next = Math.max(
				1,
				points.findIndex((p) => p[1] > y),
			);
			const [a, b] = [points[next - 1]!, points[next]!];
			const t = Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1])));
			return [a[0] + t * (b[0] - a[0]), a[2] + t * (b[2] - a[2])];
		},
	};
}
