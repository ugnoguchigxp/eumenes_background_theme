/**
 * A plain room as large as the vehicle, with its windows and its open doors: how light goes about in a room is reckoned
 * from its outline and its openings alone (../../algorithms/rooms/light.ts), and walls that are round make next to no
 * difference to that.
 */
import { halfAt, openOn } from "../../algorithms/cabins";
import type { Opening } from "../../algorithms/rooms";
import type { RoomStuff } from "../../parts/rooms/kinds";
import type { Planned } from "../index";
import type { CabinPlan } from "./kinds";

export function boxOf({ shell, told }: CabinPlan): Planned {
	const { long, section, windows, doors, floor } = shell;
	const half = halfAt(section, 1.1);
	const high = section.bands.at(-1)!.to[1];
	const openings = (side: 1 | -1) => {
		/** Metres from the wall's left end, as one in the vehicle sees it. */
		const from = (z: number) => long / 2 + side * z;
		return [
			...windows.at.flatMap(({ z, blind }): Opening<RoomStuff>[] =>
				blind > 0.95
					? []
					: [
							{
								is: "window",
								kind: "fixed",
								at: from(z),
								wide: windows.wide,
								low: windows.low,
								high: (windows.high - windows.low) * (1 - blind),
								head: "flat",
							},
						],
			),
			...doors.flatMap((door): Opening<RoomStuff>[] => {
				const open = openOn(door, side);
				if (open === undefined) return [];
				const { at, wide, high, glass, leaves } = door;
				const all: Opening<RoomStuff>[] = [];
				/** (A single leaf goes towards the back, two go apart.) */
				const z = leaves === 1 ? at + (wide / 2) * (1 - open) : at;
				if (open > 0.02)
					all.push({
						is: "window",
						kind: "fixed",
						at: from(z),
						wide: wide * open,
						low: 0,
						high,
						head: "flat",
					});
				if (glass && open < 0.5)
					all.push({
						is: "window",
						kind: "fixed",
						at: from(at),
						wide: Math.max(0.2, wide - 0.4),
						low: glass[0],
						high: glass[1] - glass[0],
						head: "flat",
					});
				return all;
			}),
		].toSorted((a, b) => a.at - b.at);
	};
	const wall = section.bands[section.glazed ?? 0]!.stuff;
	const light = [...openings(1), ...openings(-1)];
	return {
		outline: [
			[-half, -long / 2],
			[half, -long / 2],
			[half, long / 2],
			[-half, long / 2],
		],
		high,
		thick: 0.1,
		ceiling: { kind: "flat", rise: 0, way: 0 },
		walls: [
			{ openings: [] },
			{ openings: openings(1) },
			{ openings: [] },
			{ openings: openings(-1) },
		],
		pillars: [],
		lamps: [],
		finish: {
			wall,
			floor,
			ceiling: section.bands.at(-1)!.stuff,
			trim: windows.frame,
			skirting: 0,
			casing: 0,
		},
		// (Its windows are at its sides: the sun comes in by one of them.)
		sun: light.length ? "right" : "none",
		told,
	};
}
