/** What lies beside a computer (src/things/keyboard.ts, src/things/mouse.ts): it lies as it would, and nothing stands out of what holds it. */
import { expect, test } from "bun:test";
import {
	cross,
	dot,
	length,
	sub,
	unit,
	type V,
} from "../src/algorithms/vector";
import { keyboard } from "../src/things/keyboard";
import { mouse } from "../src/things/mouse";

type Flat = readonly [number, number];
type Shape = ReturnType<typeof mouse>["parts"][number]["shape"];
const mm = 1e-3;

const placesOf = ({ position }: Shape): V[] =>
	Array.from(
		{ length: position.length / 3 },
		(_, i) => position.slice(i * 3, i * 3 + 3) as unknown as V,
	);
/** What a string would go round. */
function around(places: readonly Flat[]): Flat[] {
	const sorted = [...places].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	const half = (all: readonly Flat[]) => {
		const out: Flat[] = [];
		for (const at of all) {
			while (out.length > 1) {
				const [a, b] = [out.at(-2)!, out.at(-1)!];
				const turn =
					(b[0] - a[0]) * (at[1] - a[1]) - (b[1] - a[1]) * (at[0] - a[0]);
				if (turn > 1e-14) break;
				out.pop();
			}
			out.push(at);
		}
		return out.slice(0, -1);
	};
	return [...half(sorted), ...half(sorted.toReversed())];
}
/** How far inside of that a place is: less than 0, if it is outside. */
const insideBy = (round: readonly Flat[], [x, y]: Flat) =>
	Math.min(
		...round.map((a, i) => {
			const b = round[(i + 1) % round.length]!;
			const [p, q] = [b[0] - a[0], b[1] - a[1]];
			return (p * (y - a[1]) - q * (x - a[0])) / Math.hypot(p, q);
		}),
	);

const kinds = [
	"block",
	"ball",
	"round",
	"wheel",
	"slim",
	"gaming",
	"upright",
	"trackball",
] as const;

test.each(kinds)(
	"a mouse (%s) that is turned over lies on the floor with its middle over what holds it up",
	(kind) => {
		for (const hand of ["right", "left"] as const)
			for (const size of [0.75, 1, 1.3]) {
				const { parts } = mouse({
					kind,
					hand,
					size,
					lies: "back",
					cord: "none",
				});
				let whole = 0;
				const middle = [0, 0];
				for (const { shape } of parts) {
					const places = placesOf(shape);
					for (let i = 0; i < shape.index.length; i += 3) {
						const [a, b, c] = [0, 1, 2].map(
							(k) => places[shape.index[i + k]!]!,
						) as unknown as readonly [V, V, V];
						const skin = length(cross(sub(b, a), sub(c, a)));
						whole += skin;
						middle[0]! += (skin * (a[0] + b[0] + c[0])) / 3;
						middle[1]! += (skin * (a[2] + b[2] + c[2])) / 3;
					}
				}
				const held = parts
					.flatMap(({ shape }) => placesOf(shape))
					.filter(([, y]) => y < 0.02 * mm)
					.map(([x, , z]): Flat => [x, z]);
				const round = around(held);
				expect(round.length).toBeGreaterThan(2);
				expect(
					insideBy(round, [middle[0]! / whole, middle[1]! / whole]),
				).toBeGreaterThan(0);
			}
	},
);

test.each(kinds)(
	"what is under a mouse (%s) lies within its flat underside",
	(kind) => {
		const { parts } = mouse({ kind, lies: "back", cord: "none" });
		const all = parts.flatMap(({ shape }) =>
			placesOf(shape).map((at, i) => ({
				at,
				way: shape.normal.slice(i * 3, i * 3 + 3) as unknown as V,
			})),
		);
		// (Its underside is the largest that is flat: it looks up, or to a side if it has fallen over.)
		const skins = new Map<string, { way: V; high: number; skin: number }>();
		for (const { shape } of parts) {
			const places = placesOf(shape);
			for (let i = 0; i < shape.index.length; i += 3) {
				const [a, b, c] = [0, 1, 2].map(
					(k) => places[shape.index[i + k]!]!,
				) as unknown as readonly [V, V, V];
				const over = cross(sub(b, a), sub(c, a));
				if (length(over) < 1e-12) continue;
				const way = unit(over);
				const high = dot(a, way);
				const name = [...way, high * 100].map((v) => v.toFixed(3)).join();
				const found = skins.get(name) ?? { way, high, skin: 0 };
				found.skin += length(over);
				skins.set(name, found);
			}
		}
		const { way, high } = [...skins.values()].reduce((a, b) =>
			b.skin > a.skin ? b : a,
		);
		const side = unit(
			cross(way, Math.abs(way[0]) < 0.5 ? [1, 0, 0] : [0, 0, 1]),
		);
		const over = cross(way, side);
		const flat = all.filter((it) => dot(it.way, way) > 0.9999);
		const heights = flat.map(({ at }) => dot(at, way));
		const seen = ({ at }: { at: V }): Flat => [dot(at, side), dot(at, over)];
		const isBase = (i: number) => Math.abs(heights[i]! - high) < 0.02 * mm;
		const round = around(flat.filter((_, i) => isBase(i)).map(seen));
		const laid = flat.filter((_, i) => heights[i]! > high + 0.02 * mm);
		expect(laid.length).toBeGreaterThan(0);
		for (const it of laid)
			expect(insideBy(round, seen(it))).toBeGreaterThan(-0.01 * mm);
	},
);

test.each(["classic", "office", "slim", "gaming"] as const)(
	"the light under the keys of a keyboard (%s) lies within its case",
	(kind) => {
		for (const keys of ["full", "no-numbers", "short", "compact"] as const) {
			const { parts } = keyboard({ kind, keys, lights: "white", cord: "none" });
			// (If they stood out of it, they would be on this line themselves.)
			const round = around(
				parts.flatMap(({ shape }) =>
					placesOf(shape).map(([x, , z]): Flat => [x, z]),
				),
			);
			const well = parts.find(({ name }) => name === "well");
			expect(well).toBeDefined();
			for (const [x, , z] of placesOf(well!.shape))
				expect(insideBy(round, [x, z])).toBeGreaterThan(1 * mm);
		}
	},
);
