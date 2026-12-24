import { mix, smooth, type V } from "../vector";
import { works, type Works } from "../works/shape";
import { bowedBridge, plankBridge } from "./bridges";
import { bambooFence } from "./gates";
import { bankHigh } from "./grounds";
import { arbourOf, teahouse, teahouseOf } from "./pavilions";
import { fromAbove, type WaterFace } from "./rim";
import {
	type Scene,
	type SceneKind,
	scenesOf,
	STREAM,
	type Stream,
	streamAt,
	toStream,
} from "./scenes";
import { ladleOn, towards, up, type Wayside } from "./standing";
import type { Span, TourRoad } from "./tour";
import { nothingYet, type Scenery, type Yard, yardOf } from "./yard";

/** A stream's face, and the pebbles at its edge: by how far along it one is and how far beside its middle. */
function faceOf(
	stream: Stream,
	put: (l: number, v: number, h: number) => V,
): WaterFace {
	const step = 0.35;
	// (No wider than it bends: else its face would lie on itself.)
	const wide = stream.half + 0.62;
	const across = 8;
	const many = Math.round((stream.to - stream.from) / step);
	const face = {
		places: [] as V[],
		index: [] as number[],
		deep: [] as number[],
		on: [] as V[],
	};
	let gone = 0;
	for (let k = 0; k <= many; k++) {
		const l = mix(stream.from, stream.to, k / many);
		const v = streamAt(stream, l);
		const lean =
			(streamAt(stream, l + 0.05) - streamAt(stream, l - 0.05)) / 0.1;
		const long = Math.hypot(1, lean);
		if (k) gone += step * long;
		for (let i = 0; i <= across; i++) {
			const w = mix(-wide, wide, i / across);
			const [x, y] = [l - (lean / long) * w, v + w / long];
			const off = toStream(stream, x, y);
			face.places.push(put(x, y, STREAM));
			face.on.push([gone, 0, w]);
			face.deep.push(
				off > 0 ? -Math.min(0.97, off) : 0.36 * smooth(0, 0.8, -off),
			);
			if (!k || !i) continue;
			const a = k * (across + 1) + i;
			const b = a - across - 1;
			face.index.push(b - 1, a - 1, b, b, a - 1, a);
		}
	}
	return fromAbove(face);
}

const fills: Readonly<
	Record<SceneKind, (yard: Yard, scene: Scene, out: Scenery) => void>
> = {
	hills({ random, three, clump, tree, thing, shrub, anySort }, scene) {
		const [first, next] = scene.mounds as [
			Scene["mounds"][number],
			Scene["mounds"][number],
		];
		const between = (first.l + next.l) / 2;
		const way = Math.sign(next.l - first.l);
		tree(
			"trained",
			first.l + way * 1.7,
			first.v - 0.9,
			mix(0.88, 1.1, random()),
		);
		if (scene.to - scene.from > 10)
			tree(
				"maple",
				next.l + way * 0.6,
				next.v + 1.5,
				mix(0.46, 0.56, random()),
			);
		three(between + way * 0.4, 4.7, mix(0.95, 1.3, random()));
		if (random() < 0.6)
			thing("lantern-tall", between - way * 1.7, 3.1, { r: 0.4 });
		else thing("lantern-planted", between - way * 1.5, 2.8, { r: 0.3 });
		clump(first.l - way * 0.4, first.v + 0.9, mix(2.3, 2.9, random()), 7);
		clump(first.l - way * 0.9, first.v - 1.9, mix(1.7, 2.1, random()), 6);
		clump(next.l, next.v - 0.4, mix(1.7, 2.2, random()), 6);
		for (let l = scene.from + 0.6; l < scene.to; l += 1.5 + 0.7 * random())
			shrub(l, 3.1 + 1.3 * random(), mix(0.8, 1.3, random()), anySort());
	},
	lawn({ random, clump, tree, thing, shrub, stone }, scene) {
		const long = scene.to - scene.from;
		const by = (t: number) => scene.from + t * long;
		const way = random() < 0.5 ? 1 : -1;
		const on = (t: number) => by(0.5 + way * (t - 0.5));
		tree("trained", on(0.3), 5.1, mix(0.95, 1.15, random()));
		if (long > 10) tree("pine", on(0.74), 8.8, mix(0.44, 0.52, random()));
		thing("lantern-snow", on(0.58), 3.9, { turn: random(), r: 0.5 });
		stone("low", on(0.58) + way * 0.95, 4.4, [0.85, 0.45, 0.52]);
		stone("low", on(0.24), 3.9, [0.7, 0.36, 0.46]);
		// Two long low bands that swing along, the one further back higher.
		const turn = random() * 6.3;
		for (const [v, wide, tall, sort] of [
			[6.9, 2.5, 0.26, "azalea"],
			[9.1, 2.7, 0.4, "holly"],
		] as const)
			for (let l = scene.from + 0.4; l < scene.to; l += 0.66 * wide) {
				const swing = (at: number) => v + 0.75 * Math.sin(at * 0.5 + turn + v);
				shrub(l, swing(l), wide, sort, {
					tall,
					deep: 0.5,
					turn: Math.atan2(swing(l + 0.2) - swing(l - 0.2), 0.4),
				});
			}
		clump(on(0.88), 4.9, 1.6, 5);
	},
	rocks({ random, stone, shrub, tree, clump, anySort }, scene) {
		const { from, to } = scene;
		const [middle, long] = [(from + to) / 2, to - from];
		const way = random() < 0.5 ? 1 : -1;
		tree("maple", middle - way * 0.24 * long, 5.4, mix(0.5, 0.6, random()));
		tree("maple", middle + way * 0.33 * long, 8.4, mix(0.55, 0.66, random()));
		// Row over row, each stone against the slope and on the two under it.
		for (const [row, v, share, size] of [
			[0, 3.9, 0.36, 1.35],
			[1, 5.5, 0.32, 1.75],
			[2, 7.2, 0.24, 1.9],
		] as const)
			for (
				let l = middle - share * long + 0.4 * row;
				l < middle + share * long;
			) {
				const wide = size * mix(0.62, 1.15, random());
				// (Here and there one is left out, and something grows there.)
				if (random() < 0.84)
					stone(
						row === 2 && random() < 0.5 ? "tall" : "low",
						l + wide / 2,
						v + 0.7 * (random() - 0.5),
						[
							wide,
							wide * mix(0.52, 0.74, random()),
							wide * mix(0.66, 0.8, random()),
						],
						{
							turn: 0.7 * (random() - 0.5),
							moss: mix(1.4, 2, random()),
							sunk: 0.14 * wide,
						},
					);
				else shrub(l + wide / 2, v, 0.95 * wide, anySort());
				l += wide * mix(0.86, 1.02, random());
			}
		clump(middle + way * 0.42 * long, 4.3, 1.7, 5);
		clump(middle - way * 0.42 * long, 5.9, 2, 6);
		for (let l = from + 0.5; l < to; l += 1.3 + 0.9 * random())
			shrub(l, 2.9 + 0.5 * random(), mix(0.62, 1.05, random()), anySort());
		for (let l = from + 0.8; l < to; l += 2.2)
			shrub(l, 9 + 0.6 * random(), mix(1.6, 2.2, random()), anySort());
	},
	brook(yard, scene, out) {
		const { random, stone, shrub, tree, clump, steps, thing, place, anySort } =
			yard;
		const stream = scene.stream!;
		const { l, half } = stream;
		const v = streamAt(stream, l);
		// A bridge where it comes nearest, and stones to it and on from it.
		const [near, far] = [v - half - 0.8, v + half + 0.8];
		const kind = scene.seed % 3;
		const across = {
			from: -(far - near) / 2,
			to: (far - near) / 2,
			high: -0.05,
		};
		const middle = (near + far) / 2;
		if (kind < 2)
			out.works.push(
				(kind ? plankBridge : bowedBridge)(
					place(l, middle, 0),
					across,
					scene.seed,
				),
			);
		else
			out.things.push({
				// One long stone, as it was found.
				model: "stone-flat-a",
				at: yard.put(l, middle, -0.17),
				along: towards(yard.outwards(l)),
				up,
				size: [far - near + 0.5, 0.3, 0.92],
				moss: 0.8,
				seed: scene.seed % 60,
			});
		for (let on = near - 0.2; on < far + 0.4; on += 0.5) yard.keep(l, on, 0.62);
		steps([l, yard.edge(l)], [l, near - 0.42]);
		const way = random() < 0.5 ? 1 : -1;
		const end: readonly [number, number] = [l + way * 1.9, far + 1.7];
		steps([l, far + 0.42], end);
		thing("lantern-snow", end[0] + way * 0.9, end[1] + 0.25, {
			turn: random(),
			r: 0.5,
		});
		// Where it comes from and where it goes to it lies under shrubs, and large stones stand before them.
		for (const end of [stream.from, stream.to]) {
			const out_ = Math.sign(end - l);
			const at = end - out_ * 0.5;
			for (const [dl, dv] of [
				[-1.3, 0.8],
				[0.1, 1.5],
				[1.4, 0.9],
			] as const)
				shrub(at + dl, streamAt(stream, at) + dv, 2.1, "camellia", {
					wild: true,
					tall: 0.7,
					over: true,
				});
			for (const [dl, dv, size] of [
				[-0.95, -0.5, 1.15],
				[1, -0.1, 1.35],
				[0, 0.55, 1.5],
			] as const)
				stone(
					dv > 0 ? "low" : "tall",
					at + dl,
					streamAt(stream, at) + dv,
					[size * 0.9, size, size * 0.7],
					{ moss: 1.5, sunk: 0.3 },
				);
		}
		// Along it, stones on either bank.
		for (
			let at = stream.from + 0.5;
			at < stream.to;
			at += 0.9 + 0.8 * random()
		) {
			if (Math.abs(at - l) < 0.95) continue;
			const lean =
				(streamAt(stream, at + 0.05) - streamAt(stream, at - 0.05)) / 0.1;
			for (const bank of [-1, 1]) {
				if (random() < 0.32) continue;
				const off = bank * (half + 0.16 + 0.25 * random());
				const long = Math.hypot(1, lean);
				const size = mix(0.42, 1, random() ** 1.6);
				stone(
					random() < 0.82 ? "low" : "tall",
					at - (lean / long) * off,
					streamAt(stream, at) + off / long,
					[size, size * mix(0.5, 0.75, random()), size * 0.72],
					{ sunk: 0.16, moss: 1.2 },
				);
			}
		}
		tree("maple", l - way * 2.9, far + 1.2, mix(0.48, 0.58, random()));
		tree("trained", l + way * 3.4, near - 0.9, mix(0.8, 0.95, random()));
		clump(l - way * 2.4, 3, 1.35, 5);
		clump(l + way * 0.6, far + 3, 2.3, 7);
		clump(l - way * 4.7, far + 0.7, 1.9, 6);
		clump(l + way * 5.2, 4.1, 1.8, 6);
		for (let at = scene.from + 0.5; at < scene.to; at += 1.6 + 0.8 * random())
			shrub(at, 2.7 + 0.9 * random(), mix(0.7, 1.15, random()), anySort());
	},
	arbour(
		{
			random,
			edge,
			steps,
			keep,
			clump,
			tree,
			thing,
			three,
			shrub,
			place,
			anySort,
		},
		scene,
		out,
	) {
		const { l, v, high } = scene.pad!;
		out.works.push(...arbourOf(place(l, v, high - 0.02), scene.seed % 90));
		for (const dl of [-1.5, 0, 1.5])
			for (const dv of [-1.5, 0, 1.5]) keep(l + dl, v + dv, 1.05);
		const way = random() < 0.5 ? 1 : -1;
		steps([l + way * 1.5, edge(l + way * 1.5)], [l + way * 0.25, v - 2.2]);
		thing("lantern-tall", l + way * 2.6, v - 2.9, { r: 0.42 });
		three(l - way * 2.9, 4.3, 1.05);
		tree("maple", l - way * 3.6, v + 1.2, mix(0.5, 0.6, random()));
		tree("trained", l + way * 4.6, v - 1.6, mix(0.85, 1.05, random()));
		clump(l - way * 2.1, 2.9, 1.25, 5);
		clump(l + way * 3.4, v + 0.9, 2, 7);
		clump(l - way * 4.6, v - 1, 2.1, 7);
		clump(l, v + 3.2, 2.3, 6);
		for (let at = scene.from + 0.5; at < scene.to; at += 1.5 + 0.8 * random())
			shrub(at, 2.7 + 1.2 * random(), mix(0.7, 1.25, random()), anySort());
	},
	teahouse(yard, scene, out) {
		const {
			random,
			steps,
			keep,
			clump,
			tree,
			thing,
			stone,
			shrub,
			place,
			anySort,
		} = yard;
		const { l, v, high } = scene.pad!;
		const own = place(l, v, high);
		const [halfX, halfY] = teahouse.half;
		out.works.push(teahouseOf(own, scene.seed % 90));
		/** How far along the way its own right hand goes. */
		const right = -scene.side;
		const door: readonly [number, number] = [
			l + right * (-halfX + 0.68),
			v - halfY - 0.45,
		];
		for (let dl = -halfX; dl <= halfX + 0.1; dl += halfX / 2)
			for (const dv of [-1.3, -0.2, 0.9]) keep(l + dl, v + dv, 0.95);
		thing("step-stone", ...door, {
			size: [0.72, 0.42, 0.44],
			sunk: 0.1,
			moss: 0.4,
			r: 0.4,
		});
		steps(
			[door[0] + right * 0.7, yard.edge(door[0] + right * 0.7)],
			[door[0] + right * 0.05, door[1] - 0.62],
		);
		// The basin that one washes one's hands at, before one goes in: a stone to stand on, a lantern to see by.
		const wash: readonly [number, number] = [l + right * 1.5, v - halfY - 1.5];
		const basin = thing("basin-round", wash[0], wash[1] + 0.42, { r: 0.4 });
		out.things.push(ladleOn(basin));
		stone("flat", wash[0], wash[1] - 0.3, [0.66, 0.24, 0.5], {
			sunk: 0.12,
			moss: 0.3,
		});
		stone("low", wash[0] + right * 0.62, wash[1] + 0.2, [0.55, 0.36, 0.4]);
		stone("low", wash[0] - right * 0.6, wash[1] + 0.35, [0.5, 0.3, 0.4]);
		thing("lantern-planted", wash[0] + right * 0.55, wash[1] + 0.95, {
			r: 0.28,
		});
		// Fences of split bamboo shut it off on either side.
		const fence = works();
		for (const [k, side] of [-1, 1].entries()) {
			const [a, b] = [side * (halfX + 0.75), side * (halfX + 3)];
			bambooFence(fence, own, [a, 0.35], [b, 0.35], (scene.seed + 7 * k) % 60);
			for (let r = Math.abs(a); r < Math.abs(b); r += 0.4)
				keep(l + right * side * r, v + 0.35, 0.22);
		}
		out.works.push(fence);
		tree("maple", l - right * 3.4, v - 1.9, mix(0.46, 0.55, random()));
		tree("trained", l + right * 4.3, v - 1.3, mix(0.8, 0.95, random()));
		clump(l + right * 3.3, 3.7, 1.7, 6);
		clump(l - right * 3.9, 4, 1.7, 6);
		clump(l - right * 4.2, v + 2.1, 2.2, 6);
		clump(l + right * 4.1, v + 2.1, 2.2, 6);
		for (let at = scene.from + 0.5; at < scene.to; at += 1.6 + 0.9 * random())
			shrub(at, 2.7 + 0.8 * random(), mix(0.65, 1.1, random()), anySort());
	},
};

/** By the way to the pagoda, behind its lanterns, all is low: it is the tower that one looks at. */
export function avenueSide(
	{ random, clump, three, shrub, anySort }: Yard,
	long: number,
) {
	for (const side of [-1, 1])
		for (
			let l = 13 + 4 * random(), k = side > 0 ? 0 : 2;
			l < 76;
			l += 6 + 2.5 * random(), k++
		) {
			const v = side * mix(5.4, 6.6, random());
			if (k % 4 === 1) three(l, v + side, mix(0.75, 1.05, random()));
			clump(l + (k % 4 === 1 ? 1.9 : 0), v, mix(1.5, 2, random()), 6);
			clump(
				l + 3.2 * random(),
				side * mix(9.2, 11.5, random()),
				mix(1.7, 2.3, random()),
				6,
			);
			shrub(l + 3, side * mix(4.4, 5, random()), 0.9, anySort());
		}
	// And past its terrace, where the bamboo begins.
	for (const side of [-1, 1]) {
		clump(long - 6.5, side * 5.6, 1.7, 6);
		clump(long - 4, side * 9.8, 2.1, 6);
	}
}

/** Among the old cedars' trunks, before one comes to the oldest: a stone here and there, green all over, with low shrubs at its foot. */
export function cedarFeet({ random, stone, shrub, anySort }: Yard) {
	for (const side of [-1, 1])
		for (let l = 4 + 3 * random(); l < 33; l += 5.5 + 2.5 * random()) {
			const v = side * mix(4.6, 7.2, random());
			const wide = mix(0.9, 1.7, random());
			stone("low", l, v, [wide, 0.6 * wide, 0.72 * wide], {
				moss: 2,
				sunk: 0.14 * wide,
			});
			for (let k = 0; k < 4; k++) {
				const way = 1.6 * k + random();
				shrub(
					l + 1.15 * wide * Math.cos(way),
					v + 1.05 * wide * Math.sin(way),
					mix(0.7, 1.15, random()),
					anySort(),
					{ wild: true, tall: mix(0.45, 0.6, random()) },
				);
			}
		}
}

/** What closes a scene off from the wood: shrubs that grow as they will on its last rise, and trees with low crowns. */
function backOf({ random, shrub, tree }: Yard, { from, to, stream }: Scene) {
	for (let l = from + 1.4; l < to; l += 4.2 + 1.6 * random())
		if (!stream || Math.abs(streamAt(stream, l) - 12) > 1.4)
			tree(
				random() < 0.6 ? "broad" : "maple",
				l,
				12.3 + 0.7 * random(),
				mix(0.5, 0.68, random()),
			);
	for (const v of [10.6, 12.4])
		for (let l = from + random(); l < to + 0.4; l += 1.7 + 0.7 * random())
			shrub(
				l,
				v + 0.8 * (random() - 0.5),
				mix(2.1, 3, random()),
				random() < 0.7 ? "camellia" : "azalea",
				{ wild: true, tall: mix(0.6, 0.86, random()), over: true },
			);
}

/** All that stands in a span's scenes, scene by scene: one may do something else each time it yields. */
export function* sceneryOf(
	road: TourRoad,
	span: Span,
	origin: readonly [number, number],
): Generator<void, Scenery> {
	const out = nothingYet();
	for (const scene of scenesOf(span)) {
		const { seed, side, stream } = scene;
		const yard = yardOf(
			road,
			span,
			origin,
			{
				seed,
				side,
				high: (l, v) => bankHigh(span, span.from + l, v * side),
				dry: (l, v) =>
					stream && l > stream.from && l < stream.to
						? toStream(stream, l, v)
						: Infinity,
			},
			out,
		);
		if (scene.stream)
			out.streams.push({
				runs: scene.stream.runs,
				face: faceOf(scene.stream, yard.put),
			});
		fills[scene.kind](yard, scene, out);
		yield;
		backOf(yard, scene);
		yield;
	}
	return out;
}
/** Puts scenes to what else lies by a path. */
export const withScenery = (own: Wayside, scenery: Scenery): Wayside => ({
	...own,
	works: [...own.works, ...(scenery.works as Works[])],
	things: [...own.things, ...scenery.things],
	trees: [...(own.trees ?? []), ...scenery.trees],
	shrubs: [...(own.shrubs ?? []), ...scenery.shrubs],
	streams: [...(own.streams ?? []), ...scenery.streams],
});
