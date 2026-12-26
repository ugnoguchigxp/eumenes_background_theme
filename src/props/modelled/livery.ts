/**
 * What an airliner is painted with. Its model is plain (../../../scripts/stage-props/jumbo.py): the stuffs that are to be
 * painted have names that begin with `paint-`, and its body and its fin have a place on a picture. This works out
 * those pictures and the other colours from a few values. Nothing here reads three.js or a page.
 */
import { mended, understood, type Values } from "../../algorithms/values";
import { clamp, mix, smooth } from "../../algorithms/vector";

export const livery = {
	livery: {
		means:
			"how its body is painted: not at all, with a stripe under its windows, over or under a line, from its tail forward, or all of it",
		usual: "stripe",
		of: [
			"unpainted",
			"stripe",
			"upper-half",
			"lower-half",
			"tail-end",
			"all-over",
		],
	},
	paintline: {
		means:
			"how high that stripe or line runs: 0 at its keel, 1 at its crown; of `tail-end`, how far forward the paint reaches",
		usual: 0.36,
		least: 0,
		most: 1,
	},
	climb: {
		means: "how far that goes up towards the tail: 0 is level",
		usual: 0.24,
		least: 0,
		most: 1,
	},
	hue: {
		means:
			"the colour of its paint, in degrees round a wheel: 25 is red, 60 orange, 95 yellow, 145 green, 195 teal, 255 blue, 310 purple; all are greyed",
		usual: 262,
		least: 0,
		most: 360,
		whole: true,
	},
	darkness: {
		means: "how dark that is: 0 is pale, 1 nearly black",
		usual: 0.72,
		least: 0,
		most: 1,
	},
	piping: {
		means:
			"the same degrees for the thin line beside the paint and for what is on its fin",
		usual: 45,
		least: 0,
		most: 360,
		whole: true,
	},
	fin: {
		means:
			"its fin: not painted, all of it, with slanted bands, or with a disc",
		usual: "disc",
		of: ["unpainted", "all-over", "slanted", "disc"],
	},
	engines: {
		means: "whether its engines are painted as well",
		usual: "painted",
		of: ["unpainted", "painted"],
	},
} as const satisfies Values;

/** Red, green and blue as a page writes them, 0 to 1. */
export type Rgb = readonly [number, number, number];
/** Rows from the top, four bytes to a place. */
export type Picture = { data: Uint8Array; width: number; height: number };

/** So much colour there is in it: as much as is left with four parts of ten of grey. */
const CHROMA = 0.085;
/** A colour from its place on the wheel, and how dark it is: as dark to the eye at every place. */
export function greyed(hue: number, deep: number): Rgb {
	const light = mix(0.88, 0.27, deep);
	// (Pale and dark ones hold less of it.)
	const much = CHROMA * (1 - Math.abs(deep - 0.55) * 0.9);
	const a = much * Math.cos((hue * Math.PI) / 180);
	const b = much * Math.sin((hue * Math.PI) / 180);
	const l = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (light - 0.0894841775 * a - 1.291485548 * b) ** 3;
	return [
		4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
		-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
		-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
	].map((it) => {
		const c = clamp(it);
		return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
	}) as unknown as Rgb;
}
/** What is not painted. */
export const BARE: Rgb = [0.9, 0.9, 0.88];

/** Inches from its nose and over the ground that the pictures show: jumbo.py has the same. */
const BODY = {
	from: 0,
	to: 2704,
	low: 70,
	high: 400,
	width: 2048,
	height: 256,
};
const FIN = {
	from: 2040,
	to: 2790,
	low: 330,
	high: 762,
	width: 512,
	height: 256,
};
type Shown = typeof BODY;
/** Where its keel and its crown are, for the line. */
const [KEEL, CROWN] = [78, 397];

const blend = (under: Rgb, over: Rgb, much: number): Rgb => [
	mix(under[0], over[0], much),
	mix(under[1], over[1], much),
	mix(under[2], over[2], much),
];
/** Paints each place of a picture. */
function drawn(
	{ from, to, low, high, width, height }: Shown,
	at: (s: number, z: number) => Rgb,
): Picture {
	const data = new Uint8Array(width * height * 4);
	for (let y = 0, i = 0; y < height; y++) {
		const z = mix(high, low, (y + 0.5) / height);
		for (let x = 0; x < width; x++, i += 4) {
			const [r, g, b] = at(mix(from, to, (x + 0.5) / width), z);
			data[i] = Math.round(r * 255);
			data[i + 1] = Math.round(g * 255);
			data[i + 2] = Math.round(b * 255);
			data[i + 3] = 255;
		}
	}
	return { data, width, height };
}
/** Farther than anything on it is from anything else. */
const FAR = 1e4;
/** 1 where `inside` (inches from an edge) is on its inner side, over about one place of a picture. */
const edged = (inside: number) => smooth(-0.9, 0.9, inside);

/**
 * The pictures of the body and of the fin, and the colours of what is painted in one; of what is not to be had, the
 * nearest that is.
 */
export function liveryOf(asked: Readonly<Record<string, unknown>> = {}) {
	const own = understood(livery, mended(livery, asked));
	const colour = greyed(own.hue, own.darkness);
	const other = greyed(own.piping, 0.42);
	/** How high the line runs there: level as far as the wings, and then up. */
	const level = (s: number) =>
		mix(KEEL, CROWN, own.paintline) +
		own.climb * 300 * clamp((s - 1200) / 1500) ** 2;
	/** Inches into what is painted: less than 0 where it is not. */
	const into = (s: number, z: number) => {
		switch (own.livery) {
			case "unpainted":
				return -FAR;
			case "all-over":
				return FAR;
			case "stripe":
				return 15 - Math.abs(z - level(s));
			case "upper-half":
				return z - level(s);
			case "lower-half":
				return level(s) - z;
			case "tail-end": {
				// (Its edge leans as the front of the fin does, and bends back as it goes up.)
				const up = (z - KEEL) / (CROWN - KEEL);
				const from = mix(2350, 700, own.paintline);
				return (s - from - (up + own.climb * up * up) * 520) * 0.5;
			}
		}
	};
	const body = drawn(BODY, (s, z) => {
		const much = into(s, z);
		// (A thin line runs beside it, with a little between them.)
		const beside = edged(3.5 - Math.abs(much + 9));
		return blend(blend(BARE, other, beside), colour, edged(much));
	});
	const tail = drawn(FIN, (s, z) => {
		switch (own.fin) {
			case "unpainted":
				return BARE;
			case "all-over":
				return colour;
			case "disc":
				return blend(colour, other, edged(74 - Math.hypot(s - 2590, z - 585)));
			case "slanted": {
				// (They lean as the fin does.)
				const along = (s - 2260) * 0.55 - (z - 372) * 0.62 + 400;
				const off = Math.abs((((along % 110) + 110) % 110) - 55);
				return blend(colour, other, edged(22 - off));
			}
		}
	});
	return {
		pictures: { "paint-body": body, "paint-fin": tail },
		colours: {
			"paint-tips": own.fin === "unpainted" ? BARE : colour,
			"paint-engine": own.engines === "painted" ? colour : BARE,
		},
	};
}
