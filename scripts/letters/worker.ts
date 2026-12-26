/** Finds the strokes of some letters of a font, on a thread of its own. */
import type { Letter } from "../../src/algorithms/writing/letters";
import { FOOT } from "../../src/algorithms/writing/letters";
import { fontOf, inked } from "./font";
import { strokesOf, type Dot } from "./trace";

/** The dots of ink to an em, and how many round it. */
const [SIZE, SPARE] = [320, 60];
const SIDE = SIZE + 2 * SPARE;

export type Asked = { font: ArrayBuffer; codes: number[] };
/** `half`: how far it is from the middle of a stroke to its edge, in dots, before that is told as a part of what is usual. */
export type Found = {
	code: number;
	letter: Letter;
	/** How much of the ink lies further from every stroke than one is broad there, as a part of all of it. */
	missed: number;
}[];

/** How far a place is from the nearest stroke, less how broad that is there. */
function beyond(strokes: readonly (readonly Dot[])[], x: number, y: number) {
	let least = Infinity;
	for (const stroke of strokes)
		for (let i = 1; i < stroke.length; i++) {
			const [[ax, ay, a], [bx, by, b]] = [stroke[i - 1]!, stroke[i]!];
			const d = (bx - ax) ** 2 + (by - ay) ** 2;
			const t = d ? ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / d : 0;
			const s = Math.min(1, Math.max(0, t));
			const off = Math.hypot(x - ax - (bx - ax) * s, y - ay - (by - ay) * s);
			least = Math.min(least, off - (a + (b - a) * s));
		}
	return least;
}

self.onmessage = ({ data: { font: bytes, codes } }: MessageEvent<Asked>) => {
	const font = fontOf(bytes);
	const found = codes.map((code) => {
		const ink = inked(font.outlines(code), {
			side: SIDE,
			size: SIZE,
			left: SPARE,
			foot: SPARE + FOOT * SIZE,
		});
		return { code, ink, strokes: strokesOf(ink, SIDE) };
	});
	postMessage(
		found.map(({ code, ink, strokes }) => {
			let [all, off] = [0, 0];
			for (let i = 0; i < ink.length; i += 7) {
				if (!ink[i]) continue;
				all++;
				if (beyond(strokes, i % SIDE, Math.floor(i / SIDE)) > 0.012 * SIZE)
					off++;
			}
			return {
				code,
				missed: all ? off / all : 0,
				letter: {
					wide: font.wide(code),
					strokes: strokes.map((stroke) =>
						stroke.map(
							([x, y, half]) =>
								[
									(x + 0.5 - SPARE) / SIZE,
									(y + 0.5 - SPARE) / SIZE,
									half / SIZE,
								] as const,
						),
					),
				},
			};
		}) satisfies Found,
	);
};
