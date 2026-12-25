import {
	block,
	boxed,
	type Flat,
	post,
	rounds,
	sided,
	type Solid,
	solid,
	spun,
	type V,
} from "../algorithms/solid";
import { clamp, mix } from "../algorithms/vector";
import type { StuffName } from "../parts/household/kinds";
import { moved, partsOf, put } from "./kit/soft";
import {
	band,
	board,
	boards,
	cloth as spread,
	runner,
	topOf,
	tops,
	trims,
} from "./kit/tabletop";
import { alike, thing } from "./kit/thing";
import { finishes, grains } from "./kit/woods";

/** What its top may be of besides wood. */
const plates = [
	"marble",
	"black-marble",
	"granite",
	"concrete",
	"glass",
	"lacquer",
	"lacquer-red",
	"white-paint",
	"paint-green",
	"paint-blue",
	"steel",
	"brass",
] as const satisfies readonly StuffName[];
/** The same of what it stands on. */
const bases = ["white-paint", "black-steel", "steel", "brass"] as const;

export const table = thing({
	means:
		"A table of any size: a dining table, a desk, a low one for the floor, a round one of a café, a counter, a stand for a vase or a console at a wall",
	values: {
		wide: {
			means: "how long it is from side to side",
			usual: 1.4,
			least: 0.3,
			most: 3,
		},
		deep: {
			means: "how long it is from front to back",
			usual: 0.8,
			least: 0.3,
			most: 1.4,
		},
		high: {
			means:
				"how high: 0.72 for chairs, 0.33 for the floor, 0.4 before a sofa, 0.95 to stand at",
			usual: 0.72,
			least: 0.2,
			most: 1.15,
		},
		top: {
			means:
				"what its top is like from above: square corners, rounded ones, round (or longer one way), its short ends half round, eight corners, half a circle for a wall, or a slab with the edge that the tree had",
			usual: "square",
			of: tops,
		},
		thickness: {
			means:
				"how thick its top is, 1 being usual for one so wide: not in metres",
			usual: 1,
			least: 0.5,
			most: 3,
		},
		trim: {
			means:
				"how the edge of its top is cut: eased, cut away below so that it looks thin, half round, moulded, or with a band of metal round it",
			usual: "eased",
			of: trims,
		},
		stuff: {
			means:
				"what its top is of: the same wood as below, planks of that with grooves between them, or something else",
			usual: "wood",
			of: ["wood", "planks", ...plates],
		},
		stands: {
			means:
				"what it stands on: turned legs, square ones, legs that stand out, one column (two if it is long), crossed legs or a board or a frame at each end, or a box",
			usual: "turned",
			of: [
				"turned",
				"posts",
				"splayed",
				"pedestal",
				"crossed",
				"panels",
				"runners",
				"box",
			],
		},
		base: {
			means:
				"what that is of: the wood that is asked for, the same as its top, or something else",
			usual: "wood",
			of: ["wood", "same", ...bases],
		},
		leg: {
			means: "how thick its legs are at the top",
			usual: 0.062,
			least: 0.03,
			most: 0.1,
		},
		below: {
			means:
				"what there is under its top, if it does not stand on a column: nothing, a shelf or drawers",
			usual: "none",
			of: ["none", "shelf", "drawers"],
		},
		cloth: {
			means:
				"what cloth lies on it: none, a runner along its middle, one that hangs down a little, or one down to the floor",
			usual: "none",
			of: ["none", "runner", "short", "full"],
		},
		wood: {
			means: "what wood it is of, or what that is painted with",
			usual: "oak",
			of: finishes,
		},
		fabric: {
			means: "what its cloth is of, if there is any",
			usual: "cotton",
			of: ["cotton", "linen", "cotton-blue", "cushion-red"],
		},
	},
	make(asked, chance) {
		const { wide, deep, high, top, thickness, trim, stuff, stands } = asked;
		const { base, leg, below, cloth, wood, fabric } = asked;
		const least = Math.min(wide, deep);
		const own = topOf(top, wide, deep, chance);
		const upper =
			high - { none: 0, runner: 0.0018, short: 0.0025, full: 0.0025 }[cloth];
		const heavy =
			stuff === "glass"
				? clamp(0.006 + 0.004 * wide, 0.008, 0.016)
				: (0.016 + 0.01 * wide) * (top === "slab" ? 1.5 : 1);
		const thick = Math.min(heavy * thickness, 0.3 * high);
		const under = upper - thick;
		const l = Math.min(leg, 0.2 * least);

		/** Nobody sees what touches the underside of its top, if that is not of glass. */
		const hidden = stuff === "glass" ? [] : (["+y"] as const);
		const planks = stuff === "planks" && !own.bays;
		/** How far in it is cut away below: what bears it stands so much farther in. */
		const cut = trim === "thin" && !planks ? Math.min(0.045, 0.1 * least) : 0;

		// Its top, and what lies on that.
		const [plane, across, ring, hung] = [solid(), solid(), solid(), solid()];
		if (planks) boards(plane, across, own, deep, [under, upper]);
		else board(plane, own, [under, upper], trim, cut);
		if (trim === "banded") band(ring, own, [under, upper]);
		const over =
			cloth === "runner" &&
			runner(hung, own, 0.36 * deep, high, Math.min(0.2, 0.4 * high));
		if (cloth === "short" || cloth === "full")
			spread(
				hung,
				own,
				[wide, deep],
				high,
				cloth === "full" ? high - 0.012 : Math.min(0.22, 0.45 * high),
				chance() * 6,
			);

		// What it stands on.
		const [frame, crossing, legs] = [solid(), solid(), solid()];
		const [shelf, fronts, knobs] = [solid(), solid(), solid()];
		const drawers = below === "drawers";
		const tall = drawers
			? Math.min(0.13, 0.3 * under)
			: Math.min(0.08, high * 0.17);
		const low = under - tall;
		/** How high a shelf is, and how thick. */
		const lies = Math.min(0.2, 0.3 * under);
		const flat = stuff === "glass" ? 0.008 : 0.018;
		/** Its edge, so far within it. */
		const within = (less: number) => own.outline(less).map(({ at }) => at);
		/** Where a line along z is within it: from where to where. */
		const span = (x: number, less: number): Flat => {
			const all = within(less);
			const ends = all.flatMap(([a, b], i) => {
				const [c, d] = all[(i + 1) % all.length]!;
				return (a - x) * (c - x) <= 0 && a !== c
					? [mix(b, d, (x - a) / (c - a))]
					: [];
			});
			return [Math.min(0, ...ends), Math.max(0, ...ends)];
		};
		/** The farthest from its middle towards a corner that is so far within it. */
		const corner = (to: Flat, less: number): Flat => {
			const inside = (share: number) => {
				const [near, far] = span(to[0] * share, less);
				const [x, z] = [Math.abs(to[0]) * share, to[1] * share];
				const most = Math.max(...within(less).map(([a]) => a));
				return x <= most && z >= near && z <= far;
			};
			if (inside(1)) return to;
			let [from, until] = [0, 1];
			for (let i = 0; i < 16; i++) {
				const half = (from + until) / 2;
				if (inside(half)) from = half;
				else until = half;
			}
			return [to[0] * from, to[1] * from];
		};
		/** Where four legs stand, in a rectangle even if its edge goes in and out. */
		const stood = (x: number, z: number, less: number) => {
			const all = (
				[
					[-x, -z],
					[x, -z],
					[x, z],
					[-x, z],
				] as const
			).map((to) => corner(to, less));
			const [a, b] = [0, 1].map((k) =>
				Math.min(...all.map((at) => Math.abs(at[k]!))),
			) as [number, number];
			return (
				own.bays
					? all.map(([p, q]) => [Math.sign(p) * a, Math.sign(q) * b])
					: all
			) as [Flat, Flat, Flat, Flat];
		};
		/** A bar from one place to another, upright on its edge. */
		const bar = (
			out: Solid,
			a: Flat,
			b: Flat,
			[from, to]: Flat,
			wide: number,
		) => {
			const [x, z] = [b[0] - a[0], b[1] - a[1]];
			const long = Math.hypot(x, z);
			const [c, s] = [x / long, z / long];
			put(
				out,
				() =>
					block(out, [0, from, -wide / 2], [long, to, wide / 2], 0.0015, [
						"-x",
						"+x",
						...(to === under ? hidden : []),
					]),
				([px, py, pz]) => [a[0] + c * px - s * pz, py, a[1] + s * px + c * pz],
			);
		};
		/** Drawers side by side before a face that looks ahead, in so many rows. */
		const drawn = ([a, b]: Flat, z: number, [from, to]: Flat, rows = 1) => {
			const many = Math.max(1, Math.round((b - a) / 0.5));
			const [w, h] = [(b - a) / many, (to - from) / rows];
			for (let i = 0; i < many; i++)
				for (let k = 0; k < rows; k++) {
					const [x, y] = [a + i * w, from + k * h];
					block(
						fronts,
						[x + 0.002, y + 0.002, z - 0.004],
						[x + w - 0.002, y + h - 0.002, z + 0.014],
						0.002,
					);
					const at = (far: number): V => [x + w / 2, y + h / 2, z + far];
					post(knobs, at(0.012), at(0.034), [0.014, 0.022], { sides: 10 });
				}
		};

		if (stands === "turned" || stands === "posts") {
			// (Under a round top they stand farther in, by how thick they are.)
			const inner = (long: number) =>
				Math.min(long * 0.31, (long / 2 - leg / 2 - 0.01) * 0.66);
			const square = stands === "posts";
			const [x, z] =
				top === "round"
					? [inner(wide), inner(deep)]
					: square
						? [wide / 2 - l * 0.85 - cut, deep / 2 - l * 0.85 - cut]
						: [wide / 2 - l * 1.29 - cut, deep / 2 - l * 1.13 - cut];
			const less = l * (square ? 0.8 : 0.6) + cut;
			const [a, b, c, d] = stood(x, z, less);
			bar(frame, a, b, [low, under], 0.024);
			bar(crossing, a, d, [low, under], 0.024);
			bar(frame, d, c, [low, under], 0.024);
			bar(crossing, b, c, [low, under], 0.024);
			for (const [px, pz] of [a, d, b, c])
				if (square) {
					const half = 0.5 * l;
					block(
						legs,
						[px - half, 0, pz - half],
						[px + half, under, pz + half],
						0.003,
						hidden,
					);
				} else
					post(legs, [px, 0, pz], [px, under, pz], [l * 0.61, l], {
						sides: 16,
					});
			if (drawers)
				drawn([d[0] + 0.55 * l, c[0] - 0.55 * l], c[1] + 0.012, [
					low + 0.004,
					under - 0.006,
				]);
			if (below === "shelf") shelfOn([a, b, c, d]);
		}
		/** A shelf whose corners are there. */
		function shelfOn(corners: readonly Flat[]) {
			boxed(
				shelf,
				sided(corners),
				rounds([
					[-0.002, lies],
					[0, lies + 0.002],
					[0, lies + flat - 0.002],
					[-0.002, lies + flat],
				]),
			);
		}
		if (stands === "splayed") {
			const foot = 0.3 * l + 0.012;
			const feet = stood(wide / 2 - foot, deep / 2 - foot, foot);
			const share = 0.76;
			for (const [x, z] of feet)
				put(
					legs,
					() => post(legs, [0, 0, 0], [0, under, 0], [0.5 * l, 0.92 * l]),
					// (Leant over without being tilted: so its foot lies flat on the floor.)
					([px, y, pz]) => {
						const out = mix(1, share, y / under);
						return [px + x * out, y, pz + z * out];
					},
				);
			const [a, b, c, d] = feet.map(([x, z]): Flat => [
				x * share,
				z * share,
			]) as [Flat, Flat, Flat, Flat];
			const from = drawers ? low : under - Math.min(0.045, 0.1 * high);
			bar(frame, a, b, [from, under], 0.02);
			bar(frame, d, c, [from, under], 0.02);
			bar(crossing, a, d, [from, under], 0.02);
			bar(crossing, b, c, [from, under], 0.02);
			if (drawers)
				drawn([d[0], c[0]], c[1] + 0.01, [low + 0.004, under - 0.004]);
			if (below === "shelf") {
				const out = mix(1, share, (lies + flat / 2) / under);
				shelfOn(feet.map(([x, z]): Flat => [x * out, z * out]));
			}
		}
		if (stands === "pedestal") {
			const [near, far] = span(0, 0);
			const middle = top === "half" ? near + 0.42 * deep : (near + far) / 2;
			const [long, along] = wide >= deep ? [wide, true] : [deep, false];
			const two = long > 1.65 * least;
			const r = clamp(0.33 * (two ? least : Math.min(least, long)), 0.09, 0.36);
			const thin = 0.62 * l + 0.004;
			const flange = Math.min(0.55 * r, 0.16);
			const plinth = Math.min(0.03, 0.1 * under);
			const low = plinth + 0.25 * r * Math.min(1, under);
			for (const g of two ? [-1, 1] : [0]) {
				const off = g * 0.24 * long;
				const to = along ? moved(off, 0, middle) : moved(0, 0, middle + off);
				const turned = (out: Solid, rows: Parameters<typeof rounds>[0]) =>
					put(out, () => spun(out, rounds(rows, 2), 24), to);
				turned(frame, [
					[0, 0],
					[r, 0],
					[r, 0.4 * plinth, 0.004],
					[mix(r, thin, 0.55), plinth, 0.05],
					[thin * 1.25, low, 0.05],
					[thin * 1.12, low + 0.02],
				]);
				turned(legs, [
					[thin * 1.25, low - 0.001],
					[thin, Math.min(0.45 * under, low + 0.3 * r), 0.2],
					[thin, under - 0.018 - 0.3 * flange, 0.02],
					[flange, under - 0.012],
					[flange, under + 0.0005],
					[0, under + 0.0005],
				]);
			}
		}
		if (stands === "crossed" || stands === "panels" || stands === "runners") {
			/** How far out its ends stand: as far as its top is nearly as deep there as in its middle. */
			let x = wide / 2 - clamp(0.1 * wide, 0.04, 0.24);
			const deepAt = (at: number) => {
				const [a, b] = span(at, 0.02 + cut);
				return b - a;
			};
			while (x > 0.2 * wide && Math.min(deepAt(x), deepAt(-x)) < 0.66 * deep)
				x -= 0.01 * wide;
			const [n1, f1] = span(x, 0.02 + cut);
			const [n2, f2] = span(-x, 0.02 + cut);
			const [near, far] = [Math.max(n1, n2), Math.min(f1, f2)];
			const middle = (near + far) / 2;
			const bars = clamp(0.5 * l, 0.014, 0.05);
			for (const g of [-x, x]) {
				if (stands === "panels")
					block(
						legs,
						[g - bars / 2, 0, near + 0.02],
						[g + bars / 2, under, far - 0.02],
						0.003,
						hidden,
					);
				if (stands === "runners") {
					block(
						crossing,
						[g - bars / 2, 0, near + 0.01],
						[g + bars / 2, bars, far - 0.01],
						0.002,
					);
					block(
						crossing,
						[g - bars / 2, under - bars, near + 0.01],
						[g + bars / 2, under + 0.0005, far - 0.01],
						0.002,
					);
					for (const [a, b] of [
						[near + 0.01, near + 0.01 + bars],
						[far - 0.01 - bars, far - 0.01],
					] as const)
						block(
							legs,
							[g - bars / 2, bars - 0.002, a],
							[g + bars / 2, under - bars + 0.002, b],
							0.002,
							["-y", "+y"],
						);
				}
				if (stands === "crossed") {
					const half = 0.55 * l;
					const reach = (far - near) / 2 - half - 0.02;
					for (const s of [-1, 1])
						put(
							legs,
							() =>
								block(
									legs,
									[-0.4 * l, 0, -half],
									[0.4 * l, under, half],
									0.003,
									hidden,
								),
							([px, y, pz]) => [
								// (One a little before the other, where they cross.)
								px + g + s * 0.002,
								y,
								pz + middle + s * reach * (1 - (2 * y) / under),
							],
						);
					const deepest = Math.min(0.045, 0.12 * under);
					block(
						crossing,
						[g - 0.42 * l, under - deepest, near + 0.015],
						[g + 0.42 * l, under + 0.0005, far - 0.015],
						0.002,
					);
				}
			}
			const at = stands === "panels" ? 0.32 * under : under / 2;
			const tie = stands === "panels" ? Math.min(0.08, 0.2 * under) : 0.62 * l;
			if (stands !== "runners")
				block(
					frame,
					[-x, at - tie / 2, middle - 0.013],
					[x, at + tie / 2, middle + 0.013],
					0.002,
				);
			else
				for (const s of [near + 0.2 * (far - near), far - 0.2 * (far - near)])
					block(
						frame,
						[-x, under - 0.8 * bars, s - bars / 2],
						[x, under + 0.0005, s + bars / 2],
						0.002,
					);
			if (drawers) {
				const [from, to] = [near + 0.03, far - 0.035];
				const wideAs = x - bars / 2;
				block(frame, [-wideAs, low, from], [wideAs, under + 0.0005, to], 0.002);
				drawn([-wideAs + 0.004, wideAs - 0.004], to, [
					low + 0.004,
					under - 0.004,
				]);
			}
			if (below === "shelf" && stands !== "crossed") {
				const less = stands === "panels" ? 0.05 : 0.01 + bars * 0.5;
				shelfOn([
					[-x, near + less],
					[x, near + less],
					[x, far - less],
					[-x, far - less],
				]);
			}
		}
		if (stands === "box") {
			const less = Math.min(0.05, 0.1 * least) + cut;
			const kick = Math.min(0.06, 0.16 * under);
			const body = (inward: number) => own.outline(inward + less);
			boxed(
				frame,
				body,
				rounds([
					[-0.03, 0],
					[-0.03, kick],
					[0, kick, 0.003],
					[0, under + 0.0005],
				]),
				{ ...(own.bays && { bays: true }) },
			);
			// (There are drawers only where its front is straight.)
			const ahead = body(0).filter(({ look }) => look[1] > 0.998);
			const xs = ahead.map(({ at }) => at[0]);
			const [a, b] = [Math.min(...xs), Math.max(...xs)];
			if (drawers && !own.bays && b - a > 0.2)
				drawn(
					[a + 0.015, b - 0.015],
					ahead[0]!.at[1],
					[kick + 0.012, under - 0.012],
					Math.max(1, Math.round((under - kick) / 0.2)),
				);
		}

		const of = stuff === "wood" || stuff === "planks" ? wood : stuff;
		/** What it stands on is of, whichever way the grain of that goes. */
		const main = base === "wood" ? wood : base === "same" ? of : base;
		const grain =
			main in grains
				? grains[main as keyof typeof grains]
				: ({ up: main, in: main } as { up: StuffName; in: StuffName });
		const metal: StuffName =
			base === "steel" || base === "black-steel" ? base : "brass";
		const edge = trim === "bullnose" ? thick / 2 : planks ? 0.008 : 0;
		/** Its edge stands upright so far down from its top. */
		const down =
			planks || (trim !== "thin" && trim !== "moulded")
				? 0.5 * thick
				: Math.min(0.15 * thick, trim === "thin" ? 0.005 : 1);
		const { at, ...clear } = own.clear;
		const hangs = cloth === "short" || cloth === "full";
		const beside = hangs
			? 0.006
			: over
				? 0.004
				: trim === "banded"
					? 0.0025
					: 0;
		return {
			parts: partsOf([
				["top", of, plane],
				["battens", grains[wood].in, across],
				["band", metal, ring],
				["rails", main, frame],
				["end-rails", grain.in, crossing],
				["legs", grain.up, legs],
				["shelf", of, shelf],
				["drawers", main, fronts],
				["knobs", metal, knobs],
				["cloth", fabric, hung],
			]),
			grips: {
				both: alike({
					palm: [
						own.left[0] + beside,
						// (A cloth is in folds farther down.)
						hangs ? high - 0.02 : upper - down,
						own.left[1],
					],
					into: [-1, 0, 0],
				}),
			},
			spots: {
				top: {
					at: [at[0], high, at[1]],
					wide: clear.wide - 2 * edge,
					deep: clear.deep - 2 * edge,
				},
			},
		};
	},
});
