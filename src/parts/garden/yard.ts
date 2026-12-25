import { randomOf } from "../random";
import { mostAt } from "../../algorithms/sights";
import type { PlantName } from "../undergrowth/kinds";
import { noise2 } from "../value-noise";
import { mix, smooth, type V } from "../vector";
import { halfAt } from "./grounds";
import type { Trained } from "./grove-three";
import { placeAt } from "./kinds";
import type { Low } from "./low-three";
import type { GardenModel, Thing } from "./models";
import type { ShrubSort } from "./shrubs";
import { LONG, standing, treeModels, type Wayside } from "./standing";
import { besideOf, isPath, PATH, type Span, type TourRoad } from "./tour";

/** What stands in the scenes by a path (./scenes.ts). */
export type Scenery = Required<
	Pick<Wayside, "works" | "things" | "trees" | "shrubs" | "low" | "streams">
>;

export const nothingYet = (): Scenery => ({
	works: [],
	things: [],
	trees: [],
	shrubs: [],
	low: [],
	streams: [],
});

/** How a piece of the garden lies: by `l`, metres along its district, and `v`, metres out from the way to `side`. */
export type Lie = {
	seed: number;
	side: number;
	/** How high the ground is there. */
	high: (l: number, v: number) => number;
	/** No shrub comes nearer to the way's middle than this. */
	clear?: number;
	/** Metres from there to the water's edge, less than 0 in it. */
	dry?: (l: number, v: number) => number;
};
/** Ferns, reeds and the like, put between all that stands in a yard by then. */
function lowlyIn({
	seed,
	high,
	clear,
	dry,
	put,
	out,
	stones,
	stands,
}: Required<Omit<Lie, "side">> & {
	put: (l: number, v: number, h: number) => V;
	out: Low[];
	/** The stones that have none at their feet yet. */
	stones: { l: number; v: number; r: number }[];
	/** Whether something stands there already. */
	stands: (l: number, v: number) => boolean;
}) {
	const lowly = randomOf(seed, 4211);
	/**
	 * A low plant about there, `share` of the time, and that by whole drifts; none on a stone, in a shrub, or where one
	 * walks. `water`: it stands in that, or lies on it, so high.
	 */
	const low = (
		name: PlantName,
		l: number,
		v: number,
		size: number,
		share = 0.6,
		water?: number,
	) => {
		const [chance, x, y, own, turn, tone] = Array.from(
			{ length: 6 },
			lowly,
		) as [number, number, number, number, number, number];
		const drift = smooth(0.35, 0.62, noise2(l * 0.32, v * 0.32, seed % 97));
		if (chance > share * (0.15 + 0.85 * drift) * (share < 1 ? 1 : 2)) return;
		const [a, b] = [l + 0.5 * (x - 0.5), v + 0.6 * (y - 0.5)];
		const wide = size * mix(0.7, 1.15, own);
		if (Math.abs(b) < clear + 0.45 * wide) return;
		if (water === undefined && dry(a, b) < 0.2) return;
		if (stands(a, b)) return;
		out.push({
			name,
			at: put(a, b, (water ?? high(a, b)) - 0.02),
			size: wide,
			tall: mix(0.8, 1.1, tone),
			turn: turn * 6.3,
			own,
			// (Under trees and by stones they are deep green, but where the sun shines through one.)
			shade: mix(0.58, 0.84, tone),
		});
	};
	/** Ferns at the feet of the stones that lie there by now, of so many of them. */
	const feet = (share: number) => {
		for (const { l, v, r } of stones.splice(0)) {
			if (r < 0.2 || lowly() > share) continue;
			const from = lowly() * 6.3;
			for (let k = 0; k < 4; k++) {
				const way = from + 0.75 * k;
				low(
					"fern",
					l + Math.cos(way) * (r + 0.24),
					v + Math.sin(way) * (r + 0.24),
					mix(0.34, 0.6, lowly()),
					1,
				);
			}
		}
	};
	return { low, feet };
}
/** Whether something `round` metres wide about there, that ends `tall` over the way's face, hides what is to stay in sight. */
export function hidesAny(
	road: TourRoad,
	s: number,
	u: number,
	round: number,
	tall: number,
) {
	if (!road.sights) return false;
	const [x, , z] = besideOf(road)(s, u, 0);
	return mostAt(road.sights, x, z, round) < tall;
}
/** What one puts things into a scene with. */
export function yardOf(
	road: TourRoad,
	span: Span,
	origin: readonly [number, number],
	{ seed, side, high, clear = PATH + 0.5, dry = () => Infinity }: Lie,
	out: Scenery,
) {
	const at = besideOf(road, origin);
	const random = randomOf(seed, 617);
	const put = (l: number, v: number, h: number) =>
		at(span.from + l, v * side, h);
	/** Which way it goes from the way outwards there. */
	const outwards = (l: number, v = 1) =>
		road.at(span.from + l).heading + (side * (v < 0 ? -1 : 1) * Math.PI) / 2;
	const place = (l: number, v: number, h: number) =>
		placeAt(put(l, v, h), outwards(l, v));
	/** Where something stands that no shrub may grow through, and how much room it takes. */
	const taken: { l: number; v: number; r: number }[] = [];
	const grown: { l: number; v: number; r: number }[] = [];
	const near = (
		all: readonly { l: number; v: number; r: number }[],
		l: number,
		v: number,
		off: (r: number) => number,
	) => all.some((one) => Math.hypot(one.l - l, one.v - v) < off(one.r));
	const keep = (l: number, v: number, r: number) => {
		taken.push({ l, v, r });
	};
	const hides = (l: number, v: number, r: number, tall: number) =>
		hidesAny(road, span.from + l, v * side, r, high(l, v) + tall);
	const thing = (
		model: GardenModel,
		l: number,
		v: number,
		{
			sunk = 0.05,
			r = 0.35,
			...more
		}: { sunk?: number; r?: number } & Parameters<typeof standing>[4] = {},
	): Thing => {
		const one = standing(
			road,
			at,
			model,
			[span.from + l, v * side, high(l, v) - sunk],
			{ seed: Math.floor(random() * 60), ...more },
		);
		out.things.push(one);
		keep(l, v, r);
		return one;
	};
	/** The stones that lie there, but those that one steps on. */
	const stones: typeof taken = [];
	const stone = (
		form: "tall" | "low" | "flat",
		l: number,
		v: number,
		size: V,
		more: { turn?: number; moss?: number; sunk?: number } = {},
	) => {
		if (form !== "flat") stones.push({ l, v, r: 0.42 * size[0] });
		return thing(
			`stone-${form}-${form === "flat" ? (random() < 0.5 ? "a" : "b") : (["a", "b", "c"] as const)[Math.floor(random() * 3)]!}` as GardenModel,
			l,
			v,
			{
				size,
				r: 0.42 * size[0],
				turn: random() * 6.3,
				sunk: 0.08 * size[1] + 0.03,
				moss: 1,
				...more,
			},
		);
	};
	const shrub = (
		l: number,
		v: number,
		wide: number,
		sort: ShrubSort,
		{
			tall = 0.5 + 0.1 * random(),
			deep = 0.84 + 0.16 * random(),
			turn = random() * 3.1,
			wild = false,
			over = false,
		}: {
			/** Its height and its depth for its width. */
			tall?: number;
			deep?: number;
			turn?: number;
			wild?: boolean;
			/** It may hang over water. */
			over?: boolean;
		} = {},
	) => {
		const r = wide / 2;
		if (Math.abs(v) - r * (0.5 + 0.5 * deep) < clear) return;
		if (near(taken, l, v, (own) => own + 0.72 * r)) return;
		if (near(grown, l, v, (own) => 0.62 * Math.max(own, r) + 0.12)) return;
		if (!over && dry(l, v) < 0.72 * r) return;
		if (hides(l, v, r, Math.max(0.36, tall * wide))) return;
		const foot = Math.min(
			high(l, v),
			...[0, 1, 2, 3].map((k) =>
				high(
					l + 0.36 * wide * Math.cos((k * Math.PI) / 2),
					v + 0.36 * wide * Math.sin((k * Math.PI) / 2),
				),
			),
		);
		grown.push({ l, v, r });
		out.shrubs.push({
			at: put(l, v, foot - 0.03),
			turn: outwards(l) + Math.PI / 2 + turn,
			wide,
			deep: wide * deep,
			high: Math.max(0.36, tall * wide) + (high(l, v) - foot),
			sort,
			seed: Math.floor(random() * 997),
			wild,
		});
	};
	const sorts = [
		"azalea",
		"azalea",
		"holly",
		"enkianthus",
		"camellia",
	] as const;
	const anySort = () => sorts[Math.floor(random() * sorts.length)]!;
	/** A large one, and round it lower ones, the lowest towards the way. */
	const clump = (l: number, v: number, big: number, many: number) => {
		const sort = anySort();
		shrub(l, v, big, sort);
		for (let k = 1; k < many; k++) {
			const way = k * 2.4 + random() * 0.8;
			const off = big * (0.52 + 0.16 * Math.sqrt(k) + 0.12 * random());
			const towards_ = Math.sin(way);
			const own =
				big * mix(0.42, 0.72, random()) * (towards_ * v < 0 ? 0.82 : 1.05);
			shrub(
				l + Math.cos(way) * off * 1.35,
				v + towards_ * off,
				Math.max(0.62, own),
				random() < 0.62 ? sort : anySort(),
			);
		}
	};
	/**
	 * Low ones along the way, shorn as one: runs of one sort that swell and swing `v` metres from its middle, each into
	 * the next, and moss between two runs.
	 */
	const band = (from: number, to: number, v: number, wide: number) => {
		const turn = random() * 6.3;
		for (let l = from; l < to; l += mix(1.3, 3.4, random())) {
			const sort = anySort();
			const end = Math.min(to, l + mix(2.2, 5.6, random()));
			const off = 0.7 * (random() - 0.5);
			while (l < end) {
				const own = wide * mix(0.78, 1.3, random());
				shrub(l, v + off + 0.3 * Math.sin(l * 0.9 + turn), own, sort, {
					tall: mix(0.38, 0.54, random()),
				});
				l += 0.44 * own;
			}
		}
	};
	const tree = (
		sort: keyof typeof treeModels,
		l: number,
		v: number,
		size: number,
	) => {
		// (None is lower than a man, and its crown is as wide as it is high.)
		if (hides(l, v, 1.5, 3)) return;
		keep(l, v, 0.3);
		// A trained one's long branch reaches out towards the way.
		const turn =
			sort === "trained"
				? outwards(l, v) + Math.PI + 0.9 * (random() - 0.5) - LONG
				: random() * 6.3;
		out.trees.push({
			at: put(l, v, high(l, v) - 0.07),
			turn,
			size,
			model: treeModels[sort],
		} satisfies Trained);
	};
	/** Stones that one steps on, from one place to another. */
	const steps = (
		a: readonly [number, number],
		b: readonly [number, number],
	) => {
		const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
		const many = Math.max(1, Math.round(long / 0.58));
		const [dl, dv] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
		for (let k = 0; k <= many; k++) {
			const on = (k * long) / many;
			const off = (k % 2 ? 0.11 : -0.11) + 0.05 * (random() - 0.5);
			stone(
				"flat",
				a[0] + dl * on - dv * off,
				a[1] + dv * on + dl * off,
				[mix(0.46, 0.56, random()), 0.17, mix(0.38, 0.46, random())],
				// (Their backs lie a hand's thickness over the moss, and level.)
				{ sunk: 0.105, moss: 0.35 },
			);
		}
	};
	/** Three stones that belong together: one stands, two lie by it. */
	const three = (l: number, v: number, tall: number) => {
		const way = random() < 0.5 ? 1 : -1;
		const nearer = v < 0 ? tall : -tall;
		stone("tall", l, v, [0.62 * tall, tall, 0.5 * tall], {
			turn: 0.4 * (random() - 0.5),
		});
		stone(
			"low",
			l + way * 0.78 * tall,
			v + 0.22 * nearer,
			[0.9 * tall, 0.46 * tall, 0.58 * tall],
			{ turn: 0.5 * random() },
		);
		stone(
			"low",
			l - way * 0.62 * tall,
			v + 0.4 * nearer,
			[0.62 * tall, 0.34 * tall, 0.46 * tall],
			{ turn: 2 + random() },
		);
	};
	const { low, feet } = lowlyIn({
		seed,
		high,
		clear,
		dry,
		put,
		out: out.low,
		stones,
		stands: (l, v) =>
			near(taken, l, v, (r) => 0.92 * r + 0.06) ||
			near(grown, l, v, (r) => 0.95 * r) ||
			hides(l, v, 0.3, 0.5),
	});
	/** Where stones begin that lead off the way: by its edge there. */
	const edge = (l: number) =>
		(isPath(span.district) ? halfAt(span, span.from + l) : PATH) + 0.42;
	return {
		random,
		edge,
		high,
		place,
		put,
		keep,
		thing,
		stone,
		shrub,
		clump,
		band,
		tree,
		low,
		feet,
		steps,
		three,
		anySort,
		outwards,
	};
}
export type Yard = ReturnType<typeof yardOf>;
