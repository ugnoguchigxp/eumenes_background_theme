/** Reads the letters out of a TrueType font, as outlines, and fills them with ink. */
import { kerningOf } from "./kerning";

export type Point = { x: number; y: number; on: boolean };
export type Font = {
	/** The letter of a code, if the font has one. */
	has(code: number): boolean;
	/** How wide it is with the room that it keeps, in ems. */
	wide(code: number): number;
	/** How much further off the second of two is than that, in ems: less than 0, if it is nearer. */
	apart(first: number, second: number): number;
	/** Its outlines, one after the other, in ems: x to the right and y up from the line that it stands on. */
	outlines(code: number): Point[][];
};

export function fontOf(bytes: ArrayBuffer): Font {
	const view = new DataView(bytes);
	const tables = new Map<string, number>();
	for (let i = 0; i < view.getUint16(4); i++) {
		const at = 12 + i * 16;
		const name = String.fromCharCode(...new Uint8Array(bytes, at, 4));
		tables.set(name, view.getUint32(at + 8));
	}
	const table = (name: string) => {
		const at = tables.get(name);
		if (at === undefined) throw new Error(`the font has no ${name}`);
		return at;
	};
	const [head, glyf, loca, hmtx] = ["head", "glyf", "loca", "hmtx"].map(
		table,
	) as [number, number, number, number];
	const em = view.getUint16(head + 18);
	const long = view.getInt16(head + 50) === 1;
	const widths = view.getUint16(table("hhea") + 34);
	const numbers = numbersOf(view, table("cmap"));
	const kerning = kerningOf(bytes);
	const placeOf = (glyph: number) =>
		glyf +
		(long
			? view.getUint32(loca + glyph * 4)
			: view.getUint16(loca + glyph * 2) * 2);

	/** The outlines of one drawing: of others, if it is put together from them. */
	function drawn(glyph: number): Point[][] {
		let at = placeOf(glyph);
		if (placeOf(glyph + 1) === at) return [];
		const count = view.getInt16(at);
		at += 10;
		return count < 0 ? together(at) : alone(at, count);
	}
	function alone(from: number, count: number): Point[][] {
		let at = from;
		const ends = Array.from({ length: count }, (_, i) =>
			view.getUint16(at + i * 2),
		);
		at += count * 2;
		at += 2 + view.getUint16(at);
		const many = ends.at(-1)! + 1;
		const flags: number[] = [];
		while (flags.length < many) {
			const flag = view.getUint8(at++);
			flags.push(flag);
			if (flag & 8)
				for (let again = view.getUint8(at++); again > 0; again--)
					flags.push(flag);
		}
		const along = (short: number, same: number) => {
			let now = 0;
			return flags.map((flag) => {
				if (flag & short) now += view.getUint8(at++) * (flag & same ? 1 : -1);
				else if (!(flag & same)) {
					now += view.getInt16(at);
					at += 2;
				}
				return now;
			});
		};
		const [xs, ys] = [along(2, 16), along(4, 32)];
		return ends.map((end, i) => {
			const first = i ? ends[i - 1]! + 1 : 0;
			return flags.slice(first, end + 1).map((flag, k) => ({
				x: xs[first + k]! / em,
				y: ys[first + k]! / em,
				on: Boolean(flag & 1),
			}));
		});
	}
	function together(from: number): Point[][] {
		const all: Point[][] = [];
		for (let at = from, more = true; more;) {
			const [flags, glyph] = [view.getUint16(at), view.getUint16(at + 2)];
			at += 4;
			const wide = flags & 1;
			const [dx, dy] = wide
				? [view.getInt16(at), view.getInt16(at + 2)]
				: [view.getInt8(at), view.getInt8(at + 1)];
			at += wide ? 4 : 2;
			const part = () => {
				at += 2;
				return view.getInt16(at - 2) / 16384;
			};
			let [a, b, c, d] = [1, 0, 0, 1];
			if (flags & 8) a = d = part();
			else if (flags & 64) [a, d] = [part(), part()];
			else if (flags & 128) [a, b, c, d] = [part(), part(), part(), part()];
			for (const outline of drawn(glyph))
				all.push(
					outline.map(({ x, y, on }) => ({
						x: a * x + c * y + dx / em,
						y: b * x + d * y + dy / em,
						on,
					})),
				);
			more = Boolean(flags & 32);
		}
		return all;
	}
	return {
		has: (code) => numbers(code) > 0,
		wide: (code) =>
			view.getUint16(hmtx + Math.min(numbers(code), widths - 1) * 4) / em,
		apart: (first, second) => kerning(numbers(first), numbers(second)),
		outlines: (code) => drawn(numbers(code)),
	};
}

/** The number that a font has for the drawing of a code; 0, if none. */
function numbersOf(view: DataView, cmap: number): (code: number) => number {
	for (let i = 0; i < view.getUint16(cmap + 2); i++) {
		const at = cmap + view.getUint32(cmap + 4 + i * 8 + 4);
		if (view.getUint16(at) !== 4) continue;
		const twice = view.getUint16(at + 6);
		const [ends, starts] = [at + 14, at + 16 + twice];
		const [deltas, offsets] = [starts + twice, starts + twice * 2];
		return (code) => {
			for (let k = 0; k < twice; k += 2) {
				if (code > view.getUint16(ends + k)) continue;
				const start = view.getUint16(starts + k);
				if (code < start) return 0;
				const [delta, offset] = [
					view.getUint16(deltas + k),
					view.getUint16(offsets + k),
				];
				if (!offset) return (code + delta) & 0xffff;
				const own = view.getUint16(offsets + k + offset + (code - start) * 2);
				return own && (own + delta) & 0xffff;
			}
			return 0;
		};
	}
	throw new Error("the font does not say which letters it has");
}

/** Where a letter has ink, `side` by `side`: `size` of these to an em, its left end at `left` and its foot at `foot`. */
export function inked(
	outlines: readonly (readonly Point[])[],
	{
		side,
		size,
		left,
		foot,
	}: { side: number; size: number; left: number; foot: number },
): Uint8Array {
	/** By row: where outlines go through its middle, and which way. */
	const through: [number, number][][] = Array.from({ length: side }, () => []);
	const edge = (ax: number, ay: number, bx: number, by: number) => {
		const [way, low, high] = ay < by ? [1, ay, by] : [-1, by, ay];
		for (
			let row = Math.max(0, Math.ceil(low - 0.5));
			row < side && row + 0.5 < high;
			row++
		)
			through[row]!.push([
				ax + ((bx - ax) * (row + 0.5 - ay)) / (by - ay),
				way!,
			]);
	};
	for (const outline of outlines) {
		const all = outline.flatMap((p, i) => {
			const next = outline[(i + 1) % outline.length]!;
			const between = {
				x: (p.x + next.x) / 2,
				y: (p.y + next.y) / 2,
				on: true,
			};
			return p.on || next.on ? [p] : [p, between];
		});
		const first = all.findIndex(({ on }) => on);
		if (first < 0) continue;
		const at = (i: number) => {
			const { x, y, on } = all[(first + i) % all.length]!;
			return { x: left + x * size, y: foot - y * size, on };
		};
		for (let i = 0; i < all.length;) {
			const [a, b] = [at(i), at(i + 1)];
			if (b.on) {
				edge(a.x, a.y, b.x, b.y);
				i++;
				continue;
			}
			const c = at(i + 2);
			let [x, y] = [a.x, a.y];
			for (let k = 1; k <= 8; k++) {
				const [t, s] = [k / 8, 1 - k / 8];
				const [u, v] = [
					s * s * a.x + 2 * s * t * b.x + t * t * c.x,
					s * s * a.y + 2 * s * t * b.y + t * t * c.y,
				];
				edge(x, y, u, v);
				[x, y] = [u, v];
			}
			i += 2;
		}
	}
	const ink = new Uint8Array(side * side);
	for (const [row, places] of through.entries()) {
		places.sort(([a], [b]) => a - b);
		let inside = 0;
		for (const [i, [x, way]] of places.entries()) {
			inside += way;
			const next = places[i + 1];
			if (!inside || !next) continue;
			const [from, to] = [Math.ceil(x - 0.5), Math.ceil(next[0] - 0.5)];
			ink.fill(
				1,
				row * side + Math.max(0, from),
				row * side + Math.min(side, to),
			);
		}
	}
	return ink;
}
