/**
 * Makes the typefaces that solid letters have (../src/things/kit/typefaces.ts), out of fonts that anybody may use:
 *   bun scripts/typefaces.ts      fetches the fonts if they are not there yet, and writes them all
 * The fonts go to verification-reports/typefaces (not kept by git).
 */
import { join } from "node:path";
import { type Font, fontOf } from "./letters/font";
import { fetchedFont } from "./letters/fetched";
import { type Packed, packTypeface } from "../src/things/kit/typeface";

const root = join(import.meta.dir, "..");
const out = join(root, "verification-reports/typefaces");
const to = join(root, "src/things/kit/typefaces.ts");
/** All under the SIL Open Font License 1.1 (../THIRD-PARTY-LICENSES.txt), by what they are for. */
const fonts = {
	sans: [
		"bevietnampro/BeVietnamPro-Bold.ttf",
		"7f738fe5c43c8872807b20e2d30d42163618de8a4daf7f48a939adac32c16847",
	],
	round: [
		"mplusrounded1c/MPLUSRounded1c-ExtraBold.ttf",
		"990f04475a93ef0c7a3fadbaa3307d449172c75ca7c0f9bd754c614b93190e15",
	],
	serif: [
		"dmserifdisplay/DMSerifDisplay-Regular.ttf",
		"8cc3643535edf039aa5d95440a8542735e9197e4f4b8d9303e980fefbf5ab616",
	],
	"heavy-serif": [
		"alfaslabone/AlfaSlabOne-Regular.ttf",
		"28664afa698a3393bd5a29eec750230a0645c5301d62200e5f2d3a027fb2299d",
	],
	poster: [
		"anton/Anton-Regular.ttf",
		"a4ba3a92350ebb031da0cb47630ac49eb265082ca1bc0450442f4a83ab947cab",
	],
	script: [
		"pacifico/Pacifico-Regular.ttf",
		"5b6c0d5334a7bf77dea52b975c5a0c408878c0f7115ed5b6fb151f634b7bf701",
	],
	code: [
		"ibmplexmono/IBMPlexMono-Bold.ttf",
		"ac27abd6450a64dd94467580a02fe6235156d5b92f2926ebbc8e7489df64e0be",
	],
	future: [
		"audiowide/Audiowide-Regular.ttf",
		"c7c0f2b0f6fad8c623e31772ce79f94a4edb9321ffce9fce978ea892d20ae730",
	],
	pixel: [
		"pressstart2p/PressStart2P-Regular.ttf",
		"034c77f1f05ec89421e4a63f0e3a4ca1ecf852cc6d2bf611f126f275728e017d",
	],
	comic: [
		"bangers/Bangers-Regular.ttf",
		"4160a7311de9342674cce9160cde9fcbb30f48190397d86ff1b70b455af65824",
	],
	gothic: [
		"pirataone/PirataOne-Regular.ttf",
		"5347a2e155589ecf667d4b766613c8ee003edde9f83717fd24c09599a4b1ecc0",
	],
	stencil: [
		"blackopsone/BlackOpsOne-Regular.ttf",
		"282a825b5f294377387e3969f765408157dbea8da0f5d0aae68c6bc704b145b3",
	],
} as const;

/** What can be written: all that is on a keyboard for English, and what else signs and titles have. */
const signs = [
	...Array.from({ length: 94 }, (_, i) => String.fromCharCode(0x21 + i)),
	..."£¥€©®™°±·•×÷–—‘’“”…←↑→↓★♥",
];
/** Two signs have to be moved by so many thousandths at the least for it to be seen. */
const SEEN = 8;
const EM = 1000;

function packed(font: Font): Packed {
	const own = signs.filter((sign) => font.has(sign.charCodeAt(0)));
	const round = (v: number) => Math.round(v * EM);
	const code = (sign: string) => sign.charCodeAt(0);
	return {
		cap: Math.max(
			...font
				.outlines(code("H"))
				.flat()
				.map(({ y }) => round(y)),
		),
		space: round(font.wide(code(" "))),
		glyphs: own.map((sign) => ({
			sign,
			wide: round(font.wide(code(sign))),
			outlines: font
				.outlines(code(sign))
				.filter((dots) => dots.length > 2)
				.map((dots) => {
					const own = dots.map(({ x, y, on }) => ({
						x: round(x),
						y: round(y),
						on,
					}));
					if (own.some(({ on }) => on)) return own;
					// (Of a round one that has none on it, the place halfway to the next is.)
					const [a, b] = [own.at(-1)!, own[0]!];
					const middle = { x: (a.x + b.x) >> 1, y: (a.y + b.y) >> 1, on: true };
					return [middle, ...own];
				}),
			apart: own
				.map(
					(next) => [next, round(font.apart(code(sign), code(next)))] as const,
				)
				.filter(([, by]) => Math.abs(by) >= SEEN),
		})),
	};
}

const made = await Promise.all(
	Object.entries(fonts).map(async ([name, [path, sum]]) => {
		const font = fontOf(await fetchedFont(path, sum, out));
		return [name, packTypeface(packed(font))] as const;
	}),
);
await Bun.write(
	to,
	`/**
 * The outlines of twelve typefaces, as ./typeface.ts reads them. scripts/typefaces.ts writes this file: nothing here is
 * to be changed by hand. They are under the SIL Open Font License 1.1, as the fonts are that they come from
 * (THIRD-PARTY-LICENSES.txt); it does not reach what is made with them.
 */
export const typefaces = {
${made.map(([name, text]) => `\t${JSON.stringify(name)}: ${JSON.stringify(text)},`).join("\n")}
} as const;
`,
);
Bun.spawnSync([process.execPath, "fmt", to]);
for (const [name, text] of made)
	console.log(`${name}: ${(text.length / 1000).toFixed(1)} KB`);
