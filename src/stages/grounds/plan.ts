/** The plan that scripts go by, for each of the layouts of a square (../../algorithms/grounds): whatever stands round it, it is the same. */
import {
	type Layout,
	type LayoutName,
	layouts,
} from "../../algorithms/grounds/layouts";
import { roomToFall } from "../../algorithms/grounds/layouts/kind";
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

export const groundPlans = Object.fromEntries(
	Object.entries(layouts).map(([name, layout]) => {
		const { means, seats, ways, reach, shots } = layout;
		return [
			name,
			{
				version: 1,
				means,
				marks: marksOf(layout),
				...(Object.keys(seats).length && { seats }),
				ways,
				reach,
				streams: {},
				shots,
				opening: "wide",
			} satisfies StagePlan,
		];
	}),
) as unknown as Readonly<Record<LayoutName, StagePlan>>;
