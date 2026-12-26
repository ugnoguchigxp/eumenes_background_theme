/**
 * A typeface as one short text: the outlines of its signs, how much room each takes, and which of them stand nearer to
 * one another. scripts/typefaces.ts packs them (./typefaces.ts); all numbers are thousandths of an em, y up from the
 * line that the letters stand on.
 */

/** Places of an outline one after another; one that is not `on` it draws the curve between the two beside it. */
export type Dot = { x: number; y: number; on: boolean };
export type Glyph = {
	wide: number;
	/** What it looks like, in the words of an SVG path. */
	path: string;
	/** How much further off the next sign is, where that is not just as wide as this one: less than 0 is nearer. */
	apart: ReadonlyMap<string, number>;
};
export type Typeface = {
	/** How high a capital letter is, and how wide the room between two words. */
	cap: number;
	space: number;
	glyphs: ReadonlyMap<string, Glyph>;
};

/** What stands for numbers: nothing that ends a text or a page that it is written in. */
const SIGNS = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i))
	.filter((it) => !"<\\".includes(it))
	.join("");
/** So many numbers take one sign; any other two, the first of which is one of the rest. */
const SHORT = 58;
const MOST = SHORT + (SIGNS.length - SHORT) * SIGNS.length;
/** Whether places are on the outline, so many to a sign. */
const BITS = 6;
/** Room between two signs is counted in so many thousandths. */
const APART = 4;

export type Packed = {
	cap: number;
	space: number;
	glyphs: readonly {
		sign: string;
		wide: number;
		outlines: readonly (readonly Dot[])[];
		apart: readonly (readonly [next: string, by: number])[];
	}[];
};
export function packTypeface({ cap, space, glyphs }: Packed): string {
	let out = "";
	const put = (v: number) => {
		const own = v < 0 ? -2 * v - 1 : 2 * v;
		if (!Number.isInteger(own) || own >= MOST)
			throw new RangeError(`${v} has no room in a typeface`);
		const rest = own - SHORT;
		out +=
			rest < 0
				? SIGNS[own]!
				: SIGNS[SHORT + Math.floor(rest / SIGNS.length)]! +
					SIGNS[rest % SIGNS.length]!;
	};
	const places = new Map(glyphs.map(({ sign }, i) => [sign, i]));
	[cap, space, glyphs.length].forEach(put);
	out += glyphs.map(({ sign }) => sign).join("");
	/** Many signs have the same others near them, as all that end upright: whose list stands there already is only named. */
	const lists = new Map<string, number>();
	for (const [nth, { wide, outlines, apart }] of glyphs.entries()) {
		put(wide);
		put(outlines.length);
		let [x, y] = [0, 0];
		for (const dots of outlines) {
			put(dots.length);
			for (let i = 0; i < dots.length; i += BITS)
				out +=
					SIGNS[
						dots
							.slice(i, i + BITS)
							.reduce((sum, { on }, k) => sum + (on ? 2 ** k : 0), 0)
					]!;
			for (const dot of dots) {
				put(dot.x - x);
				put(dot.y - y);
				({ x, y } = dot);
			}
		}
		const near = apart
			.map(([next, by]) => [places.get(next)!, Math.round(by / APART)] as const)
			.filter(([, by]) => by)
			.toSorted(([a], [b]) => a - b);
		const same = lists.get(`${near}`);
		put(same === undefined ? near.length : same - nth);
		if (same !== undefined) continue;
		lists.set(`${near}`, nth);
		let last = 0;
		for (const [next, by] of near) {
			put(next - last);
			put(by);
			last = next;
		}
	}
	return out;
}

/** The words of an outline: straight from one place on it to the next, or by a curve. */
function pathOf(dots: readonly Dot[]) {
	const first = dots.findIndex(({ on }) => on);
	const at = (i: number) => dots[(first + i) % dots.length]!;
	const start = at(0);
	let path = `M${start.x} ${start.y}`;
	for (let i = 1; i <= dots.length; i++) {
		const [own, next] = [at(i), at(i + 1)];
		if (own.on) path += `L${own.x} ${own.y}`;
		// (Between two that are not on it there is one halfway that is.)
		else if (next.on) {
			path += `Q${own.x} ${own.y} ${next.x} ${next.y}`;
			i++;
		} else
			path += `Q${own.x} ${own.y} ${(own.x + next.x) / 2} ${(own.y + next.y) / 2}`;
	}
	return `${path}z`;
}

export function readTypeface(text: string): Typeface {
	let at = 0;
	const sign = () => {
		const own = SIGNS.indexOf(text[at++] ?? " ");
		if (own < 0) throw new RangeError("a typeface ends too soon");
		return own;
	};
	const next = () => {
		const first = sign();
		const own =
			first < SHORT ? first : SHORT + (first - SHORT) * SIGNS.length + sign();
		return own % 2 ? -(own + 1) / 2 : own / 2;
	};
	const [cap, space, many] = [next(), next(), next()];
	const names = text.slice(at, (at += many));
	const glyphs: [string, Glyph][] = [];
	for (const name of names) {
		const wide = next();
		let [x, y] = [0, 0];
		const outlines = Array.from({ length: next() }, () => {
			const dots = next();
			const bits = Array.from({ length: Math.ceil(dots / BITS) }, sign);
			return Array.from({ length: dots }, (_, i): Dot => {
				x += next();
				y += next();
				return {
					x,
					y,
					on: Boolean((bits[Math.floor(i / BITS)]! >> (i % BITS)) & 1),
				};
			});
		});
		const near = next();
		let last = 0;
		const apart =
			near < 0
				? glyphs[glyphs.length + near]![1].apart
				: new Map(
						Array.from({ length: near }, () => {
							last += next();
							return [names[last]!, next() * APART] as const;
						}),
					);
		glyphs.push([name, { wide, path: outlines.map(pathOf).join(""), apart }]);
	}
	return { cap, space, glyphs: new Map(glyphs) };
}
