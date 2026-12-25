/** What goes along both sides of a bridge, for nobody to fall off it. */
import type { Built, Of } from "../house/pieces";
import { turned } from "../house/pieces";
import { band, cap, own, places, post, rod } from "./pieces";
import {
	type BridgeStyle,
	type Paint,
	paints,
	type Rail,
	type Stuff,
} from "./styles";

/** How high each is: over what is solid one still sees whoever is on the bridge. */
export const RAIL: Record<Rail, number> = {
	none: 0,
	kerb: 0.2,
	"iron-bars": 0.96,
	lattice: 0.96,
	rails: 0.92,
	balusters: 0.8,
	"stone-panels": 0.8,
	wall: 0.56,
};
const [STONE, IRON, WOOD]: readonly Stuff[] = [
	{ stuff: "plaster", tint: [0.6, 0.58, 0.53] },
	{ stuff: "iron", tint: [0.33, 0.34, 0.35] },
	{ stuff: "timber", tint: [0.44, 0.37, 0.29] },
];
/** What a rail of a kind is of, on a bridge of a style: as all of that is, if such a rail can be. */
function stuffOf(kind: Rail, { hold }: BridgeStyle): Stuff {
	const metal = kind === "iron-bars" || kind === "lattice";
	const [mine, other] = metal
		? [["iron"], IRON!]
		: kind === "rails"
			? [["timber", "iron"], WOOD!]
			: [["plaster", "brick", "ashlar", "concrete"], STONE!];
	return mine.includes(hold.stuff) ? hold : other;
}
/** The same painted, if it is of what one paints. */
export function painted({ stuff, tint }: Stuff, paint: Paint): Stuff {
	const colour = paints[paint];
	return colour && ["timber", "iron", "planks", "paint"].includes(stuff)
		? { stuff: "paint", tint: colour }
		: { stuff, tint };
}

/**
 * Along one side, from one place on the bridge to another. `on`: how high it stands at each; `z`: the middle line of it;
 * `ends`: whether it ends there with a post larger than the others.
 */
export function railed(
	out: Built,
	kind: Rail,
	style: BridgeStyle,
	paint: Paint,
	[from, to]: readonly [number, number],
	on: (x: number) => number,
	z: number,
	ends: readonly [boolean, boolean],
	seed: number,
) {
	if (kind === "none") return;
	const it = painted(stuffOf(kind, style), paint);
	const of = (k: number): Of => ({ ...it, seed: (seed * 7 + k * 13) % 256 });
	const high = RAIL[kind];
	const xs = places(from, to);
	const over = (by: number) => (x: number) => on(x) + by;
	const wide = (thick: number) => [z - thick / 2, z + thick / 2] as const;
	/** Posts evenly along it, about so far apart. */
	const evenly = (apart: number) => {
		const many = Math.max(1, Math.round((to - from) / apart));
		return Array.from(
			{ length: many + 1 },
			(_, k) => from + ((to - from) * k) / many,
		);
	};
	const isEnd = (k: number, many: number) =>
		(k === 0 && ends[0]) || (k === many - 1 && ends[1]);
	/** Straight pieces from post to post, so high over the deck. */
	const between = (
		at: readonly number[],
		by: number,
		thick: readonly [number, number],
		k: number,
	) => {
		for (let i = 1; i < at.length; i++) {
			const [a, b] = [at[i - 1]!, at[i]!];
			rod(
				out,
				[a, on(a) + by, z],
				[b, on(b) + by, z],
				thick[0],
				thick[1],
				of(k + i),
			);
		}
	};
	switch (kind) {
		case "kerb":
			return band(out, xs, over(-0.05), over(high), wide(0.24), of(1));
		case "wall": {
			band(out, xs, over(-0.05), over(high - 0.09), wide(0.27), of(1), "td");
			const coping: Of = { ...STONE!, seed: 11 };
			band(out, xs, over(high - 0.09), over(high), wide(0.36), coping);
			for (const [k, x] of [from, to].entries())
				if (ends[k])
					post(out, [x, z], on(x) - 0.3, on(x) + high + 0.2, 0.46, of(20 + k));
			return;
		}
		case "iron-bars": {
			const at = evenly(1.5);
			for (const [k, x] of at.entries())
				post(out, [x, z], on(x) - 0.04, on(x) + high, 0.055, of(k));
			between(at, high, [0.075, 0.045], 30);
			between(at, 0.1, [0.035, 0.035], 60);
			for (const x of evenly(0.125))
				post(out, [x, z], on(x) + 0.1, on(x) + high, 0.017, of(3), "td");
			return;
		}
		case "lattice": {
			const at = evenly(1.15);
			for (const [k, x] of at.entries()) {
				post(out, [x, z], on(x) - 0.04, on(x) + high + 0.03, 0.08, of(k));
				if (isEnd(k, at.length))
					cap(out, [x, z], on(x) + high + 0.03, 0.12, "ball", of(k));
			}
			between(at, high - 0.03, [0.07, 0.06], 30);
			between(at, 0.1, [0.05, 0.05], 60);
			for (let i = 1; i < at.length; i++)
				for (let k = 0; k < 3; k++) {
					const [a, b] = [k, k + 1].map(
						(n) => at[i - 1]! + ((at[i]! - at[i - 1]!) * n) / 3,
					) as [number, number];
					for (const up of [0, 1]) {
						const [low, top] = [0.12, high - 0.06];
						rod(
							out,
							[a, on(a) + (up ? low : top), z],
							[b, on(b) + (up ? top : low), z],
							0.016,
							0.03,
							of(4),
						);
					}
				}
			return;
		}
		case "rails": {
			const at = evenly(1.4);
			const every = style.cap ? 2 : 0;
			for (const [k, x] of at.entries()) {
				const main =
					isEnd(k, at.length) || (every > 0 && k % every === 0 && k > 0);
				const top = on(x) + high + (main ? 0.16 : -0.02);
				post(out, [x, z], on(x) - 0.12, top, main ? 0.15 : 0.1, of(k));
				if (main && style.cap)
					// (The caps are of bronze, gone dark.)
					cap(out, [x, z], top, 0.14, style.cap, {
						stuff: "iron",
						tint: [0.3, 0.32, 0.27],
						seed: k,
					});
			}
			between(at, high - 0.05, [0.1, 0.085], 30);
			between(at, 0.48, [0.05, 0.075], 60);
			between(at, 0.12, [0.06, 0.08], 90);
			return;
		}
		case "balusters": {
			const at = evenly(2.2);
			for (const [k, x] of at.entries())
				post(out, [x, z], on(x) - 0.1, on(x) + high + 0.08, 0.32, of(k));
			band(out, xs, over(-0.05), over(0.13), wide(0.24), of(40), "de");
			band(out, xs, over(high - 0.13), over(high), wide(0.28), of(41), "e");
			const long = high - 0.26;
			for (const x of evenly(0.27)) {
				if (at.some((it) => Math.abs(it - x) < 0.2)) continue;
				turned(
					out,
					own,
					[x, on(x) + 0.12, z],
					[
						[0.07, 0],
						[0.05, 0.08 * long],
						[0.085, 0.32 * long],
						[0.045, 0.66 * long],
						[0.05, 0.86 * long],
						[0.07, long + 0.03],
					],
					of(5),
					6,
				);
			}
			return;
		}
		case "stone-panels": {
			const at = evenly(1.1);
			for (const [k, x] of at.entries()) {
				post(out, [x, z], on(x) - 0.12, on(x) + high + 0.1, 0.18, of(k));
				cap(
					out,
					[x, z],
					on(x) + high + 0.1,
					0.2,
					style.cap === "onion" ? "onion" : "lotus",
					of(k + 9),
				);
			}
			band(out, xs, over(-0.1), over(0.1), wide(0.26), of(40), "de");
			band(out, xs, over(0.1), over(0.46), wide(0.09), of(41), "de");
			band(
				out,
				xs,
				over(high - 0.16),
				over(high - 0.04),
				wide(0.13),
				of(42),
				"e",
			);
			for (let i = 1; i < at.length; i++)
				for (const t of [0.3, 0.7]) {
					const x = at[i - 1]! + (at[i]! - at[i - 1]!) * t;
					// (Small vases carry what one holds on to.)
					turned(
						out,
						own,
						[x, on(x) + 0.45, z],
						[
							[0.045, 0],
							[0.07, 0.07],
							[0.035, 0.15],
							[0.06, high - 0.6],
						],
						of(6),
						6,
					);
				}
			// Two fields let into each panel, on either face.
			for (let i = 1; i < at.length; i++) {
				const [a, b] = [at[i - 1]! + 0.17, at[i]! - 0.17];
				if (b - a < 0.2) continue;
				for (const side of [-1, 1])
					for (const [low, top] of [
						[0.15, 0.17],
						[0.39, 0.41],
					] as const)
						band(
							out,
							[a, b],
							over(low),
							over(top),
							[z + side * 0.045 - 0.012, z + side * 0.045 + 0.012],
							of(43),
						);
			}
		}
	}
}
