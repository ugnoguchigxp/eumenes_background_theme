/** How a side of a stretch is cut into houses' plots. */
import { randomOf } from "../random";
import { across, sectionOf, type Road, type Side, type Stretch } from "./kinds";

/** One house's plot along a stretch: between which `s`, and how far off its wall stands. */
export type Lot = {
	from: number;
	to: number;
	/** Of its wall, to the right of the road's middle. */
	u: number;
	/** Metres along the wall that one metre of `s` is. */
	stretch: number;
};
/** A stretch's side cut into plots. In a bend, none so wide that its chord leaves the arc. */
export function lotsOf(
	road: Road<string>,
	seg: Stretch<string>,
	side: Side,
): Lot[] {
	const u = side * across(sectionOf(road, seg), seg.open, side);
	const stretch = 1 - seg.bend * u;
	const long = (seg.to - seg.from) * stretch;
	const most = seg.bend
		? Math.min(12, Math.sqrt(8 * Math.abs(1 / seg.bend - u) * 0.25))
		: 12;
	const random = randomOf(road.seed, seg.from, side, 5);
	const count = seg.bend
		? Math.ceil(long / most)
		: Math.max(1, Math.round(long / 10.5));
	const parts = Array.from({ length: count }, () =>
		seg.bend ? 1 : 0.65 + random() * 0.7,
	);
	const all = parts.reduce((a, b) => a + b, 0);
	let at = seg.from;
	return parts.map((part, i) => {
		const from = at;
		at += (part / all) * (seg.to - seg.from);
		return { from, to: i === count - 1 ? seg.to : at, u, stretch };
	});
}
