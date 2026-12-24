import { cityWay, type Way } from "../way";
import type { HouseRoad } from "./kinds";

/**
 * The way through the house: straight on, the eyes a little raised to what stands about. One looks aside but little:
 * from behind a table's leg the room lies open at a glance.
 */
export function tinyWay(road: HouseRoad): Way {
	const usual = cityWay(road);
	const isGap = (s: number) => road.at(s).district === "gap";
	return {
		...usual,
		keepAt: () => 0,
		aimAt: () => 0,
		liftAt: (s) => (isGap(s) ? 0.03 : 0.09),
		turn: 0.1,
		opennessAt(s, _, angle) {
			if (isGap(s)) return 0;
			return Math.abs(Math.sin(angle - road.at(s).heading)) > 0.05 ? 0.7 : 0.4;
		},
		moodAt: (s) => (isGap(s) ? 0 : 0.35 + 0.65 * usual.moodAt(s)),
	};
}
