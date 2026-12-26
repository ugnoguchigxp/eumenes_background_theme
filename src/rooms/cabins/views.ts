/** From where one looks into a vehicle: it is long and narrow, and is seen best by whoever stands in its aisle. */
import { halfAt } from "../../algorithms/cabins";
import type { V } from "../../algorithms/vector";
import type { CabinPlan } from "./kinds";

/** `fov`: degrees from the bottom of the picture to its top. */
export type CabinView = { eye: V; to: V; fov: number };
export const viewNames = ["aisle", "seat", "window", "whole", "above"] as const;

/** `whole`: through the wall at its end; `above`: down through its ceiling. From outside neither is seen. */
export function viewsOf({
	shell: { long, section, windows },
	aisles,
	items,
}: CabinPlan): Record<(typeof viewNames)[number], CabinView> {
	const high = section.bands.at(-1)!.to[1];
	const end = long / 2;
	const x = aisles.at(-1) ?? 0;
	const half = halfAt(section, 1.1);
	const middle = items.flatMap((it) =>
		it.is === "rowseat" || it.is === "podseat" || it.is === "carbench"
			? [it]
			: [],
	);
	/** One in the middle of the vehicle, at the left of whoever looks in. */
	const seat = middle.toSorted(
		(a, b) =>
			Math.abs(a.at[2]) +
			(a.at[0] > 0 ? 9 : 0) -
			Math.abs(b.at[2]) -
			(b.at[0] > 0 ? 9 : 0),
	)[0];
	const at: V = seat?.at ?? [-half * 0.6, 0, 0];
	const size = Math.max(long, half * 3.6);
	const pane = windows.at
		.map(({ z }) => z)
		.toSorted((a, b) => Math.abs(a) - Math.abs(b))[0];
	const y = (windows.low + windows.high) / 2;
	return {
		aisle: {
			eye: [x, Math.min(1.58, high - 0.35), end - 0.12],
			to: [x * 0.55, 1.02, end - 0.12 - Math.min(long, 6)],
			fov: 62,
		},
		// (Over the walls round a seat one looks from higher up.)
		seat:
			seat?.is === "podseat"
				? {
						eye: [x * 0.98, high - 0.3, Math.min(end - 0.1, at[2] + 1.25)],
						to: [at[0], 0.55, at[2] - 0.15],
						fov: 66,
					}
				: {
						eye: [x * 0.9 + 0.12, 1.42, Math.min(end - 0.1, at[2] + 1.9)],
						to: [at[0], 0.72, at[2]],
						fov: 56,
					},
		window: {
			eye: [-half + Math.min(1.5, half), y + 0.12, (pane ?? 0) + 0.45],
			to: [-half, y - 0.05, pane ?? 0],
			fov: 48,
		},
		whole: {
			eye: [half * 0.35, high * 0.86, end + high * 1.05],
			to: [0, high * 0.4, end - long * 0.45],
			fov: 46,
		},
		// (Its length goes across the picture.)
		above: {
			eye: [size * 0.52, high + size * 0.5, size * 0.4],
			to: [-half * 0.3, 0.2, long * 0.02],
			fov: 40,
		},
	};
}
