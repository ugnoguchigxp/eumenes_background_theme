/**
 * Makes the letters that boards are written on with (../src/parts/writing/assets): the strokes of two fonts.
 *   bun scripts/letters.ts            fetches the fonts if they are not there yet, and makes both files
 *   bun scripts/letters.ts <words>    a picture of these words as the files have them, without chalk or ink
 * The fonts and the pictures are in verification-reports/letters (not kept by git). What of a letter's ink the strokes
 * miss is told of, letter by letter, if it is much.
 */
import { join } from "node:path";
import sharp from "sharp";
import {
	type Letter,
	packLetters,
	readLetters,
} from "../src/algorithms/writing/letters";
import { fontOf } from "./letters/font";
import type { Asked, Found } from "./letters/worker";

const root = join(import.meta.dir, "..");
const out = join(root, "verification-reports/letters");
const assets = join(root, "src/parts/writing/assets");
/** Both under the SIL Open Font License 1.1 (../THIRD-PARTY-LICENSES.txt). */
const from =
	"https://raw.githubusercontent.com/google/fonts/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl";
const fonts = {
	neat: {
		path: "kleeone/KleeOne-Regular.ttf",
		sum: "bf4063f030cc2ae6adf0a11424a1888e5c0eb4438f1f6d02f52294af868e9b3a",
	},
	quick: {
		path: "yomogi/Yomogi-Regular.ttf",
		sum: "ec280f473a03187292905618f24fdb08a6dcbf8620b52637e3b589fe745259b9",
	},
} as const;
type Hand = keyof typeof fonts;
const hands = Object.keys(fonts) as Hand[];
const THREADS = 6;
/** What is full of ink has no line down its middle: it is drawn as the line round it. */
const FULL = ["■□", "◆◇", "▲△", "▼▽", "●○", "★☆", "♥♡"];
/** A letter is told of whose strokes miss so much of its ink. */
const MUCH = 0.02;

async function fetched(hand: Hand): Promise<ArrayBuffer> {
	const { path, sum } = fonts[hand];
	const file = Bun.file(join(out, path));
	if (!(await file.exists())) {
		const answer = await fetch(`${from}/${path}`);
		if (!answer.ok) throw new Error(`${path}: ${answer.status}`);
		await Bun.write(file, await answer.arrayBuffer());
	}
	const bytes = await file.arrayBuffer();
	const own = new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
	if (own !== sum) throw new Error(`${path} is another file than it was`);
	return bytes;
}

/** All of JIS X 0208 with NEC's row of numbers in rings, and what is written in Latin letters from Dublin to Istanbul. */
function wanted(): number[] {
	const read = new TextDecoder("euc-jp");
	const cells = Array.from({ length: 94 }, (_, i) => i + 0xa1);
	const signs = cells
		.flatMap((row) =>
			cells.map((cell) => read.decode(Uint8Array.of(row, cell))),
		)
		.filter((it) => it.length === 1 && it !== "\ufffd")
		.map((it) => it.charCodeAt(0));
	const run = (a: number, b: number) =>
		Array.from({ length: b - a + 1 }, (_, i) => a + i);
	const others = [
		...run(0x21, 0x7e),
		...run(0xa1, 0x17f),
		...run(0x2010, 0x2027),
		...run(0x2460, 0x2473),
		..."€✓✔♡♥☺〜−".split("").map((it) => it.charCodeAt(0)),
	];
	return [...new Set([...signs, ...others])].toSorted((a, b) => a - b);
}

async function made(hand: Hand) {
	const font = await fetched(hand);
	const { has } = fontOf(font);
	const codes = wanted().filter(has);
	const found = (
		await Promise.all(
			Array.from({ length: THREADS }, (_, k) => {
				const own = codes.filter((_, i) => i % THREADS === k);
				return new Promise<Found>((done, fail) => {
					const thread = new Worker(
						new URL("./letters/worker.ts", import.meta.url),
					);
					thread.onmessage = ({ data }: MessageEvent<Found>) => {
						thread.terminate();
						done(data);
					};
					thread.onerror = ({ message }) => fail(new Error(message));
					thread.postMessage({ font, codes: own } satisfies Asked);
				});
			}),
		)
	)
		.flat()
		.filter(({ letter }) => letter.strokes.length)
		.toSorted((a, b) => a.code - b.code);
	const broad = found
		.flatMap(({ letter }) => letter.strokes.flat())
		.map(([, , half]) => half)
		.toSorted((a, b) => a - b);
	const usual = broad[broad.length >> 1]!;
	const letters = new Map<string, Letter>(
		found.map(({ code, letter: { wide, strokes } }) => [
			String.fromCharCode(code),
			{
				wide,
				strokes: strokes.map((stroke) =>
					stroke.map(([x, y, half]) => [x, y, half / usual] as const),
				),
			},
		]),
	);
	for (const [full, line] of FULL) {
		const own = letters.get(line!);
		if (own && letters.has(full!)) letters.set(full!, own);
	}
	const bytes = packLetters(letters);
	await Bun.write(join(assets, `${hand}.bin`), bytes);
	const bad = found
		.filter(
			({ code, missed }) =>
				missed > MUCH &&
				!FULL.some((it) => it[0] === String.fromCharCode(code)),
		)
		.toSorted((a, b) => b.missed - a.missed)
		.map(
			({ code, missed }) =>
				`${String.fromCharCode(code)} ${Math.round(missed * 100)}%`,
		);
	console.log(
		`${hand}.bin: ${letters.size} letters, ${(bytes.length / 1024).toFixed(0)} KB, strokes ${usual.toFixed(4)} em from middle to edge\n  ${bad.length} miss more than ${MUCH * 100}% of their ink: ${bad.slice(0, 60).join(", ")}`,
	);
}

/** Letters side by side as lines, each stroke of another colour and with a dot where it begins. */
async function pictured(words: string) {
	const [CELL, ACROSS] = [96, 16];
	const signs = [...words].filter((it) => it.trim());
	const rows = Math.ceil(signs.length / ACROSS);
	const parts = await Promise.all(
		hands.map(async (hand, h) => {
			const letters = readLetters(
				await Bun.file(join(assets, `${hand}.bin`)).bytes(),
			);
			return signs.map((sign, i) => {
				const x = (i % ACROSS) * CELL + 8;
				const y = (Math.floor(i / ACROSS) + h * rows) * CELL + 8;
				const lines = (letters.get(sign)?.strokes ?? []).map((stroke, k) => {
					const colour = `hsl(${(k * 67) % 360} 70% 40%)`;
					const [[a, b]] = [stroke[0]!];
					return `<polyline points="${stroke.map(([u, v]) => `${u},${v}`).join(" ")}" stroke="${colour}"/><circle cx="${a}" cy="${b}" r=".03" fill="${colour}" stroke="none"/>`;
				});
				return `<g transform="translate(${x} ${y}) scale(${CELL - 16})">${lines.join("")}</g>`;
			});
		}),
	);
	const file = join(out, "words.webp");
	await sharp(
		Buffer.from(
			`<svg xmlns="http://www.w3.org/2000/svg" width="${ACROSS * CELL}" height="${rows * hands.length * CELL}"><rect width="100%" height="100%" fill="#fff"/><g fill="none" stroke-width=".035" stroke-linecap="round" stroke-linejoin="round">${parts.flat().join("")}</g></svg>`,
		),
	)
		.webp({ quality: 90 })
		.toFile(file);
	console.log(file);
}

const words = process.argv.slice(2).join("");
if (words) await pictured(words);
else for (const hand of hands) await made(hand);
