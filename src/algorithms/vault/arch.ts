/** The line of an arch: `span` metres wide, `rise` high. */

/**
 * How high it stands over where it springs, `x` metres off its middle. As high as half its span it is round;
 * higher, two rounds that meet in a point; lower, a round pressed flat.
 */
export function archHeight(span: number, rise: number, x: number) {
	const half = span / 2;
	const off = Math.min(Math.abs(x), half);
	if (rise <= half) return rise * Math.sqrt(1 - (off / half) ** 2);
	const r = (rise * rise + half * half) / span;
	return Math.sqrt(Math.max(0, r * r - (off + r - half) ** 2));
}
/** How steeply it falls `off` metres from its middle: without end where it springs. */
export function fallAt(span: number, rise: number, off: number) {
	const half = span / 2;
	if (off >= half) return Infinity;
	const high = archHeight(span, rise, off);
	if (rise <= half) return (rise * rise * off) / (half * half * high);
	return (off + (rise * rise + half * half) / span - half) / high;
}

/** The most that a moulding may hang under it: more, and where it springs, bent hardest there, it would run back on itself. */
export const hangs = (span: number, rise: number) =>
	Math.min(span / 4, rise < span / 2 ? (1.6 * rise * rise) / span : span);

/** Shares of half a span from the crown (0) to where it springs (1), closer together where it is steeper. */
export const stops = (steps: number) =>
	Array.from({ length: steps + 1 }, (_, i) =>
		i === steps ? 1 : Math.sin((Math.PI / 2) * (i / steps)),
	);

/** Metres along it from the crown to each of the stops. */
export function lengths(span: number, rise: number, steps: number) {
	const FINE = 16;
	const out = [0];
	let [x, y, sum] = [0, rise, 0];
	stops(steps * FINE).forEach((stop, i) => {
		const to = (span / 2) * stop;
		const high = archHeight(span, rise, to);
		sum += Math.hypot(to - x, high - y);
		[x, y] = [to, high];
		if (i && i % FINE === 0) out.push(sum);
	});
	return out;
}
