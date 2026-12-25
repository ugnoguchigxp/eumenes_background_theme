import {
	bent,
	curve,
	line,
	meshOf,
	solid,
	spun,
	swept,
	type Flat,
	type V,
} from "../algorithms/solid";
import { gently, mix } from "../algorithms/vector";
import { alike, thing, type Grip, type Part } from "./kit/thing";

/** How thick its wall is, and how far its ear stands out from it. */
const WALL = 0.0038;
const EAR = 0.036;

export const mug = thing({
	means: "A mug to drink from, for one hand; without its ear, a tea cup",
	values: {
		high: { means: "how high", usual: 0.095, least: 0.06, most: 0.14 },
		wide: {
			means: "how wide at its brim, without the ear",
			usual: 0.08,
			least: 0.06,
			most: 0.11,
		},
		belly: {
			means:
				"how far its side swells, as a share of its width: less than 0 is drawn in, 0 is straight",
			usual: 0,
			least: -0.15,
			most: 0.25,
		},
		ear: {
			means: "whether it has an ear",
			usual: "round",
			of: ["round", "none"],
		},
		drink: {
			means: "what is in it once something has been poured into it",
			usual: "tea",
			of: ["tea", "green-tea", "coffee", "milk", "water"],
		},
		stuff: {
			means: "what it is made of",
			usual: "glaze",
			of: ["glaze", "stoneware", "porcelain", "enamel"],
		},
	},
	make({ high, wide, belly, ear, drink: of, stuff }) {
		const r = wide / 2;
		const swell = (up: number) => 1 + belly * Math.sin((Math.PI * up) / high);
		/** The wall outside, at a height and at a share of its width there. */
		const out = (up: number, share = 1): Flat => [r * share * swell(up), up];
		const walls = [0.4, 0.57, 0.74].map((share) => share * high);
		/** So far in from the wall outside, and so far under the top. */
		const brim = (inward: number, under: number): Flat => {
			const [far, up] = out(high - under);
			return [far - inward, up];
		};
		const cup = solid();
		spun(
			cup,
			curve(
				[
					[0, 0.0026],
					// The ring that it stands on is left bare, and the side comes up round.
					out(0.0026, 0.6125),
					out(0.0005, 0.655),
					out(0, 0.685),
					out(0.0005, 0.725),
					out(0.0028, 0.765),
					out(0.0064, 0.8875),
					out(0.0125, 0.975),
					...[0.02, ...walls, high - 0.0044].map((up) => out(up)),
					brim(0.0004, 0.0014),
					brim(0.0018, 0),
					brim(0.0033, 0.0016),
					brim(WALL - 0.0001, 0.005),
					...[...walls.toReversed(), 0.022].map((up): Flat => {
						const [far] = out(up);
						return [far - WALL, up];
					}),
					out(0.0135, 0.85),
					out(0.0088, 0.7125),
					[r * 0.5, 0.0076],
					[0, 0.0074],
				],
				22 + Math.round(40 * Math.abs(belly)),
				0.03 + Math.min(0.35, 4 * Math.abs(belly)),
			),
		);
		const parts: Part[] = [{ name: "cup", stuff, shape: meshOf(cup) }];
		const floor = {
			at: [0, 0.0074, 0],
			wide: r,
			deep: r,
			high: high - 0.0074,
		} as const;
		const full = high * 0.86;
		const inside = [
			[r * 0.5, 0.0077],
			out(0.0095, 0.7125),
			out(0.0142, 0.85),
			...[0.022, ...walls, full]
				.filter((up) => up <= full)
				.map((up): Flat => [out(up)[0] - WALL, up]),
		] as const;
		const fills = { inside, stuff: of } as const;
		/** Any place of its brim may come to the lips. */
		const drink = { at: [0, high, 0], round: out(high)[0] } as const;
		if (ear === "none") {
			const [side] = out(high / 2);
			const palm: V = [side, high / 2, 0];
			return {
				parts,
				grips: {
					one: { palm, into: [-1, 0, 0], about: 2 * palm[0] },
					both: alike({ palm, into: [-1, 0, 0] }),
				},
				spots: { inside: floor },
				uses: { drink },
				fills,
			};
		}
		// It is drawn by how far out of the wall it is, and then laid along that: so its ends go into the wall whatever that is like.
		// A low mug has less room between where its side comes up round and its brim.
		const [low, top] = [
			Math.max(0.2421 * high, 0.0215),
			Math.min(0.8526 * high, high - 0.0105),
		];
		const at = (off: number, share: number, less = 0): V => [
			off,
			mix(low, top, share) - less,
			0,
		];
		const own = solid();
		// Its ends widen into the wall.
		const wider = (t: number) =>
			1 + 0.6 * (1 - gently(Math.min(t, 1 - t) / 0.12));
		swept(
			own,
			line([
				at(-0.0015, 1, 0.0013),
				at(0.006, 1),
				at(0.017, 0.99),
				at(0.029, 0.854),
				at(EAR, 0.586),
				at(0.035, 0.319),
				at(0.026, 0.086),
				at(0.015, 0),
				at(0.006, 0),
				at(-0.0015, 0, -0.001),
			]),
			[(t) => 0.0124 * wider(t), (t) => 0.0094 * wider(t)],
			{ up: [0, 0, 1], rows: 14 },
		);
		bent(own, ([off, up, z]) => {
			const [far] = out(up);
			return [Math.sqrt(far * far - z * z) + off, up, z];
		});
		parts.push({ name: "ear", stuff, shape: meshOf(own) });
		const [, up] = at(0, 0.586);
		const far = out(up)[0] + EAR + 0.0047;
		const one: Grip = { palm: [far, up, 0], into: [-1, 0, 0] };
		return {
			parts,
			// (Of both hands the right one lies against its side.)
			grips: {
				one: { ...one, about: 0.02 },
				both: {
					left: one,
					right: { palm: [-out(up)[0], up, 0], into: [1, 0, 0] },
				},
			},
			spots: { inside: floor },
			uses: { drink },
			fills,
		};
	},
});
