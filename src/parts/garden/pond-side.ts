import { randomOf } from "../random";
import { add, mix, unit, type V } from "../vector";
import { beam, FROTH, tube, works, type Works } from "../works/shape";
import { bowedBridge } from "./bridges";
import { placeAt } from "./kinds";
import { bridge, type InPond, islandPine, laidAt, shoreStones } from "./pond";
import {
	fall,
	island,
	shoreHigh,
	shoreline,
	toIsland,
	toShore,
	WATER,
} from "./pond-shape";
import type { Scenery, Yard } from "./yard";
import type { GardenModel } from "./models";

/** What grows and stands round a pond (./pond-shape.ts), besides the stones of its edge. */

/** Where water lilies lie on it. */
const lilies = [
	[14.5, 6.4],
	[33.5, 19.5],
	[20.5, -12],
	[34, -9.5],
] as const;

/** The bridge to its island: from the tongue of land by the way's own bridge, towards the island's middle. */
export const toTheIsland = (() => {
	const from = [32.6, 6.9] as const;
	const long = Math.hypot(island.at[0] - from[0], island.at[1] - from[1]);
	const way = [
		(island.at[0] - from[0]) / long,
		(island.at[1] - from[1]) / long,
	] as const;
	const on = (off: number) =>
		[from[0] + way[0] * off, from[1] + way[1] * off] as const;
	let begins = 0;
	while (toShore(...on(begins)) < 0) begins += 0.05;
	let ends = begins + 1;
	while (toIsland(...on(ends)) > 0) ends += 0.05;
	return { on, way, begins: begins - 0.75, ends: ends + 0.75 };
})();

/** The bridge, and the piers under it that stand in the water. */
function islandBridge(place: InPond, seed: number): Works[] {
	const { on, begins, ends } = toTheIsland;
	const middle = (begins + ends) / 2;
	const half = (ends - begins) / 2;
	const [a, b] = [place(...on(middle), 0), place(...on(middle + 1), 0)];
	const own = placeAt(a, Math.atan2(b[2] - a[2], b[0] - a[0]));
	const high = WATER + 0.2;
	const piers = works();
	for (const k of [-1, 1]) {
		const away = (k * half) / 3;
		// (Its slabs' undersides are there: ./bridges.ts.)
		const under = high + 0.1 + 0.066 * 2 * half * (1 - 1 / 9) - 0.17;
		const of = { stuff: "dressed", shade: 0.8 } as const;
		for (const side of [-1, 1])
			beam(
				piers,
				own(side * 0.4, WATER - 0.98, away),
				own(side * 0.4, under - 0.13, away),
				[0.17, 0.17],
				{ ...of, seed: 3 + k + 2 * side, up: unit(add(b, a, -1)) },
			);
		beam(
			piers,
			own(-0.72, under - 0.075, away),
			own(0.72, under - 0.075, away),
			[0.15, 0.22],
			{ ...of, seed: 9 + k },
		);
	}
	return [bowedBridge(own, { from: -half, to: half, high }, seed), piers];
}

/** Water that leaves a lip between two tall stones, comes down on a low one and from that into the pond. */
function waterfall(
	place: InPond,
	{ random, thing, stone, keep }: Yard,
	out: Scenery,
): Works {
	const water = works();
	const [c, s] = fall.out;
	/** `to`: metres into the land, `aside`: along the shore. */
	const at = (to: number, aside: number) =>
		[fall.l + c * to - s * aside, fall.v + s * to + c * aside] as const;
	const face = (to: number, aside: number, h: number): V =>
		place(...at(to, aside), WATER + h);
	const front = unit(add(face(-1, 0, 0), face(0, 0, 0), -1));
	/** From lip to pool: how far into the land and how high it is, how wide, and how far to the side. */
	const course = [
		[1.5, 2.02, 0.5, 0.05],
		[0.98, 1.99, 0.52, 0.05],
		[0.82, 1.86, 0.54, 0.05],
		[0.72, 1.3, 0.56, 0.04],
		[0.67, 0.62, 0.6, 0.02],
		[0.36, 0.55, 0.72, 0],
		[0.22, 0.42, 0.76, 0],
		[0.14, -0.14, 0.8, 0],
	] as const;
	for (const [k, [to, h, wide, aside]] of course.slice(1).entries()) {
		const [from, over, , before] = course[k]!;
		const [a, b] = [face(from, before, over), face(to, aside, h)];
		// (Each piece reaches a little under the one before it.)
		beam(water, add(a, unit(add(b, a, -1)), -0.012), b, [0.03, wide], {
			stuff: "fall",
			seed: 1,
			up: unit(add(front, [0, 1, 0], 0.4)),
		});
	}
	// The froth on the pool, where it falls in.
	const [near, off] = [face(0.5, 0, 0.012), face(-1, 0, 0.012)];
	beam(water, near, off, [0.004, 1.5], { stuff: "fall", seed: FROTH });
	const turn = Math.atan2(s, c);
	/** A stone whose foot is `h` over the water, wherever the ground is. */
	const set = (
		model: GardenModel,
		to: number,
		aside: number,
		h: number,
		size: V,
		turned = 0,
	) => {
		const one = thing(model, ...at(to, aside), {
			size,
			turn: turn + turned,
			moss: 1.5,
			r: 0.45 * size[0],
		});
		out.things[out.things.indexOf(one)] = {
			...one,
			at: face(to, aside, h),
		};
	};
	// Behind the water a broad one; under the lip a flat one, and one that it breaks on.
	set("stone-tall-c", 1.42, 0.05, -0.4, [1.5, 2.32, 0.95], Math.PI / 2);
	set("stone-flat-a", 1.3, 0.05, 1.72, [0.95, 0.27, 0.8], Math.PI / 2);
	set("stone-low-b", 0.62, 0, -0.35, [1.15, 0.92, 0.66], Math.PI / 2);
	// The two that stand by it, the one higher than the other, and what lies at their feet.
	set("stone-tall-a", 0.95, 0.84, -0.3, [0.98, 2.95, 0.86], 1.2);
	set("stone-tall-b", 1.0, -0.82, -0.3, [0.92, 2.6, 0.8], 1.9);
	for (const [to, aside, tall, wide] of [
		[0.42, 1.35, 1.15, 1.25],
		[0.5, -1.4, 0.95, 1.2],
		[-0.3, 0.95, 0.62, 0.95],
		[-0.42, -0.85, 0.5, 0.85],
		[1.2, 2.3, 1.25, 1.6],
		[1.3, -2.3, 1.1, 1.5],
	] as const)
		stone("low", ...at(to, aside), [wide, tall, 0.74 * wide], {
			turn: turn + Math.PI / 2 + 0.5 * (random() - 0.5),
			moss: 1.5,
			sunk: 0.2 * tall,
		});
	keep(...at(1, 0), 1.2);
	return water;
}

/** Logs that hold the bank where it is laid with no stones, one by the other, some higher and some lower. */
function* logs(place: InPond, seed: number): Generator<void, Works[]> {
	const all: Works[] = [];
	const random = randomOf(seed, 643);
	let out = works();
	let many = 0;
	for (const [k, one] of shoreline.entries()) {
		const next = shoreline[(k + 1) % shoreline.length]!;
		if (Math.abs(one.v) < 2.7 || Math.abs(one.v) > 13) continue;
		if (laidAt(k * 0.35, seed) >= -0.4) continue;
		for (let i = 0; i < 3; i++) {
			const t = i / 3;
			const [l, v] = [mix(one.l, next.l, t), mix(one.v, next.v, t)];
			const top = WATER + 0.07 + 0.13 * random();
			const thick = 0.054 + 0.008 * random();
			tube(
				out,
				[
					[place(l, v, WATER - 0.55), thick],
					[place(l, v, top), thick * 0.97],
				],
				{
					stuff: "bark",
					shade: 0.8 + 0.3 * random(),
					seed: Math.floor(random() * 60),
					sides: 7,
				},
			);
			if (++many % 60) continue;
			all.push(out);
			out = works();
			yield;
		}
	}
	all.push(out);
	return all;
}

export function* pondSide(
	yard: Yard,
	place: InPond,
	seed: number,
	out: Scenery,
): Generator<void, void> {
	const {
		random,
		low,
		clump,
		shrub,
		stone,
		thing,
		tree,
		keep,
		steps,
		anySort,
	} = yard;
	for (const { l, v, size } of shoreStones(seed)) keep(l, v, 0.42 * size[0]);
	keep(...islandPine, 0.4);
	const { on, begins, ends } = toTheIsland;
	for (let off = begins - 0.4; off < ends + 0.6; off += 0.5)
		keep(...on(off), 0.75);
	out.works.push(...islandBridge(place, seed % 90));
	const foot = on(begins - 0.45);
	steps([bridge[1] + 1.1, yard.edge(bridge[1] + 1.1)], foot);
	yield;
	out.works.push(waterfall(place, yard, out));
	yield;
	out.works.push(...(yield* logs(place, seed)));

	// The lantern with the wide hat on the island's edge, its light on the water.
	thing("lantern-snow", 24.2, 10.75, { turn: 0.4, r: 0.55, sunk: 0.03 });
	for (const [l, v, wide] of [
		[23.1, 11.5, 1.25],
		[22.4, 12.3, 1.0],
		[24.4, 13.4, 1.3],
		[26.6, 13.6, 1.35],
		[27.2, 12.9, 0.95],
	] as const)
		shrub(l, v, wide, "azalea", { over: true });
	// On the hill round the fall, one behind the other, and over it a maple.
	const [c, s] = fall.out;
	const hill = (to: number, aside: number) =>
		[fall.l + c * to - s * aside, fall.v + s * to + c * aside] as const;
	tree("maple", ...hill(3.1, -1.7), 0.62);
	tree("pine", ...hill(4.4, 2.4), 0.5);
	for (const [to, aside, wide] of [
		[2.4, 1.7, 1.9],
		[2.5, 0.2, 1.5],
		[2.3, -1.4, 1.7],
		[1.9, 3.3, 1.8],
		[2, -3.2, 1.9],
		[1.7, 2.9, 1.2],
		[2.4, 2.8, 1.3],
		[1.5, -3.1, 1.2],
		[3, 2, 1.5],
		[3.6, 0.9, 2.3],
		[3.4, -3.4, 2.3],
		[1.1, 4.6, 1.5],
		[1.2, -4.5, 1.5],
		[4.4, -1.2, 2.5],
	] as const)
		shrub(...hill(to, aside), wide, to > 3 ? "camellia" : "azalea");
	yield;

	// Along all of the edge: round ones down to the water, and higher ones behind them.
	let next = 0;
	for (const [k, { l, v, out: land }] of shoreline.entries()) {
		const along = k * 0.35;
		if (along < next || Math.abs(v) < 2.9) continue;
		const wide = mix(0.95, 1.9, random());
		const off = 0.42 * wide + 0.25;
		shrub(l + land[0] * off, v + land[1] * off, wide, anySort());
		if (random() < 0.72) {
			const back = off + 0.55 * wide + mix(0.5, 1.3, random());
			shrub(
				l + land[0] * back - land[1] * 0.5,
				v + land[1] * back + land[0] * 0.5,
				mix(1.3, 2.5, random()),
				anySort(),
			);
		}
		next = along + wide * mix(0.8, 1.5, random());
		if (k % 90 < 3) yield;
	}
	// Two trained pines lean out over it from the banks that one comes from and goes to, and by the way stand clumps.
	tree("trained", 12.2, -4.6, 0.95);
	tree("trained", 38.6, -3.6, 1.05);
	tree("maple", 8.7, 9.6, 0.55);
	tree("maple", 41.5, 5.8, 0.6);
	clump(6.6, 4, 1.9, 6);
	clump(7.2, -5.4, 2.2, 7);
	clump(40.4, -6.6, 2.1, 7);
	clump(44.6, 3.8, 1.8, 6);
	clump(3.2, -3, 1.3, 5);
	clump(47.4, -3.2, 1.6, 6);
	stone("low", 43.4, 3, [1.1, 0.6, 0.7]);
	stone("tall", 9.6, -3.1, [0.7, 1.15, 0.55]);
	for (const side of [-1, 1])
		for (const [from, to] of [
			[1, 11],
			[38, 50],
		] as const)
			for (let l = from; l < to; l += 1.7 + 0.9 * random())
				shrub(
					l,
					side * mix(2.7, 4.4, random()),
					mix(0.7, 1.25, random()),
					anySort(),
				);
	yield;
	// Ferns by the stones, reeds in the shallows here and there, and water lilies where nobody looks for the carp.
	yard.feet(0.7);
	for (const [k, { l, v, out: land }] of shoreline.entries())
		if (Math.abs(v) > 4 && k % 90 > 52)
			for (const off of [0.25, 0.6])
				low(
					"reed",
					l - land[0] * off,
					v - land[1] * off,
					0.95,
					0.9,
					WATER - 0.1,
				);
	for (const [l, v] of lilies)
		for (let k = 0; k < 16; k++) {
			const [way, off] = [k * 2.4, 0.5 * Math.sqrt(k)];
			const [x, y] = [l + 1.2 * off * Math.cos(way), v + off * Math.sin(way)];
			if (toShore(x, y) > 0.5) low("lily", x, y, 0.8, 1, WATER + 0.03);
		}
	yield;
	// Further from the water, what closes it off from the wood.
	for (let l = 2; l < 51; l += 2.1 + random())
		for (const v of [-13.5, 13.5]) {
			const [x, y] = [l, v + (v > 0 ? 1 : -1) * 2 * random()];
			if (shoreHigh(x, y, 0) < -0.2) continue;
			shrub(x, y, mix(2, 3, random()), "camellia", { wild: true, tall: 0.7 });
		}
}
