/** The plan that scripts go by, for each of the layouts of a square (../../algorithms/grounds): whatever stands round it, it is the same. */
import {
	type Layout,
	type LayoutName,
	layouts,
} from "../../algorithms/grounds/layouts";
import { deckOf, opens } from "../../algorithms/bridge";
import { roomToFall } from "../../algorithms/grounds/layouts/kind";
import type { Scenery } from "../../algorithms/grounds";
import type { StagePlan } from "../../play";

/** The marks, each with whether one can fall there on one's back or on one's face. */
const marksOf = (layout: Layout): StagePlan["marks"] =>
	Object.fromEntries(
		Object.entries(layout.marks).map(([name, mark]) => {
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
export const groundPlans = Object.fromEntries(
	Object.entries(layouts).map(([name, layout]) => {
		const { means, seats, ways, reach, berths, streams = {} }: Layout = layout;
		return [
			name,
			{
				version: 1,
				means,
				marks: { ...marksOf(layout), ...berths },
				...(Object.keys(seats).length && { seats }),
				ways,
				reach,
				streams,
				shots: shotsOf(layout),
				opening: "wide",
			} satisfies StagePlan,
		];
	}),
) as unknown as Readonly<Record<LayoutName, StagePlan>>;

/** What of a plan goes by the bridge that there is: how high one is on it, and whether ships have it opened for them. */
export function bridged(
	name: LayoutName,
	{ bridge, water, arch }: Scenery,
): Partial<StagePlan> {
	const layout: Layout = layouts[name];
	if (layout.water?.is !== "river" || bridge === "none") return {};
	const { high } = deckOf(bridge, water, arch);
	return { shots: shotsOf(layout, high), ...(opens(bridge) && {}) };
}
