import { mix, smooth, type V } from "../vector";
import { hash2, noise2 } from "../value-noise";
import { HALL_END } from "./roofs";
import { farOf } from "./compose";
import { veranda } from "./kinds";
import { hillHigh, shoreHigh, toPool, toWater } from "./pond-shape";
import { inScene, shaped } from "./scenes";
import {
	type Beside,
	besideOf,
	CEDARS,
	courtOf,
	GATE,
	isPath,
	PATH,
	type Path,
	type Span,
	spansOf,
	TOWER,
	type TourRoad,
} from "./tour";

/** Metres that the ground lies lower round the halls than the path's face, and that a path's banks go down to. */
export const LAND = -veranda.up - 0.06;
const FOOT = LAND - 0.08;
/** A path's ground is level for so far on either side of it where one comes to it and leaves it, and then goes down. */
const LEVEL = 11;
const FALL = 5;
/**
 * In its middle, by what lies there: how far it is level, and half the width of what one goes on; how open the sky is
 * over it.
 */
const lies: Readonly<
	Record<Path, { level: number; half: number; open: number }>
> = {
	gate: { level: LEVEL, half: PATH, open: 1 },
	pond: { level: 29, half: PATH, open: 1 },
	pagoda: { level: 22, half: 1.6, open: 1 },
	bamboo: { level: 15, half: 1.25, open: 0.7 },
	cedars: { level: 14, half: 1.5, open: 0.75 },
};
const liesAt = ({ district }: Span) =>
	lies[isPath(district) ? district : "gate"];
/** From 0 at either end of a span to 1 once one is `over` metres within it. */
const within = ({ from, to }: Span, s: number, over: number) =>
	smooth(0, over, s - from) * smooth(0, over, to - s);
/** Metres from a path's middle to where its ground has gone down all the way. */
export const reachOf = (span: Span) => liesAt(span).level + FALL;
/** Half the width of what one goes on there: at a district's ends as wide as the laid stones. */
export const halfAt = (span: Span, s: number) =>
	mix(PATH, liesAt(span).half, within(span, s, 3.5));
/** 0 to 1: how much of the sky's light comes down there between the leaves. */
export const opennessAt = (span: Span, s: number, u: number) =>
	mix(
		1,
		liesAt(span).open,
		within(span, s, 9) * smooth(LEVEL + 8, LEVEL + 1, Math.abs(u)),
	);

/** How high the ground is beside a path: from a hall it comes out on a narrow bank, which widens. */
export function bankHigh(span: Span, s: number, u: number) {
	const { from, to, before, after, district, open } = span;
	const wide = Math.min(
		before && !isPath(before) ? smooth(0.5, 9, s - from) : 1,
		after && !isPath(after) ? smooth(0.5, 9, to - s) : 1,
	);
	const out = Math.abs(u);
	const most = mix(LEVEL, liesAt(span).level, within(span, s, 14));
	const level = 1.05 + (most - 1.05) * wide;
	const uneven = noise2(s * 0.31, u * 0.31, 9) - 0.42;
	const high =
		(FOOT - 0.01) * smooth(level, level + 1.5 + (FALL - 1.5) * wide, out) +
		0.16 *
			uneven *
			smooth(halfAt(span, s) + 0.24, 3.4, out) *
			smooth(most, most - 4, out) *
			// (Where one piece of the way ends and the next begins it lies even with what is laid there.)
			within(span, s, 1.6);
	if (district === "pond") {
		const [l, v] = [s - from, u * open];
		const hill = hillHigh(l, v);
		return toWater(l, v) < 3
			? Math.min(high, shoreHigh(l, v, high)) + hill
			: high + hill;
	}
	// (It gives way to the terrace that a pagoda stands on.)
	if (district === "pagoda")
		return high - 0.2 * smooth(-0.9, -0.1, onTerrace(span, s, u));
	return shaped(span, s - from, u, high);
}

/** Where the pagoda stands, on the way through its district: along it and to its right. */
export const towerAt = ({ from, turn }: Span) =>
	[from + TOWER.at, turn * TOWER.aside] as const;
/** Where the oldest cedar stands, on level ground: straight on from where the way bends. */
export function elderAt(at: Beside, { from, turn }: Span): V {
	const [a, b] = [at(from, 0, 0), at(from + 1, 0, 0)];
	const [c, s] = [b[0] - a[0], b[2] - a[2]];
	// (A little to the outside of the bend.)
	const aside = -turn * 0.7;
	return [
		a[0] + c * CEDARS.at - s * aside,
		0,
		a[2] + s * CEDARS.at + c * aside,
	];
}
/** Half a pagoda's stone foot, and half the terrace of white gravel round it (./terrace.ts). */
export const TOWER_FOOT = 7.8;
export const TERRACE = 25;
/** How far within that terrace a place is, less than 0 outside. (The way is straight there.) */
function onTerrace(span: Span, s: number, u: number) {
	const [along, right] = towerAt(span);
	return TERRACE - Math.max(Math.abs(s - along), Math.abs(u - right));
}
/** How far from the oldest cedar's middle no other tree stands. */
const ELDER = 9.5;

type Spot = readonly [x: number, z: number];
/** Straight from `eye` to what one is to see from there: nothing stands higher before it than `low` metres of it. */
type Sight = { eye: Spot; to: Spot; up: number; low: number; half: number };
function sightsOf(road: TourRoad, spans: readonly Span[]) {
	const all: Sight[] = [];
	const spot = (s: number, u: number): Spot => {
		const { x, z, heading } = road.at(s);
		return [x - Math.sin(heading) * u, z + Math.cos(heading) * u];
	};
	spans.forEach((span, k) => {
		if (span.district !== "pagoda") return;
		const to = spot(...towerAt(span));
		for (let s = span.from; s < span.from + TOWER.at - TERRACE; s += 7)
			all.push({ eye: spot(s, 0), to, up: 1.6, low: 1.2, half: 9.2 });
		// From the veranda of the hall before it: over the court's wall.
		const before = spans[k - 1];
		if (before?.district === "court")
			for (let s = before.from + 2; s < before.to; s += 5)
				all.push({ eye: spot(s, 0), to, up: 1.6, low: 12, half: 8.4 });
	});
	return all;
}

/** A wood's own mixture of trees, how far off the way it is, how high the ground lies there, and how high they may grow on it. */
export type Wood = {
	kind: "garden" | "cedars";
	off: number;
	high: number;
	most: number;
};
/** Nowhere does a path's own ground go further out than this. */
const BANKS = Math.max(...Object.values(lies).map(({ level }) => level)) + FALL;
/**
 * What wood there is at a place in the world. None is there in a court or a hall, on the way, against a wall, in the
 * water, among the bamboo or on the pagoda's foot; and before the pagoda only what one sees it over.
 */
export function woodsOf(road: TourRoad, from: number, to: number) {
	const spans = spansOf(road, from, to);
	/** A place by a straight line's own axes: along it, and to its right. */
	const by = ({ x, z, heading }: { x: number; z: number; heading: number }) => {
		const [c, s] = [Math.cos(heading), Math.sin(heading)];
		return (px: number, pz: number) =>
			[(px - x) * c + (pz - z) * s, (pz - z) * c - (px - x) * s] as const;
	};
	const taken: ((x: number, z: number) => boolean)[] = [];
	const old: ((x: number, z: number) => boolean)[] = [];
	for (const span of spans) {
		const { district } = span;
		if (district === "court") {
			const place = courtOf(road, span);
			const [zero, away] = [place(0, 0, 0), place(0, 0, 1)];
			const own = by({
				x: zero[0],
				z: zero[2],
				heading: Math.atan2(away[2] - zero[2], away[0] - zero[0]),
			});
			taken.push((x, z) => {
				const [out, along] = own(x, z);
				return (
					Math.abs(along) < HALL_END + 3 && out > -16.5 && out < farOf(span.set)
				);
			});
		} else if (district === "gate") {
			const own = by(road.at(span.from + GATE));
			taken.push((x, z) => {
				const [along, right] = own(x, z);
				return Math.abs(along) < 2.4 && Math.abs(right) < LEVEL + 1.5;
			});
		} else if (district === "pond") {
			const own = by(road.at(span.from));
			taken.push((x, z) => {
				const [l, right] = own(x, z);
				const v = right * span.open;
				return (
					l > 0 &&
					l < span.to - span.from &&
					Math.abs(v) < 30 &&
					toWater(l, v) < 1.7
				);
			});
		} else if (district === "pagoda") {
			const [s, u] = towerAt(span);
			const own = by(road.at(s));
			taken.push((x, z) => {
				const [along, right] = own(x, z);
				return Math.max(Math.abs(along), Math.abs(right - u)) < TERRACE + 3.5;
			});
		} else if (district === "bamboo" || district === "cedars") {
			// (Bends there are wide: from the way's own places it is near enough.)
			const places = Array.from(
				{ length: Math.floor((span.to - span.from) / 3) + 1 },
				(_, k) => road.at(Math.min(span.to, span.from + k * 3)),
			);
			const reach = district === "bamboo" ? GROVE : 34;
			(district === "bamboo" ? taken : old).push((x, z) =>
				places.some((p) => Math.hypot(p.x - x, p.z - z) < reach),
			);
			if (district === "cedars") {
				const [ex, , ez] = elderAt(besideOf(road), span);
				taken.push((x, z) => Math.hypot(x - ex, z - ez) < ELDER);
			}
		}
	}
	/** The way's own places, but for the courts, whose ground is taken. */
	const ways = spans.flatMap((span) => {
		if (span.district === "court") return [];
		const step = 1.5;
		return Array.from(
			{ length: Math.floor((span.to - span.from) / step) + 1 },
			(_, k) => ({ span, l: k * step, ...road.at(span.from + k * step) }),
		);
	});
	/** Where a place in the world is by the nearest of them: metres along its district, and to its right. */
	const lieAt = (x: number, z: number) => {
		let [least, near] = [Infinity, ways[0]];
		for (const one of ways) {
			const off = (one.x - x) ** 2 + (one.z - z) ** 2;
			if (off < least) [least, near] = [off, one];
		}
		if (!near) return;
		const [along, right] = by(near)(x, z);
		return { span: near.span, l: near.l + along, u: right };
	};
	const sights = sightsOf(road, spans);
	return (x: number, z: number): Wood | undefined => {
		const off = road.near(x, z, 60);
		if (off < 5.2 || taken.some((one) => one(x, z))) return;
		let high = LAND;
		const lie = off < BANKS ? lieAt(x, z) : undefined;
		if (lie) {
			const { span, l, u } = lie;
			if (span.wet && toPool(l, u) < 1.5) return;
			// (A scene by the way has trees of its own.)
			if (inScene(span, l, u, 1)) return;
			if (isPath(span.district) && l >= 0 && l <= span.to - span.from)
				high = Math.max(LAND, bankHigh(span, span.from + l, u));
		}
		let most = Infinity;
		for (const { eye, to: far, up, low, half } of sights) {
			const [dx, dz] = [far[0] - eye[0], far[1] - eye[1]];
			const long = Math.hypot(dx, dz);
			const on = ((x - eye[0]) * dx + (z - eye[1]) * dz) / long;
			if (on < 2 || on > long) continue;
			const aside = Math.abs((z - eye[1]) * dx - (x - eye[0]) * dz) / long;
			// (A crown is so wide by itself.)
			if (aside > 2.6 + (half * on) / long) continue;
			most = Math.min(most, up + ((low - up) * on) / long - high);
		}
		return {
			kind: old.some((one) => one(x, z)) ? "cedars" : "garden",
			off: Math.min(60, off),
			high,
			most,
		};
	};
}
/** Bamboo grows for so many metres on either side of the way. */
export const GROVE = 15.5;

/** A wood with room between its trees: one to a square of so many metres at the most. */
export const SPACING = 5.2;
export type TreeSort = "maple" | "pine" | "cedar" | "broad" | "cherry";
export type Standing = {
	sort: TreeSort;
	x: number;
	z: number;
	/** How high the ground lies there, and how high it is itself, in metres. */
	high: number;
	tall: number;
	turn: number;
	seed: number;
	shade: number;
};
/** No tree is lower than this. */
const LEAST = 3.4;
/** The tree of the square (`i`, `j`) of the land, if one stands there. */
export function treeAt(
	seed: number,
	i: number,
	j: number,
	woodAt: (x: number, z: number) => Wood | undefined,
): Standing | undefined {
	const chance = (use: number) => hash2(i, j, seed + use * 131);
	if (chance(1) > 0.86) return;
	const x = (i + 0.1 + 0.8 * chance(2)) * SPACING;
	const z = (j + 0.1 + 0.8 * chance(3)) * SPACING;
	const wood = woodAt(x, z);
	if (!wood || wood.most < LEAST) return;
	const standing = (sort: TreeSort, tall: number): Standing => ({
		sort,
		x,
		z,
		high: wood.high,
		tall,
		turn: chance(6) * Math.PI * 2,
		seed: Math.floor(chance(7) * 997),
		shade: 0.88 + 0.22 * chance(8),
	});
	if (wood.kind === "cedars" && wood.most === Infinity) {
		// (So high they stand further apart, and light comes down between them.)
		if (chance(9) > 0.62) return;
		return chance(4) < 0.9
			? standing("cedar", 15 + 9 * chance(5))
			: standing("maple", 4.4 + 1.6 * chance(5));
	}
	// By the way stand those that one looks at, behind them a dark wood.
	const off = smooth(8, 26, wood.off);
	const roll = chance(4);
	const sort =
		roll < 0.46 - 0.34 * off
			? chance(10) < 0.42
				? "cherry"
				: "maple"
			: roll < 0.7 - 0.3 * off
				? "pine"
				: roll < 0.88
					? "cedar"
					: "broad";
	const [low, high] = (
		{
			maple: [4.4, 6],
			cherry: [5, 7.4],
			pine: [6, 9],
			cedar: [8, 13],
			broad: [7, 10],
		} as const
	)[sort];
	const tall = (low + (high - low) * chance(5)) * (0.86 + 0.2 * off);
	// (What would hide the pagoda gives way to a low maple.)
	return tall > wood.most
		? standing("maple", Math.min(5.6, wood.most))
		: standing(sort, tall);
}
