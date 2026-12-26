/**
 * The letters of a hand as the strokes that they are written with, packed into few bytes. An em is 1: x goes to the right
 * from where the letter begins, and y down from the top of the line. The line that Latin letters stand on is at `FOOT`.
 */

/** A place on a stroke, and how broad that is there: 1 is what is usual for the hand. */
export type Dot = readonly [x: number, y: number, broad: number];
export type Letter = {
	/** How far it is from here to where the next one begins. */
	wide: number;
	/** About as they would be written, one after the other: the order is a guess. */
	strokes: readonly (readonly Dot[])[];
};
export type Letters = ReadonlyMap<string, Letter>;

export const FOOT = 0.88;
/** Places go from -SPARE to 1 + SPARE, in so many steps. */
const SPARE = 0.14;
const STEPS = 1023;
const [WIDE, BROAD] = [200, 8];

const packed = (v: number) =>
	Math.min(
		STEPS,
		Math.max(0, Math.round(((v + SPARE) / (1 + 2 * SPARE)) * STEPS)),
	);
const placed = (v: number) => (v / STEPS) * (1 + 2 * SPARE) - SPARE;

/** Sixteen bits say how many there are. Then for each its code (16), how wide it is and how many strokes it has (8 each); then of each stroke how many places (8), and each of these: 10 bits for x, 10 for y and 4 for how broad it is. */
export function packLetters(letters: Letters): Uint8Array<ArrayBuffer> {
	const out: number[] = [letters.size & 255, letters.size >> 8];
	const byte = (what: string, v: number) => {
		if (!Number.isInteger(v) || v < 0 || v > 255)
			throw new RangeError(`${what} has no room: ${v}`);
		out.push(v);
	};
	for (const [sign, { wide, strokes }] of letters) {
		const code = sign.charCodeAt(0);
		if (sign.length > 1) throw new RangeError(`${sign} has a code too long`);
		out.push(code & 255, code >> 8);
		byte("how wide a letter is", Math.round(wide * WIDE));
		byte("how many strokes a letter has", strokes.length);
	}
	for (const { strokes } of letters.values())
		for (const stroke of strokes) {
			byte("how many places a stroke has", stroke.length);
			for (const [x, y, broad] of stroke) {
				const much = Math.min(15, Math.max(1, Math.round(broad * BROAD)));
				const all = (packed(x) << 14) | (packed(y) << 4) | much;
				out.push(all & 255, (all >> 8) & 255, all >> 16);
			}
		}
	return Uint8Array.from(out);
}

export function readLetters(bytes: Uint8Array): Letters {
	let at = 0;
	const byte = () => {
		const own = bytes[at++];
		if (own === undefined) throw new RangeError("the letters end too soon");
		return own;
	};
	const two = () => byte() | (byte() << 8);
	const heads = Array.from({ length: two() }, () => ({
		sign: String.fromCharCode(two()),
		wide: byte() / WIDE,
		many: byte(),
	}));
	return new Map(
		heads.map(({ sign, wide, many }) => [
			sign,
			{
				wide,
				strokes: Array.from({ length: many }, () =>
					Array.from({ length: byte() }, (): Dot => {
						const all = byte() | (byte() << 8) | (byte() << 16);
						return [
							placed(all >> 14),
							placed((all >> 4) & 1023),
							(all & 15) / BROAD,
						];
					}),
				),
			},
		]),
	);
}
