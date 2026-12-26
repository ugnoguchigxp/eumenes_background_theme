/** What screens show: flat shapes that shine, a little before the glass, about its middle. Nothing of it can be read. */
import type { Flat } from "../../algorithms/solid";
import { clamp, mix } from "../../algorithms/vector";
import type { StuffName } from "../../parts/household/kinds";
import { type Heap, ringOf, roundOf, sheet } from "./heap";

export const shows = [
	"nothing",
	"text",
	"desk",
	"code",
	"chart",
	"view",
	"game",
	"notice",
] as const;
export type Shows = (typeof shows)[number];
type Lit = Extract<StuffName, `lit-${string}`>;

/** Pictures are drawn on a sheet that goes from 0 to `w` and from 0 to `h`, its foot at 0. */
type Sheet = {
	w: number;
	h: number;
	/** A length that goes with how large the picture is, upright or not. */
	u: number;
	chance: () => number;
	/** `layer`: how many of the others it lies on. */
	flat(stuff: Lit, layer: number, places: readonly Flat[], name?: string): void;
	box(stuff: Lit, layer: number, a: Flat, b: Flat, name?: string): void;
	/** A line from place to place, so broad. */
	drawn(
		stuff: Lit,
		layer: number,
		places: readonly Flat[],
		broad: number,
	): void;
	/** Colours that go over into one another on what has a name. */
	wash(name: string, stuff: Lit, from: Flat, to: Flat): void;
};

/** A line of writing: words, each a bar, from `x` on for so far at the most. */
function words(
	{ box, chance }: Sheet,
	layer: number,
	[x, y]: Flat,
	far: number,
	tall: number,
	colours: readonly Lit[],
	full = 1,
) {
	const end = x + far * full;
	for (let at = x; at < end - tall;) {
		const long = Math.min(end - at, tall * (1.4 + 4.2 * chance()));
		const colour = colours[Math.floor(chance() * colours.length)]!;
		box(colour, layer, [at, y], [at + long, y + tall * 0.62]);
		at += long + tall * 0.55;
	}
}

/** Hills one behind another, from the horizon down. */
function hills(
	{ flat, w, h, chance }: Sheet,
	horizon: number,
	colours: readonly Lit[],
	rough: number,
) {
	for (const [i, colour] of colours.entries()) {
		const base = h * horizon * (1 - i / (colours.length + 0.3));
		const many = Math.round(6 + 2 * i + (3 * w) / h);
		const phase = chance() * 9;
		const top = Array.from({ length: many + 1 }, (_, k): Flat => {
			const t = k / many;
			const up =
				Math.sin(t * (5 + 2 * i) + phase) * 0.5 +
				Math.sin(t * (13 + i) + phase * 2) * 0.28 +
				(chance() - 0.5) * rough;
			return [w * t, clamp(base + up * h * 0.075, h * 0.03, h * 0.96)];
		});
		flat(colour, i + 2, [...top, [w, 0], [0, 0]]);
	}
}

const drawings: Record<
	Exclude<Shows, "nothing">,
	(on: Sheet, old: boolean) => void
> = {
	text(on, old) {
		const { w, h, u, box, chance } = on;
		box("lit-dark", 0, [0, 0], [w, h]);
		const ink: Lit = old ? "lit-green" : "lit-white";
		const tall = u * (old ? 0.052 : 0.032);
		const many = Math.floor((h - 2 * tall) / (tall * 1.55));
		const last = Math.max(2, Math.floor(many * 0.8));
		for (let i = 0; i < last; i++) {
			const y = h - tall * (1.7 + 1.55 * i);
			if (i === last - 1) {
				box(ink, 1, [tall, y], [tall * 3, y + tall * 0.62]);
				box(ink, 1, [tall * 3.6, y - tall * 0.1], [tall * 4.3, y + tall * 0.8]);
			} else if (chance() > 0.16)
				words(
					on,
					1,
					[tall, y],
					w - 2 * tall,
					tall,
					[ink],
					0.25 + 0.7 * chance(),
				);
		}
	},
	desk(on, old) {
		const { w, h, u, box, flat, wash } = on;
		if (old) box("lit-teal", 0, [0, 0], [w, h], "wall");
		else {
			box("lit-navy", 0, [0, 0], [w, h], "wall");
			wash("wall", "lit-violet", [w, h], [w * 0.2, h * 0.1]);
			wash("wall", "lit-sky", [w, h * 0.1], [w * 0.55, h * 0.75]);
		}
		const bar = u * 0.055;
		const paper: Lit = "lit-white";
		box(old ? "lit-grey" : "lit-dark", 1, [0, 0], [w, bar]);
		for (let i = 0; i < 6; i++) {
			const x = old ? bar * 0.3 + i * bar * 2.4 : w / 2 + (i - 2.5) * bar * 1.1;
			const long = old && i ? 2.1 : 0.7;
			if (old && i > 3) break;
			box(
				old
					? i
						? paper
						: "lit-green"
					: (
							[
								"lit-blue",
								"lit-amber",
								"lit-white",
								"lit-green",
								"lit-rose",
								"lit-sky",
							] as const
						)[i]!,
				2,
				[x, bar * 0.17],
				[x + bar * long, bar * 0.83],
			);
		}
		const icon = u * 0.07;
		const colours = ["lit-amber", "lit-white", "lit-blue", "lit-red"] as const;
		for (const [i, colour] of colours.entries()) {
			const y = h - icon * (1.5 + 2 * i);
			if (y < bar * 2) break;
			box(colour, 1, [icon * 0.6, y], [icon * 1.6, y + icon * 0.9]);
			box(
				"lit-white",
				1,
				[icon * 0.4, y - icon * 0.35],
				[icon * 1.8, y - icon * 0.18],
			);
		}
		const window = (layer: number, [a, b]: Flat, [c, d]: Flat) => {
			const head = u * 0.05;
			box(paper, layer, [a, b], [c, d]);
			box(old ? "lit-navy" : "lit-grey", layer + 1, [a, d - head], [c, d]);
			box(
				"lit-red",
				layer + 2,
				[c - head * 0.85, d - head * 0.8],
				[c - head * 0.25, d - head * 0.2],
			);
			return head;
		};
		const left = icon * 2.6;
		const [a, c] = [mix(left, w, 0.06), mix(left, w, 0.72)];
		const [b, d] = [h * 0.3, h * 0.9];
		const head = window(2, [a, b], [c, d]);
		const tall = u * 0.026;
		const half = mix(a, c, 0.55);
		for (let y = d - head - 2.4 * tall; y > b + tall; y -= tall * 1.9)
			words(
				on,
				3,
				[a + tall, y],
				half - a - 2 * tall,
				tall,
				["lit-grey"],
				0.6 + 0.4 * on.chance(),
			);
		const top = d - head - 1.6 * tall;
		box("lit-sky", 3, [half, b + 2 * tall], [c - tall, top]);
		flat("lit-green", 4, [
			[half, b + 2 * tall],
			[c - tall, b + 2 * tall],
			[c - tall, mix(b, top, 0.38)],
			[mix(half, c, 0.5), mix(b, top, 0.62)],
			[half, mix(b, top, 0.3)],
		]);
		const [e, f] = [mix(left, w, 0.5), mix(left, w, 0.96)];
		const under = window(6, [e, bar * 2], [f, h * 0.52]);
		for (let i = 0; i < 5; i++) {
			const y = h * 0.52 - under - tall * (2 + 2 * i);
			if (y < bar * 2 + tall) break;
			words(
				on,
				7,
				[e + tall, y],
				f - e - 2 * tall,
				tall,
				["lit-blue", "lit-grey"],
				0.5 + 0.5 * on.chance(),
			);
		}
	},
	code(on) {
		const { w, h, u, box, chance } = on;
		const [bar, tall] = [u * 0.04, u * 0.026];
		box("lit-dark", 0, [0, 0], [w, h]);
		box("lit-blue", 1, [0, 0], [w, bar * 0.8]);
		const side = Math.min(w * 0.2, u * 0.34);
		box("lit-navy", 1, [0, bar * 0.8], [side, h]);
		for (let i = 0; i * tall * 2 < h - 4 * bar && i < 14; i++) {
			const x = tall * (1 + 1.4 * Math.floor(chance() * 3));
			const y = h - bar - tall * (1 + 2 * i);
			words(
				on,
				2,
				[x, y],
				side - x - tall,
				tall,
				["lit-grey"],
				0.5 + 0.5 * chance(),
			);
		}
		const columns = w > 1.9 * h ? 2 : 1;
		for (let k = 0; k < columns; k++) {
			const from = side + ((w - side) * k) / columns;
			const far = (w - side) / columns;
			box("lit-navy", 1, [from, h - bar], [from + far - tall * 0.3, h]);
			box(
				"lit-grey",
				2,
				[from + tall, h - bar * 0.7],
				[from + tall * 8, h - bar * 0.35],
			);
			let deep = 0;
			for (let i = 0; h - bar - tall * (2 + 1.75 * i) > bar * 1.4; i++) {
				const y = h - bar - tall * (2 + 1.75 * i);
				box(
					"lit-grey",
					2,
					[from + tall * 0.7, y],
					[from + tall * 1.7, y + tall * 0.5],
				);
				if (chance() < 0.14) continue;
				deep = clamp(deep + Math.floor(chance() * 3) - 1, 0, 4);
				const x = from + tall * (3 + 1.8 * deep);
				const colours = [
					"lit-white",
					"lit-sky",
					"lit-amber",
					"lit-green",
					"lit-violet",
					"lit-rose",
				] as const;
				words(
					on,
					2,
					[x, y],
					from + far - x - tall * 2,
					tall,
					colours,
					0.18 + 0.5 * chance(),
				);
			}
		}
	},
	chart(on) {
		const { w, h, u, box, flat, drawn, chance } = on;
		const gap = u * 0.035;
		box("lit-dark", 0, [0, 0], [w, h]);
		const head = u * 0.09;
		words(on, 1, [gap, h - head * 0.72], w * 0.4, head * 0.55, ["lit-white"]);
		const wide = w > h * 1.2;
		const card = ([a, b]: Flat, [c, d]: Flat) =>
			flat(
				"lit-navy",
				1,
				roundOf([(a + c) / 2, (b + d) / 2], [c - a, d - b], gap * 0.4, 2),
			);
		const top = h - head - gap;
		const few = u * 0.17;
		const four = ["lit-teal", "lit-amber", "lit-green", "lit-rose"] as const;
		const count = wide ? 4 : 2;
		for (let i = 0; i < count; i++) {
			const each = (w - gap) / count;
			const a = gap + each * i;
			card([a, top - few], [a + each - gap, top]);
			box(
				four[i]!,
				2,
				[a + gap * 0.6, top - few * 0.62],
				[a + gap * 0.6 + few * 0.75, top - few * 0.22],
			);
			box(
				"lit-grey",
				2,
				[a + gap * 0.6, top - few * 0.86],
				[a + gap * 0.6 + few * 1.1, top - few * 0.76],
			);
		}
		const low = top - few - gap;
		const [first, second] = wide
			? ([
					[
						[gap, gap],
						[w * 0.62, low],
					],
					[
						[w * 0.62 + gap, gap],
						[w - gap, low],
					],
				] as const)
			: ([
					[
						[gap, h * 0.36],
						[w - gap, low],
					],
					[
						[gap, gap],
						[w - gap, h * 0.36 - gap],
					],
				] as const);
		const [[a, b], [c, d]] = first;
		card(first[0], first[1]);
		for (let i = 1; i < 4; i++) {
			const y = mix(b + gap, d - gap, i / 4);
			box("lit-grey", 2, [a + gap, y], [c - gap, y + u * 0.0025]);
		}
		for (const [i, [colour, level]] of (
			[
				["lit-teal", 0.62],
				["lit-amber", 0.34],
			] as const
		).entries()) {
			let at: number = level;
			const many = 10;
			drawn(
				colour,
				3 + i,
				Array.from({ length: many + 1 }, (_, k): Flat => {
					at = clamp(at + (chance() - 0.44) * 0.22, 0.08, 0.94);
					return [mix(a + gap, c - gap, k / many), mix(b + gap, d - gap, at)];
				}),
				u * 0.009,
			);
		}
		const [[e, f], [g, k]] = second;
		card(second[0], second[1]);
		const bars = 7;
		const step = (g - e - 2 * gap) / bars;
		for (let i = 0; i < bars; i++) {
			const up = mix(f + gap, k - gap, 0.2 + 0.75 * chance());
			box(
				i === 4 ? "lit-amber" : "lit-blue",
				2,
				[e + gap + step * (i + 0.18), f + gap],
				[e + gap + step * (i + 0.82), up],
			);
		}
	},
	view(on) {
		const { w, h, u, box, flat, wash } = on;
		box("lit-blue", 0, [0, 0], [w, h], "sky");
		wash("sky", "lit-amber", [0, h * 0.38], [0, h * 0.72]);
		flat("lit-white", 1, ringOf([w * 0.7, h * 0.6], u * 0.07, 20));
		hills(on, 0.52, ["lit-violet", "lit-navy", "lit-dark"], 0.34);
	},
	game(on) {
		const { w, h, u, box, flat, wash } = on;
		box("lit-navy", 0, [0, 0], [w, h], "sky");
		wash("sky", "lit-rose", [0, h * 0.42], [0, h * 0.85]);
		flat("lit-amber", 1, ringOf([w * 0.36, h * 0.7], u * 0.11, 20));
		hills(on, 0.5, ["lit-violet", "lit-navy"], 0.8);
		// A road to the horizon, and a tower beside it.
		flat("lit-grey", 5, [
			[w * 0.5 - u * 0.5, 0],
			[w * 0.5 + u * 0.38, 0],
			[w * 0.5 + u * 0.03, h * 0.36],
			[w * 0.5, h * 0.36],
		]);
		for (const [x, tall, wide] of [
			[0.78, 0.44, 0.09],
			[0.86, 0.3, 0.07],
			[0.16, 0.36, 0.08],
		] as const) {
			const [a, b] = [w * x, u * wide];
			box("lit-dark", 6, [a - b, h * 0.2], [a + b, h * (0.2 + tall)]);
			for (let i = 0; i < 4; i++)
				box(
					"lit-amber",
					7,
					[a - b * 0.5, h * (0.24 + tall * (0.12 + 0.2 * i))],
					[a - b * (i % 2 ? 0.15 : -0.4), h * (0.25 + tall * (0.16 + 0.2 * i))],
				);
		}
		// What the player goes by: how well they are, where they are, and what they have.
		const m = u * 0.05;
		box("lit-dark", 8, [m, h - m * 1.5], [m + u * 0.42, h - m]);
		box("lit-green", 9, [m, h - m * 1.5], [m + u * 0.3, h - m]);
		box("lit-dark", 8, [m, h - m * 2.2], [m + u * 0.3, h - m * 1.8]);
		box("lit-blue", 9, [m, h - m * 2.2], [m + u * 0.24, h - m * 1.8]);
		const map: Flat = [w - m - u * 0.11, h - m - u * 0.11];
		flat("lit-white", 8, ringOf(map, u * 0.115, 20));
		flat("lit-dark", 9, ringOf(map, u * 0.105, 20));
		flat(
			"lit-red",
			10,
			ringOf([map[0] + u * 0.03, map[1] + u * 0.02], u * 0.013, 8),
		);
		for (let i = 0; i < 5; i++) {
			const x = w / 2 + (i - 2.5) * u * 0.095;
			box(
				i === 1 ? "lit-amber" : "lit-dark",
				8,
				[x, m * 0.6],
				[x + u * 0.083, m * 0.6 + u * 0.083],
			);
			box(
				(["lit-sky", "lit-dark", "lit-rose", "lit-green", "lit-grey"] as const)[
					i
				]!,
				9,
				[x + u * 0.014, m * 0.6 + u * 0.014],
				[x + u * 0.069, m * 0.6 + u * 0.069],
			);
		}
		for (const [a, b] of [
			[0.02, 0.0025],
			[0.0025, 0.02],
		] as const)
			box(
				"lit-white",
				10,
				[w / 2 - u * a, h / 2 - u * b],
				[w / 2 + u * a, h / 2 + u * b],
			);
	},
	notice(on) {
		const { w, h, u, box, flat, chance } = on;
		const m = u * 0.05;
		box("lit-navy", 0, [0, 0], [w, h]);
		const head = u * 0.2;
		box("lit-white", 1, [0, h - head], [w, h]);
		flat("lit-red", 2, ringOf([m + head * 0.3, h - head / 2], head * 0.3, 20));
		words(on, 2, [m + head * 0.8, h - head * 0.66], w * 0.5, head * 0.5, [
			"lit-navy",
		]);
		const row = u * 0.115;
		// (Where it is very wide there is one table beside the other.)
		const tables = Math.max(1, Math.round(w / (h * 2.2)));
		const each = w / tables;
		for (let i = 0; h - head - row * (i + 1) > m * 0.4; i++) {
			const y = h - head - row * (i + 1);
			if (i % 2 === 0) box("lit-dark", 1, [0, y], [w, y + row]);
			const tall = row * 0.46;
			for (let k = 0; k < tables; k++) {
				const x = each * k + m;
				box(
					"lit-amber",
					2,
					[x, y + row * 0.3],
					[x + tall * 2.6, y + row * 0.66],
				);
				words(
					on,
					2,
					[x + tall * 3.6, y + row * 0.33],
					each * 0.45,
					tall,
					["lit-white"],
					0.4 + 0.6 * chance(),
				);
				box(
					chance() > 0.3 ? "lit-green" : "lit-red",
					2,
					[x + each - 2 * m - tall * 3, y + row * 0.3],
					[x + each - 2 * m, y + row * 0.66],
				);
			}
		}
	},
};

/** What is not white on a screen without colours. */
const greys: Partial<Record<Lit, Lit>> = {
	"lit-dark": "lit-dark",
	"lit-navy": "lit-dark",
	"lit-grey": "lit-grey",
	"lit-teal": "lit-grey",
	"lit-blue": "lit-grey",
	"lit-red": "lit-grey",
	"lit-violet": "lit-grey",
};
/** The first desks that were drawn on a screen: windows of black lines on white, on grey, and small pictures to choose. */
function greyDesk(on: Sheet) {
	const { w, h, u, box, flat } = on;
	const [bar, line] = [u * 0.06, u * 0.007];
	box("lit-grey", 0, [0, 0], [w, h], "wall");
	box("lit-white", 1, [0, h - bar], [w, h]);
	for (const [from, long] of [
		[0.35, 0.5],
		[1.4, 1],
		[2.9, 1.1],
		[4.5, 1.2],
		[6.2, 1.9],
	] as const)
		box(
			"lit-dark",
			2,
			[bar * from, h - bar * 0.7],
			[bar * (from + long), h - bar * 0.32],
		);
	/** White with a line of black round it. */
	const lined = (layer: number, [a, b]: Flat, [c, d]: Flat) => {
		box("lit-dark", layer, [a, b], [c, d]);
		box("lit-white", layer + 1, [a + line, b + line], [c - line, d - line]);
	};
	const name = (layer: number, x: number, y: number, long: number) =>
		box("lit-dark", layer, [x - long / 2, y], [x + long / 2, y + u * 0.018]);
	const window = (layer: number, [a, b]: Flat, [c, d]: Flat) => {
		const head = d - u * 0.062;
		lined(layer, [a, b], [c, d]);
		for (const k of [1, 2, 3])
			box(
				"lit-dark",
				layer + 2,
				[a + 3 * line, head + (k * (d - head)) / 4 - line / 2],
				[c - 3 * line, head + (k * (d - head)) / 4 + line / 2],
			);
		const middle = (a + c) / 2;
		box(
			"lit-white",
			layer + 3,
			[middle - u * 0.12, head + line],
			[middle + u * 0.12, d - line * 1.5],
		);
		name(layer + 4, middle, head + u * 0.02, u * 0.17);
		box("lit-dark", layer + 2, [a, head - line], [c, head]);
		// What it is moved with, up and down.
		box("lit-dark", layer + 2, [c - u * 0.05, b], [c - u * 0.05 + line, head]);
		box(
			"lit-grey",
			layer + 2,
			[c - u * 0.05 + line, b + u * 0.05],
			[c - line, head - u * 0.05],
		);
		return head;
	};
	/** A sheet of paper with a corner turned down, or a folder; and its name. */
	const small = (layer: number, x: number, y: number, isPaper: boolean) => {
		const [p, q] = isPaper ? [u * 0.032, u * 0.085] : [u * 0.055, u * 0.07];
		if (isPaper) {
			lined(layer, [x - p, y], [x + p, y + q]);
			flat("lit-dark", layer + 2, [
				[x + p - u * 0.024, y + q],
				[x + p - u * 0.024, y + q - u * 0.024],
				[x + p, y + q - u * 0.024],
			]);
		} else {
			box("lit-dark", layer, [x - p, y], [x, y + q + u * 0.014]);
			lined(layer, [x - p, y], [x + p, y + q]);
		}
		name(layer, x, y - u * 0.034, u * 0.12);
	};
	const [a, c] = [w * 0.05, w * 0.7];
	const top = window(1, [a, h * 0.3], [c, h * 0.87]);
	const each = (c - a - u * 0.07) / 3;
	for (const [i, isPaper] of [false, false, true, true, false, true].entries())
		small(
			3,
			a + each * ((i % 3) + 0.5),
			top - u * (0.15 + 0.185 * Math.floor(i / 3)),
			isPaper,
		);
	const [e, f] = [w * 0.36, w * 0.86];
	const under = window(7, [e, h * 0.07], [f, h * 0.5]);
	for (let y = under - u * 0.06; y > h * 0.07 + u * 0.03; y -= u * 0.056)
		words(
			on,
			9,
			[e + u * 0.03, y],
			f - e - u * 0.12,
			u * 0.034,
			["lit-dark"],
			0.6 + 0.4 * on.chance(),
		);
	// The disc that all is on, and the bin.
	const x = w - u * 0.095;
	lined(1, [x - u * 0.045, h * 0.76], [x + u * 0.045, h * 0.76 + u * 0.09]);
	box(
		"lit-dark",
		3,
		[x - u * 0.02, h * 0.76 + u * 0.055],
		[x + u * 0.02, h * 0.76 + u * 0.09],
	);
	lined(1, [x - u * 0.032, h * 0.08], [x + u * 0.032, h * 0.08 + u * 0.085]);
	box(
		"lit-dark",
		1,
		[x - u * 0.042, h * 0.08 + u * 0.085],
		[x + u * 0.042, h * 0.08 + u * 0.098],
	);
	for (const k of [-1, 0, 1])
		box(
			"lit-dark",
			3,
			[x + k * u * 0.016 - line / 2, h * 0.08 + u * 0.015],
			[x + k * u * 0.016 + line / 2, h * 0.08 + u * 0.07],
		);
}

/**
 * Puts a picture so wide and high into a heap, about the middle, looking along +z. `lift`: metres from one thing on it to
 * the next, for what is seen from far off needs more. `round`: how round its corners are, as those of a tube; `old`: as
 * it was then.
 */
export function pictured(
	into: Heap,
	what: Shows,
	[wide, high]: Flat,
	chance: () => number,
	{
		lift,
		round = 0,
		old = false,
		grey = false,
	}: {
		lift: number;
		round?: number;
		old?: boolean;
		/** It has no colours: a desk is drawn in a way of its own then, and all else in white, grey and black. */
		grey?: boolean;
	},
) {
	if (what === "nothing") return;
	// (Behind round corners nothing is drawn but the ground.)
	const inset = round * 0.42;
	const [w, h] = [wide - 2 * inset, high - 2 * inset];
	const [x, y] = [-w / 2, -h / 2];
	const at = ([a, b]: Flat): Flat => [x + a, y + b];
	const inkOf = (stuff: Lit) => (grey ? (greys[stuff] ?? "lit-white") : stuff);
	const on: Sheet = {
		w,
		h,
		u: Math.min(w, h),
		chance,
		flat(stuff, layer, places, name = stuff) {
			const own = inkOf(stuff);
			sheet(
				into.of(own, grey ? own : name),
				[places.map(at)],
				lift * (layer + 1),
			);
		},
		box(stuff, layer, a, b, name = stuff) {
			if (b[0] - a[0] < 1e-5 || b[1] - a[1] < 1e-5) return;
			on.flat(stuff, layer, [a, [b[0], a[1]], b, [a[0], b[1]]], name);
		},
		drawn(stuff, layer, places, broad) {
			for (const [i, [c, d]] of places.entries()) {
				const last = places[i - 1];
				if (!last) continue;
				const [a, b] = last;
				const long = Math.hypot(c - a, d - b);
				const [s, t] = [
					((b - d) / long) * broad * 0.5,
					((c - a) / long) * broad * 0.5,
				];
				on.flat(stuff, layer, [
					[a + s, b + t],
					[a - s, b - t],
					[c - s, d - t],
					[c + s, d + t],
				]);
			}
		},
		wash(name, stuff, from, to) {
			if (!grey) washes.push({ name, stuff, from: at(from), to: at(to) });
		},
	};
	const washes: { name: string; stuff: Lit; from: Flat; to: Flat }[] = [];
	if (round) {
		const ground: Lit =
			what === "desk"
				? "lit-teal"
				: what === "view" || what === "game"
					? "lit-navy"
					: "lit-dark";
		sheet(
			into.of(inkOf(ground)),
			[roundOf([0, 0], [wide, high], round, 3)],
			lift * 0.5,
		);
	}
	if (grey && what === "desk") greyDesk(on);
	else drawings[what](on, old);
	for (const [name, own] of Map.groupBy(washes, ({ name }) => name))
		into.wash(
			name,
			own.map(({ stuff, from, to }) => ({ stuff, from, to })),
		);
}
