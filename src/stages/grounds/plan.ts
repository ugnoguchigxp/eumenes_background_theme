/** The plan that scripts go by, for each of the layouts of a square (../../algorithms/grounds): whatever stands round it, it is the same. */
import {
	type Layout,
	type LayoutName,
	layouts,
} from "../../algorithms/grounds/layouts";
import { deckOf, HALF, opens, roomUnder } from "../../algorithms/bridge";
import { roomToFall } from "../../algorithms/grounds/layouts/kind";
import type { Scenery } from "../../algorithms/grounds";
import type { Fixture, StagePlan } from "../../play";
import { plansByName } from "../plans";

/** The marks, each with whether one can fall there on one's back or on one's face. */
const marksOf = (layout: Layout): StagePlan["marks"] =>
	Object.fromEntries(
		Object.entries(layout.marks).map(([name, { alone: _alone, ...mark }]) => {
			const { behind, before } = roomToFall(layout, mark);
			return [
				name,
				{
					...mark,
					...(!behind && { tight: true as const }),
					...(before && { open: true as const }),
				},
			];
		}),
	);

/** Where it is looked at from, if the middle of its bridge is so high: what shows those on it goes up with them. */
const shotsOf = ({ shots }: Layout, high = 0) =>
	Object.fromEntries(
		Object.entries(shots).map(([name, { rides, eye, to, ...shot }]) => {
			const up = (rides ?? 0) * high;
			return [
				name,
				{
					...shot,
					eye: [eye[0], eye[1] + up, eye[2]] as const,
					to: [to[0], to[1] + up, to[2]] as const,
				},
			];
		}),
	) as StagePlan["shots"];
export const groundPlans = plansByName(
	Object.keys(layouts) as LayoutName[],
	(name) => {
		const layout = layouts[name];
		const {
			means,
			seats,
			ways,
			reach,
			berths,
			streams = {},
			within,
			roam,
			treads,
		}: Layout = layout;
		return {
			version: 2,
			means,
			marks: { ...marksOf(layout), ...berths },
			...(Object.keys(seats).length && { seats }),
			ways,
			reach,
			streams,
			shots: shotsOf(layout),
			opening: "wide",
			...(within && { within: { walls: within, stands: [] } }),
			...(roam && { roam: { walls: roam, stands: [] } }),
			...(treads && { treads }),
		};
	},
);

/** What of a plan goes by the bridge that there is: how high one is on it, and whether ships have it opened for them. */
export function bridged(
	name: LayoutName,
	{ bridge, water, arch }: Scenery,
): Partial<StagePlan> {
	const layout: Layout = layouts[name];
	if (layout.water?.is !== "river" || bridge === "none") return {};
	const deck = deckOf(bridge, water, arch);
	const { level, lever, lane } = layout.water;
	const free = roomUnder(bridge, deck, -level, lane ?? 0);
	const moves = opens(bridge) && lever !== undefined;
	return {
		shots: shotsOf(layout, deck.high),
		streams: Object.fromEntries(
			Object.entries(layout.streams ?? {}).map(([name, stream]) => [
				name,
				{
					...stream,
					under: { high: free, ...(moves && { opens: "drawbridge" }) },
				},
			]),
		),
		...(moves && { fixtures: { drawbridge: opener(layout, lever, water) } }),
	};
}

/** Seconds that a bridge takes to open for ships, or to shut again. */
const OPENS = 7;
/** What one opens such a bridge with, that lies over so much water. */
function opener(
	{ marks }: Layout,
	{ by, at }: { by: string; at: readonly [number, number] },
	span: number,
): Fixture {
	const [x, z] = marks[by]!.at;
	return {
		means: `The bridge itself, which one opens for ships and shuts again by the lever at its end: that takes some seconds, with nobody and nothing on it, and nobody gets over it until it is shut`,
		by: [by],
		at,
		yaw: Math.atan2(at[0] - x, at[1] - z),
		prop: "lever",
		sets: { takes: OPENS, gap: { at: [0, 0], half: [span / 2, HALF + 0.1] } },
	};
}
