import { randomOf } from "../random";
import { mix, type V } from "../vector";
import { halfAt } from "./grounds";
import type { Trained } from "./grove-three";
import { placeAt } from "./kinds";
import type { GardenModel, Thing } from "./models";
import type { ShrubSort } from "./shrubs";
import { LONG, standing, treeModels, type Wayside } from "./standing";
import { besideOf, isPath, PATH, type Span, type TourRoad } from "./tour";

/** What stands in the scenes by a path (./scenes.ts). */
export type Scenery = Required<
	Pick<Wayside, "works" | "things" | "trees" | "shrubs" | "streams">
>;

export const nothingYet = (): Scenery => ({
	works: [],
	things: [],
	trees: [],
	shrubs: [],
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
	const stone = (
		form: "tall" | "low" | "flat",
		l: number,
		v: number,
		size: V,
		more: { turn?: number; moss?: number; sunk?: number } = {},
	) =>
		thing(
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
	const tree = (
		sort: keyof typeof treeModels,
		l: number,
		v: number,
		size: number,
	) => {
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
		tree,
		steps,
		three,
		anySort,
		outwards,
	};
}
export type Yard = ReturnType<typeof yardOf>;
