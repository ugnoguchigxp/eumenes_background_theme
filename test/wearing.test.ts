/** What somebody gets on or has off, by themselves or by another: as it is played, by many who are built otherwise. */
import { describe, expect, test } from "bun:test";
import { Mesh, Vector3 } from "three";
import { extremes, pairs, PICTURE } from "./acting-two.fixture";
import {
	above,
	dressedUp,
	middle,
	palm,
	sides,
	type Worn,
	wornBy,
} from "./wearing.fixture";

const near = <T>(
	from: number,
	to: number,
	many: number,
	of: (t: number) => T,
) =>
	Array.from({ length: many }, (_, i) =>
		of(from + ((i + 0.5) / many) * (to - from)),
	);

const putOn = (what: Worn) => [
	{ do: "pickUp", who: "two", what },
	{ do: "use", who: "two", what, how: "put-on", on: "one" },
];

describe("by another", () => {
	test("what is put on comes out of hands right where it is worn", () => {
		const off: [string, number][] = [];
		const heads: [string, number][] = [];
		for (const [i, pair] of pairs.entries())
			for (const what of ["necklace", "veil", "comb"] as const) {
				const it = dressedUp(pair, putOn(what), { [what]: "beside" });
				const { has } = it.span(1) as unknown as { has: number };
				const { one, two } = it.cast;
				it.set(has - 1e-4);
				expect(wornBy(it, "one")).toEqual([]);
				const goal = one.drawn.fitted!(it.things.get(what)!).at;
				const far = middle(two.acted().holds!).distanceTo(middle(goal));
				off.push([`${what} ${i}`, far]);
				const [a, b] = [one, two].map(({ acted }) =>
					acted().bones.at("head").applyMatrix4(acted().root),
				) as [Vector3, Vector3];
				heads.push([`${what} ${i}`, 0.13 - a.distanceTo(b)]);
				it.set(has + 1e-4);
				expect(two.acted().holds).toBeUndefined();
				expect(wornBy(it, "one").length).toBeGreaterThan(0);
			}
		expect(above(0.015, off)).toEqual([]);
		// (Nor does anybody have their head in that of the other.)
		expect(above(0, heads)).toEqual([]);
	}, 60_000);

	test("a comb is the same comb in their hair: its flower stays on its back", () => {
		const middleOf = ({ at }: { at: Float32Array }) => {
			const sum = new Vector3();
			for (let v = 0; v < at.length; v += 3)
				sum.add(new Vector3().fromArray(at, v));
			return sum.divideScalar(at.length / 3);
		};
		const apart = (parts: { at: Float32Array }[]) => {
			const all = parts.map(middleOf);
			return all.map((it) => it.distanceTo(all[0]!));
		};
		const off: [string, number][] = [];
		for (const [i, pair] of pairs.entries()) {
			const it = dressedUp(pair, [{ do: "wait", long: "long" }], {
				comb: "one",
			});
			const held: { at: Float32Array }[] = [];
			it.things.get("comb")!.object.traverse((one) => {
				if (one instanceof Mesh)
					held.push({ at: one.geometry.getAttribute("position").array });
			});
			it.set(1);
			const [was, is] = [apart(held), apart(wornBy(it, "one"))];
			expect(is.length).toBe(was.length);
			// (It is smaller there than in a hand, and bent round a head.)
			for (const [k, far] of was.entries())
				off.push([`${i} ${k}`, Math.abs(is[k]! - 0.72 * far)]);
		}
		expect(above(0.003, off)).toEqual([]);
	});

	test("the hem of a veil goes up and down in the hands that lift and lower it", () => {
		const off: [string, number][] = [];
		for (const [i, pair] of pairs.entries()) {
			const it = dressedUp(
				pair,
				[
					{ do: "use", who: "two", what: "veil", how: "lift" },
					{ do: "use", who: "two", what: "veil", how: "lower" },
				],
				{ veil: "one" },
			);
			const veil = it.things.get("veil")!;
			for (const [k, from, to] of [
				[0, 0.32, 0.48],
				[1, 0.62, 0.71],
			] as const) {
				const span = it.span(k);
				const long = span.to - span.from;
				near(from, to, 3, (part) => {
					const now = it.set(span.from + part * long);
					const much = now.things.get("veil")!.much ?? 0;
					const { hem } = it.cast.one.drawn.fitted!(veil);
					for (const side of sides) {
						const aside = (side === "left" ? -1 : 1) * 0.115;
						const { at } = hem!(Math.min(0.4, much), aside);
						off.push([
							`${i} ${k} ${part.toFixed(2)}`,
							at.distanceTo(palm(it, "two", side)),
						]);
					}
				});
			}
		}
		expect(above(0.05, off)).toEqual([]);
		// (Hardly anybody is as far off it as that.)
		expect(above(0.02, off).length / off.length).toBeLessThan(0.05);
	}, 60_000);
});

test("nothing jumps from one picture to the next, whoever does it", () => {
	const jumps: [string, number][] = [];
	for (const [name, pair] of [
		["tall", [extremes.tall, extremes.short]],
		["short", [extremes.short, extremes.tall]],
	] as const) {
		const it = dressedUp(
			[...pair],
			[
				...putOn("veil"),
				{ do: "use", who: "one", what: "veil", how: "lift" },
				{ do: "use", who: "one", what: "veil", how: "take-off" },
			],
			{ veil: "beside" },
		);
		const veil = it.things.get("veil")!;
		let before: Vector3[] | undefined;
		for (let t = it.span(1).from; t < it.table.to; t += PICTURE) {
			it.set(t);
			const worn = wornBy(it, "one")[0];
			const { one, two } = it.cast;
			const holder = [one, two].find(({ acted }) => acted().holds);
			const now = [
				...(["one", "two"] as const).flatMap((who) =>
					sides.map((side) => palm(it, who, side)),
				),
				// (The middle of the thing, whoever has it.)
				holder
					? middle(holder.acted().holds!)
					: worn
						? middle(one.drawn.fitted!(veil).at)
						: new Vector3(),
			];
			if (before)
				now.forEach((place, k) => {
					jumps.push([
						`${name} ${t.toFixed(2)} ${k}`,
						place.distanceTo(before![k]!),
					]);
				});
			before = now;
		}
	}
	expect(above(0.14, jumps)).toEqual([]);
});

test("one second is one picture, whatever was seen before it", () => {
	const it = dressedUp(
		[extremes.tall, extremes.short],
		[
			...putOn("veil"),
			{ do: "use", who: "two", what: "veil", how: "lift" },
			{ do: "startle", who: "one", how: "flat" },
		],
		{ veil: "beside" },
	);
	const seconds = [1, 2, 3].flatMap((k) => {
		const { from, to } = it.span(k);
		return [0.3, 0.55, 0.9].map((part) => from + part * (to - from));
	});
	const seen = (second: number) => {
		it.set(second);
		return [
			...wornBy(it, "one").map(({ at }) => at.slice()),
			...(["one", "two"] as const).flatMap((who) => {
				const { root, holds } = it.cast[who].acted();
				return [root.toArray(), holds?.toArray()];
			}),
		];
	};
	const first = seconds.map(seen);
	const back = [...seconds].reverse().map(seen).reverse();
	expect(back).toEqual(first);
});
