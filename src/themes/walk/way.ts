import {
	liesOpen,
	sectionOf,
	type Road as TownRoad,
} from "../../parts/town/kinds";
import { noise2 } from "../../parts/value-noise";
import type { Way } from "../../parts/walking/way";

/** Metres off the middle of a town's streets that one keeps, towards the closed side. */
const ASIDE = 0.2;
/** Going over from one side to the other takes this many metres. */
const OVER = 12;
/** On foot and riding alike the eyes rest no further on than this in a bend, nor beyond the next. */
const NEAR = 17;

/** The way through a town: near the middle, the eyes a little raised and never on a corner's wall. */
export function cityWay(road: TownRoad<string>): Way {
	/** Where one keeps, the changes of the open side smoothed out. */
	const keepAt = (s: number) => {
		const from = Math.floor(s);
		const side = (at: number) => road.at(Math.max(0, at)).open;
		let sum = side(from - OVER / 2) * (1 - (s - from));
		for (let off = 1 - OVER / 2; off < OVER / 2; off++) sum += side(from + off);
		sum += side(from + OVER / 2) * (s - from);
		return (-ASIDE * sum) / OVER;
	};
	return {
		extend: () => {},
		at(s) {
			const p = road.at(s);
			return { ...p, curve: p.bend };
		},
		keepAt,
		aheadAt(s, usual) {
			const bend = road.stretches(s, s + usual).find((g) => g.bend);
			return bend ? Math.min(usual, Math.max(NEAR, bend.from - s)) : usual;
		},
		aimAt: keepAt,
		liftAt: () => 0.16,
		// (The companion goes along in the middle of the view: turned further, over a railing 3 m off.)
		turn: 0.35,
		/** Over the water, the roadway or a square, where the houses stand far off. */
		opennessAt(s, _, angle) {
			const p = road.at(s);
			const off = Math.sin(angle - p.heading);
			if (Math.abs(off) < 0.3) return 0.2;
			return liesOpen(sectionOf(road, p), p.open, off > 0 ? 1 : -1) ? 0.6 : 0;
		},
		moodAt: (s) => noise2(s / 140, 4.5, road.seed),
	};
}
