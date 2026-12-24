import { expect, test } from "bun:test";
import { corridorMoss, pathBanks } from "../src/parts/garden/banks";
import { atOnce } from "../src/parts/making";
import { blindsOf } from "../src/parts/garden/blinds";
import { verandaOf, wallsOf } from "../src/parts/garden/built";
import { corridor, corridorOf } from "../src/parts/garden/corridor";
import { bambooGate, tiledGate } from "../src/parts/garden/gates";
import { hallOf } from "../src/parts/garden/halls";
import { HALL_END, OUT } from "../src/parts/garden/roofs";
import { court, placeAt, veranda } from "../src/parts/garden/kinds";
import { farOf, looks, looksAfter } from "../src/parts/garden/compose";
import { courtPiece, hippedAt } from "../src/parts/garden/furnish";
import {
	bankHigh,
	LAND,
	SPACING,
	treeAt,
	woodsOf,
} from "../src/parts/garden/grounds";
import { trainedPine } from "../src/parts/trees/conifers";
import { trained } from "../src/parts/trees/trained";
import {
	cutStones,
	foundStones,
	JOINT,
	paved,
	type Spot,
} from "../src/parts/garden/paving";
import {
	besideOf,
	corridorLine,
	courtOf,
	GATE,
	isPath,
	PATH,
	plan,
	rightAt,
	roofAt,
	type Span,
	spansOf,
} from "../src/parts/garden/tour";
import { cross, dot, length, sub, unit, type V } from "../src/parts/vector";
import type { Works } from "../src/parts/works/shape";
import { gardenWay } from "../src/themes/walk/garden-way";
import { createTownStreet } from "../src/themes/walk/street";
import { flickering, joined, met, reversed } from "./joinery";

const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
const roadOf = (seed: number) => createTownStreet(plan, seed);
const FAR = 1400;
const of = (spans: readonly Span[], district: Span["district"]) =>
	spans.filter((span) => span.district === district);

const round = [
	["gate", "pond", "court", "corridor", "court"],
	["pagoda", "bamboo", "court", "corridor", "court", "cedars"],
].flat();
test("one goes through a gate and over a pond, along two courts, to a pagoda and through bamboo, along two more and under old cedars", () => {
	for (const seed of seeds) {
		const spans = spansOf(roadOf(seed), 0, FAR);
		expect(spans.length).toBeGreaterThan(24);
		const gates = of(spans, "gate").map(({ set }) => set);
		gates.forEach((set, k) => k && expect(set).not.toBe(gates[k - 1]!));
		spans.forEach((span, k) => {
			expect(span.before).toBe(spans[k - 1]?.district);
			if (k) expect(span.from).toBe(spans[k - 1]!.to);
			if (k < spans.length - 1) expect(span.after).toBe(spans[k + 1]!.district);
			expect(span.district).toBe(round[k % round.length] as Span["district"]);
		});
	}
});

test("in each part of the way one meets two courts that chance chose, with nothing alike, and in the next part others", () => {
	const met = new Set<string>();
	for (const seed of seeds) {
		const spans = of(spansOf(roadOf(seed), 0, FAR), "court");
		for (let k = 0; k + 1 < spans.length; k += 2) {
			const [first, next] = [spans[k]!, spans[k + 1]!];
			expect(looksAfter(first.set)).toContain(next.set);
			if (k) expect(first.set).not.toBe(spans[k - 1]!.set);
			for (const { set } of [first, next]) met.add(looks[set]!.theme);
		}
		// About fifty metres each.
		for (const { from, to } of spans.slice(0, -1))
			expect(Math.abs(to - from - 50)).toBeLessThan(2);
	}
	expect(met.size).toBe(new Set(looks.map(({ theme }) => theme)).size);
});

test("a district is the same whole one from wherever along the way one looks at it", () => {
	for (const seed of seeds.slice(0, 3)) {
		const road = roadOf(seed);
		const all = spansOf(road, 0, 900);
		for (let from = 0; from < 800; from += 17)
			for (const span of spansOf(road, from, from + 40))
				expect(all).toContainEqual(span);
	}
});

/** What a court takes up with its hall, in the court's own axes: `right`, and `away`, as far as any of them goes with its water. */
const TAKES = {
	side: HALL_END + 0.8,
	back: -13.4,
	far: Math.max(...looks.map((_, set) => farOf(set))),
};
test("no court or hall stands in another or on the way, and the way comes in and goes out at its ends", () => {
	for (const seed of seeds) {
		const road = roadOf(seed);
		const at = besideOf(road);
		const courts = of(spansOf(road, 0, FAR), "court").map((span) => {
			const place = courtOf(road, span);
			const zero = place(0, 0, 0);
			const [right, away] = [place(1, 0, 0), place(0, 0, 1)].map((p) =>
				sub(p, zero),
			) as [V, V];
			const own = (p: V) => {
				const off = sub(p, zero);
				return [dot(off, right), dot(off, away)] as const;
			};
			const rim: V[] = [];
			for (let t = 0; t <= 1; t += 0.05) {
				const across = TAKES.side * (2 * t - 1);
				const along = TAKES.back + (TAKES.far - TAKES.back) * t;
				rim.push(place(across, 0, TAKES.back), place(across, 0, TAKES.far));
				rim.push(place(-TAKES.side, 0, along), place(TAKES.side, 0, along));
			}
			return { span, own, rim };
		});
		for (const { span, own } of courts) {
			for (const other of courts)
				if (other.span !== span)
					for (const p of other.rim) {
						const [right, away] = own(p);
						expect(
							Math.abs(right) < TAKES.side &&
								away > TAKES.back &&
								away < TAKES.far,
						).toBe(false);
					}
			for (let s = span.from - 90; s < span.to + 90; s += 0.5) {
				if (s < 0) continue;
				const [right, away] = own(at(s, 0, 0));
				if (s > span.from && s < span.to) {
					expect(away).toBeCloseTo(-veranda.wide / 2, 4);
					expect(right).toBeCloseTo(rightAt(span, s), 4);
				} else
					expect(
						Math.abs(right) < HALL_END && away > TAKES.back && away < TAKES.far,
					).toBe(false);
			}
		}
	}
});

test("a corridor goes from hall to hall, and one who follows the way keeps to its middle", () => {
	for (const seed of seeds) {
		const road = roadOf(seed);
		for (const span of of(spansOf(road, 0, FAR), "corridor")) {
			const line = corridorLine(road, span);
			expect(line.length).toBe(4);
			const legs = line.slice(1).map((b, k) => unit(sub(b, line[k]!)));
			expect(dot(legs[0]!, legs[1]!)).toBeCloseTo(Math.cos(Math.PI / 8), 3);
			expect(dot(legs[1]!, legs[2]!)).toBeCloseTo(Math.cos(Math.PI / 8), 3);
			for (let s = span.from; s <= span.to; s += 0.25) {
				const p = besideOf(road)(s, 0, 0);
				const off = Math.min(
					...legs.map((d, k) => {
						const from = sub(p, line[k]!);
						const long = length(sub(line[k + 1]!, line[k]!));
						const on = Math.min(long, Math.max(0, dot(from, d)));
						return length(sub(from, [d[0] * on, 0, d[2] * on]));
					}),
				);
				expect(off).toBeLessThan(0.35);
			}
		}
	}
});

const here = placeAt([0, 0, 0], 0);
const sample = (() => {
	const road = roadOf(3);
	const spans = spansOf(road, 0, 620);
	return { road, spans, at: besideOf(road) };
})();
const builtBy: Readonly<Record<string, () => Works>> = {
	"a corridor": () =>
		corridorOf(
			corridorLine(sample.road, of(sample.spans, "corridor")[0]!),
			-LAND,
			3,
		),
	"a corridor that bends the other way": () =>
		corridorOf(
			corridorLine(sample.road, of(sample.spans, "corridor")[1]!),
			-LAND,
			3,
		),
	"a hall with its court": () =>
		joined(hallOf(here), verandaOf(here, 3), wallsOf(here)),
	"a veranda with its blinds": () =>
		joined(verandaOf(here, 3), blindsOf(here, 3)),
	"a hall that one comes to over a path, its doors open": () =>
		joined(hallOf(here, [true, true]), verandaOf(here, 4)),
	"a gate of tiles": () => tiledGate(here, 9.4, 3).works,
	"a gate of bamboo": () => bambooGate(here, 7.6, 3).works,
};
for (const [name, build] of Object.entries(builtBy))
	test(`${name} is whole: no two faces in one plane, none inside out`, () => {
		const works = build();
		expect(
			[...works.position, ...works.normal, ...works.grain, ...works.look].every(
				Number.isFinite,
			),
		).toBe(true);
		expect(works.index.length / 3).toBeLessThan(40_000);
		const say = (all: V[]) =>
			[...new Set(all.map((v) => v.map((x) => x.toFixed(2)).join()))].slice(
				0,
				12,
			);
		expect(say(reversed(works))).toEqual([]);
		expect(say(flickering(works))).toEqual([]);
	});

/** What of it comes within `reach` of the places on the ground between two of them. */
function about(all: Works, [a, b]: readonly [V, V], reach: number): Works {
	const off = [0, 2].map((i) => [
		Math.min(a[i]!, b[i]!) - reach,
		Math.max(a[i]!, b[i]!) + reach,
	]) as [[number, number], [number, number]];
	const index: number[] = [];
	for (let k = 0; k < all.index.length; k += 3) {
		const own = all.index.slice(k, k + 3);
		const apart = off.some(([low, high], i) => {
			const at = own.map((n) => all.position[n * 3 + i * 2]!);
			return Math.max(...at) < low || Math.min(...at) > high;
		});
		if (!apart) index.push(...own);
	}
	return { ...all, index };
}
test("nothing stands in one's way, through a gate, along a veranda and a corridor and from each into the next", () => {
	const { road, spans, at } = sample;
	// (What stands by the other paths: garden-paths.test.ts.)
	const built = spans.slice(0, 11).map((span): Works => {
		if (span.district === "corridor")
			return corridorOf(corridorLine(road, span), -LAND, 1);
		if (span.district === "court") {
			const place = courtOf(road, span);
			return joined(
				hallOf(place, hippedAt(span)),
				verandaOf(place, 1),
				blindsOf(place, 1),
				wallsOf(place),
			);
		}
		if (span.district !== "gate") return joined();
		const { x, z, heading } = road.at(span.from + GATE);
		const place = placeAt([x, 0, z], heading);
		return (span.set ? bambooGate(place, 7.6, 1) : tiledGate(place, 9.4, 1))
			.works;
	});
	const STEP = 3;
	const met_: string[] = [];
	for (const [k, { from, to }] of spans.slice(0, 10).entries()) {
		// Its own, and what of the ones before and after it reaches over.
		const all = joined(...built.slice(Math.max(0, k - 1), k + 2));
		if (!all.index.length) continue;
		for (let s = from + 0.2; s < to; s += STEP) {
			const near = about(all, [at(s, 0, 0), at(s + STEP, 0, 0)], 1.2);
			for (const u of [-0.7, 0, 0.7])
				for (const h of [0.12, 0.9, 1.6, 2]) {
					const [a, b] = [at(s, u, h), at(s + STEP, u, h)];
					const far = length(sub(b, a));
					for (const { far: off } of met(near, a, unit(sub(b, a))))
						if (off < far) met_.push(`${(s + off).toFixed(1)} ${u} ${h}`);
				}
		}
	}
	expect(met_).toEqual([]);
});

test("a court's trained pine reaches over the sand, whichever way the court lies", () => {
	const { height } = trainedPine.habit;
	let long: V = [0, 0, 0];
	for (const at of trained(
		trainedPine.training!,
		trainedPine.habit,
		trainedPine.seed,
	).at)
		if (
			at[1] < 0.55 * height &&
			Math.hypot(at[0], at[2]) > Math.hypot(long[0], long[2])
		)
			long = [...at];
	let many = 0;
	for (const seed of seeds) {
		const road = roadOf(seed);
		for (const span of of(spansOf(road, 0, 900), "court")) {
			const place = courtOf(road, span);
			const zero = place(0, 0, 0);
			const out = sub(place(0, 0, 1), zero);
			for (const { at, turn, model, size = 1 } of courtPiece(road, span, [0, 0])
				.trees) {
				// (Only those that are trained have such a branch.)
				if (model !== undefined) continue;
				many++;
				// (As ../src/parts/trees/shaders.ts turns it.)
				const [c, s] = [Math.cos(turn), Math.sin(turn)];
				const tip = [
					at[0] + long[0] * c - long[2] * s,
					at[2] + long[0] * s + long[2] * c,
				] as const;
				const nearer = (at[0] - tip[0]) * out[0] + (at[2] - tip[1]) * out[2];
				expect(nearer / size).toBeGreaterThan(1.2);
			}
		}
	}
	expect(many).toBeGreaterThan(20);
});

const areaOf = (outline: readonly Spot[]) =>
	Math.abs(
		outline.reduce((sum, a, k) => {
			const b = outline[(k + 1) % outline.length]!;
			return sum + (a[0] * b[1] - a[1] * b[0]) / 2;
		}, 0),
	);
/** Whether a place lies in an outline without a hollow. */
const within = (outline: readonly Spot[], [x, y]: Spot) => {
	const sides = outline.map((a, k) => {
		const b = outline[(k + 1) % outline.length]!;
		return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
	});
	return sides.every((v) => v > 0) || sides.every((v) => v < 0);
};
test("a path is laid close with stones, and none lies on another", () => {
	for (const seed of [1, 2, 3])
		for (const [name, lay] of [
			["found", foundStones],
			["cut", cutStones],
		] as const) {
			const long = 14.6;
			const stones = lay(long, PATH, seed);
			const all = stones.reduce((sum, own) => sum + areaOf(own), 0);
			expect(all / (2 * PATH * long)).toBeGreaterThan(
				name === "cut" ? 0.92 : 0.86,
			);
			for (const own of stones) {
				// None is so small that it would tip, or longer than two can carry.
				expect(areaOf(own)).toBeGreaterThan(0.03);
				expect(areaOf(own)).toBeLessThan(0.45);
				for (const [l, w] of own) {
					expect(l).toBeGreaterThanOrEqual(0);
					expect(l).toBeLessThanOrEqual(long);
					expect(Math.abs(w)).toBeLessThanOrEqual(PATH + 1e-9);
					expect(
						stones.some((other) => other !== own && within(other, [l, w])),
					).toBe(false);
				}
			}
		}
});
test("where stones are cut no joint goes across another: three meet at a corner, never four", () => {
	for (const seed of seeds) {
		const stones = cutStones(20, PATH, seed);
		const corners = stones.flat();
		for (const [x, y] of corners) {
			// (The path's own edges and ends are no joints.)
			const near = corners.filter(
				([a, b]) => Math.hypot(a - x, b - y) < 2.2 * JOINT,
			);
			expect(near.length).toBeLessThan(4);
		}
	}
});

test("a path's stones look up, and lie in ground that is level with them and no higher", () => {
	const { road, spans, at } = sample;
	const span = of(spans, "gate")[0]!;
	const stones = paved(
		foundStones(20, PATH, 5),
		(l, w, h) => at(span.from + 12 + l, w, h),
		{ seed: 5, round: 0.014 },
	);
	expect(reversed(stones)).toEqual([]);
	stones.position.forEach((y, k) => {
		if (k % 3 !== 1) return;
		expect(y).toBeLessThanOrEqual(0);
		expect(y).toBeGreaterThan(-0.025);
	});
	const { moss, land } = atOnce(pathBanks(span, at));
	for (const { places, index } of [moss!, land, atOnce(corridorMoss(span, at))])
		for (let k = 0; k < index.length; k += 3) {
			const [a, b, c] = [0, 1, 2].map((i) => places[index[k + i]!]!) as [
				V,
				V,
				V,
			];
			expect(cross(sub(b, a), sub(c, a))[1]).toBeGreaterThan(0);
		}
	for (let s = span.from; s <= span.to; s += 0.5)
		for (const side of [-1, 1]) {
			expect(Math.abs(bankHigh(span, s, side * PATH))).toBeLessThan(0.02);
			// At its foot it is under the ground that the halls stand on, wherever it ends.
			expect(bankHigh(span, s, side * 16)).toBeLessThan(LAND);
		}
	// Along the wall and the fence that a gate stands in it is as good as level.
	for (const one of of(spans, "gate"))
		for (let u = -9.4; u <= 9.4; u += 0.4)
			expect(Math.abs(bankHigh(one, one.from + GATE, u))).toBeLessThan(0.08);
	expect(road.at(span.from).y).toBe(0);
});

test("the ground under a corridor and round the halls is never over its floor, nor does it show through a court", () => {
	const { spans, at } = sample;
	for (const span of of(spans, "corridor")) {
		const { places } = atOnce(corridorMoss(span, at));
		for (const [, y] of places) expect(y).toBeLessThan(-0.45);
	}
	expect(LAND).toBeLessThan(-veranda.up);
});

test("the wood leaves the way, the courts and the walls free, and its trees are the same from wherever one comes", () => {
	for (const seed of [1, 5]) {
		const road = roadOf(seed);
		const wide = woodsOf(road, 0, 700);
		const near = woodsOf(road, 60, 500);
		const at = besideOf(road)(280, 0, 0);
		const [ci, cj] = [at[0], at[2]].map((v) => Math.round(v / SPACING)) as [
			number,
			number,
		];
		const courts = of(spansOf(road, 0, 700), "court").map((span) =>
			courtOf(road, span),
		);
		let many = 0;
		for (let i = ci - 20; i <= ci + 20; i++)
			for (let j = cj - 20; j <= cj + 20; j++) {
				const tree = treeAt(seed, i, j, near);
				expect(tree).toEqual(treeAt(seed, i, j, wide));
				if (!tree) continue;
				many++;
				expect(road.near(tree.x, tree.z, 5)).toBe(Infinity);
				for (const place of courts) {
					const [ox, , oz] = place(0, 0, court.deep / 2 - 1.5);
					expect(Math.hypot(tree.x - ox, tree.z - oz)).toBeGreaterThan(
						court.deep / 2 + 4,
					);
				}
			}
		expect(many).toBeGreaterThan(600);
	}
});

test("a roof keeps the rain off as far as it goes: over the veranda and not over the court", () => {
	const { road, spans } = sample;
	const eye = 1.6;
	for (const span of spans) {
		if (isPath(span.district)) {
			// Out of a hall one is in the rain as soon as its roof ends.
			if (span.before === "court")
				expect(roofAt(road, span.from - 0.1, 0, eye)!.ahead).toBeCloseTo(
					0.1 + OUT,
					6,
				);
			if (span.district !== "gate")
				for (let s = span.from + 0.5; s < span.to; s += 2.5)
					expect(roofAt(road, s, 0.2, eye)).toBeUndefined();
			continue;
		}
		for (let s = span.from + 0.5; s < span.to; s += 2.5) {
			const roof = roofAt(road, s, 0.2, eye)!;
			expect(roof.up).toBeGreaterThan(0.8);
			const out = span.open > 0 ? roof.right + 0.2 : roof.left - 0.2;
			const other = span.open > 0 ? roof.left - 0.2 : roof.right + 0.2;
			if (span.district === "court") {
				expect(out).toBeCloseTo(veranda.wide / 2 + veranda.over, 6);
				expect(other).toBeGreaterThan(veranda.wide);
			} else expect([out, other]).toEqual([corridor.over, corridor.over]);
		}
	}
	for (const { from, set } of of(spans, "gate")) {
		expect(roofAt(road, from + 4, 0, eye)).toBeUndefined();
		// Either gate's as far as its roof goes, and no further.
		const works = (set ? bambooGate : tiledGate)(here, 9.4, 3).works;
		const roof = roofAt(road, from + GATE, 0, eye)!;
		const along = works.position.filter(
			(_, k) => k % 3 === 0 && works.position[k + 1]! > roof.up + eye + 0.05,
		);
		expect(Math.abs(Math.max(...along) - roof.ahead)).toBeLessThan(0.15);
		expect(Math.abs(Math.min(...along) + roof.behind)).toBeLessThan(0.15);
	}
});

test("along a veranda one keeps to its boards, and looks into the court until one comes to its end", () => {
	const { road, spans } = sample;
	const way = gardenWay(road);
	for (const span of spans.slice(0, 10)) {
		for (let s = span.from + 0.1; s < span.to; s += 1) {
			const keep = way.keepAt(s) * span.open;
			const sight = way.sightAt!(s);
			if (span.district !== "court") {
				expect(Math.abs(keep)).toBe(0);
				if (span.district === "gate" || span.district === "corridor")
					expect(sight).toBeUndefined();
				continue;
			}
			expect(keep).toBeGreaterThanOrEqual(0);
			// Half a metre at least to the posts, for one's shoulders.
			expect(keep).toBeLessThan(0.5);
			if (s < span.from + 1.5 || s > span.to - 7) {
				expect(sight).toBeUndefined();
				continue;
			}
			const { x, z, heading } = road.at(s);
			const [dx, dz] = [sight![0] - x, sight![2] - z];
			const ahead = dx * Math.cos(heading) + dz * Math.sin(heading);
			const aside = dz * Math.cos(heading) - dx * Math.sin(heading);
			expect(ahead).toBeGreaterThan(1);
			expect(aside * span.open).toBeGreaterThan(4);
			expect(way.opennessAt(s, [0, 0, 0], heading + 1.05 * span.open)).toBe(
				0.9,
			);
		}
	}
	for (let s = 1; s < 400; s += 7)
		expect(Math.abs(way.keepAt(s + 0.1) - way.keepAt(s))).toBeLessThan(0.02);
});
