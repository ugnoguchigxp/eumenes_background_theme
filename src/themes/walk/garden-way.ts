import { elderAt, towerAt } from "../../parts/garden/grounds";
import { island } from "../../parts/garden/pond-shape";
import {
	besideOf,
	CEDARS,
	courtOf,
	GATE,
	rightAt,
	type Span,
	spansOf,
	TOWER,
	type TourRoad,
} from "../../parts/garden/tour";
import { add, smooth, type V } from "../../parts/vector";
import type { Way } from "../../parts/walking/way";
import { cityWay } from "./way";

/** Metres that one keeps nearer to the garden than the veranda's middle, and on the way to its posts and from them. */
const NEARER = 0.3;
const OVER = 6;
/** One looks so far ahead into the garden, and so far out over it. */
const ON = 7.5;
const OUT = 5.5;

/**
 * The way through a temple's gardens: along a veranda one turns to the court that it looks out on, until one comes to
 * its end; on the path and in the corridors one looks ahead, and now and then into the trees.
 */
export function gardenWay(road: TourRoad): Way {
	const usual = cityWay(road);
	const spanAt = (s: number) => spansOf(road, s, s + 0.01)[0];
	const keepAt = (s: number) => {
		const span = spanAt(s);
		if (span?.district !== "court") return 0;
		return (
			span.open *
			NEARER *
			smooth(0, OVER, s - span.from) *
			smooth(0, OVER, span.to - s)
		);
	};
	/** Where one looks to in the court of `span`. */
	const lookAt = (span: Span, s: number) => {
		const ahead = Math.min(ON, span.to - s - 4);
		const right = rightAt(span, s + ahead);
		return courtOf(road, span)(right, 0.4, OUT);
	};
	const at = besideOf(road);
	/** Where there is something else to see: from where to where of its district, and what. */
	const sights: Readonly<
		Partial<
			Record<
				Span["district"],
				readonly [from: number, to: number, what: (span: Span) => V]
			>
		>
	> = {
		// The island with its pine; the pagoda, high up; and the oldest cedar's rope and trunk.
		pond: [
			3,
			21,
			({ from, open }) => at(from + island.at[0], open * island.at[1], 0.9),
		],
		pagoda: [3, TOWER.at - 9, (span) => at(...towerAt(span), 30)],
		cedars: [14, CEDARS.at - 5, (span) => add(elderAt(at, span), [0, 4.2, 0])],
	};
	return {
		...usual,
		keepAt,
		aimAt: keepAt,
		liftAt(s) {
			const span = spanAt(s);
			// (Under the bamboo's tops and the old trees one looks up a little.)
			if (span?.district === "bamboo" || span?.district === "cedars")
				return (
					0.02 + 0.09 * smooth(0, 9, s - span.from) * smooth(0, 9, span.to - s)
				);
			if (span?.district !== "gate") return 0.02;
			// Up to the gate's roof as one comes to it.
			const before = span.from + GATE - s;
			return 0.05 + 0.08 * smooth(0, 4, before) * smooth(22, 12, before);
		},
		turn: 0.72,
		opennessAt(s, _, angle) {
			const span = spanAt(s);
			const off = Math.sin(angle - road.at(s).heading);
			if (span?.district === "court") return off * span.open > 0.3 ? 0.9 : 0;
			return Math.abs(off) > 0.3 ? 0.4 : 0.3;
		},
		moodAt: (s) =>
			spanAt(s)?.district === "court" ? 1 : 0.8 * usual.moodAt(s),
		sightAt(s) {
			const span = spanAt(s);
			if (!span) return;
			const other = sights[span.district];
			if (other) {
				const [from, to, what] = other;
				const on = s - span.from;
				return on > from && on < to ? what(span) : undefined;
			}
			if (span.district !== "court") return;
			// (From the end wall on, and not once there is hardly any of it left.)
			if (s < span.from + 1.5 || s > span.to - 7) return;
			return lookAt(span, s);
		},
	};
}
