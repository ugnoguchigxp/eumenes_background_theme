/** Reads out of a TrueType font how much nearer two letters stand than the room that each keeps would have them. */

/** By how many ems the second of two drawings is moved (less than 0: nearer), by the numbers that the font has for both. */
export type Kerning = (first: number, second: number) => number;

/** What the features called `kern` of its GPOS table say; nothing, if it has none. */
export function kerningOf(bytes: ArrayBuffer): Kerning {
	const view = new DataView(bytes);
	const u16 = (at: number) => view.getUint16(at);
	const tag = (at: number) =>
		String.fromCharCode(...new Uint8Array(bytes, at, 4));
	const tables = new Map(
		Array.from({ length: u16(4) }, (_, i) => {
			const at = 12 + i * 16;
			return [tag(at), view.getUint32(at + 8)] as const;
		}),
	);
	const gpos = tables.get("GPOS");
	if (gpos === undefined) return () => 0;
	const em = u16(tables.get("head")! + 18);
	const [features, lookups] = [gpos + u16(gpos + 6), gpos + u16(gpos + 8)];
	const wanted = new Set(
		Array.from({ length: u16(features) }, (_, i) => features + 2 + i * 6)
			.filter((at) => tag(at) === "kern")
			.flatMap((at) => {
				const own = features + u16(at + 4);
				return Array.from({ length: u16(own + 2) }, (_, i) =>
					u16(own + 4 + i * 2),
				);
			}),
	);
	/** Of each lookup its tables for pairs: the first that knows the first letter has the word. */
	const all = [...wanted].map((nth) => {
		const at = lookups + u16(lookups + 2 + nth * 2);
		const kind = u16(at);
		return Array.from({ length: u16(at + 4) }, (_, i) => {
			const own = at + u16(at + 6 + i * 2);
			// (One that is too far off for 16 bits stands behind another.)
			return kind === 9 && u16(own + 2) === 2
				? own + view.getUint32(own + 4)
				: kind === 2
					? own
					: undefined;
		}).filter((own) => own !== undefined);
	});

	/** Where a glyph stands in a list of those that are meant, or -1. */
	const covered = (at: number, glyph: number) => {
		const many = u16(at + 2);
		for (let i = 0; i < many; i++) {
			if (u16(at) === 1) {
				if (u16(at + 4 + i * 2) === glyph) return i;
				continue;
			}
			const [from, to, first] = [0, 2, 4].map((k) => u16(at + 4 + i * 6 + k));
			if (glyph >= from! && glyph <= to!) return first! + glyph - from!;
		}
		return -1;
	};
	const classOf = (at: number, glyph: number) => {
		if (u16(at) === 1) {
			const nth = glyph - u16(at + 2);
			return nth >= 0 && nth < u16(at + 4) ? u16(at + 6 + nth * 2) : 0;
		}
		for (let i = 0; i < u16(at + 2); i++) {
			const own = at + 4 + i * 6;
			if (glyph >= u16(own) && glyph <= u16(own + 2)) return u16(own + 4);
		}
		return 0;
	};
	const bits = (format: number) =>
		Array.from({ length: 8 }, (_, i) => (format >> i) & 1).reduce(
			(a, b) => a + b,
			0,
		);
	/** How far the next letter is moved, by one table; `undefined` if it has nothing to say of the pair. */
	const said = (at: number, first: number, second: number) => {
		const nth = covered(at + u16(at + 2), first);
		if (nth < 0) return undefined;
		const [one, two] = [u16(at + 4), u16(at + 6)];
		const size = (bits(one) + bits(two)) * 2;
		const by = (from: number) =>
			one & 4 ? view.getInt16(from + bits(one & 3) * 2) / em : 0;
		if (u16(at) === 1) {
			const set = at + u16(at + 10 + nth * 2);
			for (let i = 0; i < u16(set); i++) {
				const own = set + 2 + i * (2 + size);
				if (u16(own) === second) return by(own + 2);
			}
			return undefined;
		}
		const own =
			classOf(at + u16(at + 8), first) * u16(at + 14) +
			classOf(at + u16(at + 10), second);
		return by(at + 16 + own * size);
	};
	return (first, second) =>
		all.reduce((sum, tables) => {
			for (const at of tables) {
				const own = said(at, first, second);
				if (own !== undefined) return sum + own;
			}
			return sum;
		}, 0);
}
