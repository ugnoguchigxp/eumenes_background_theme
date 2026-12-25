/** The curved ceiling between the arches of one bay. Places in it are in shares of half the bay, -1 to 1. */
import { within } from "../limits";
import { noise2 } from "../value-noise";
import { cross, scale, sub, unit, type V } from "../vector";
import { archHeight, lengths, stops } from "./arch";
import type { Made } from "./limits";
import { between, corner, Part, triangle, type Shape } from "./shape";

/** How far it is out of true there, in metres: not at all at the bay's edge, where the next one goes on. */
function roughAt({ size, rough }: Made, seed: number, x: number, z: number) {
	if (!rough) return 0;
	const [px, pz] = [(x * size[0]) / 2, (z * size[1]) / 2];
	const lumps =
		0.7 * noise2(px * 1.6, pz * 1.6, seed) +
		0.3 * noise2(px * 4.3, pz * 4.3, seed + 1);
	const edge = Math.max(Math.abs(x), Math.abs(z));
	return rough * (2 * lumps - 1) * (1 - edge ** 4);
}

/** The arches over the sides: 0 spans x and stands at the ends of z, 1 the other way round. */
type Side = 0 | 1;
/** Its height `off` along an arch from its middle, and `out` from the bay's middle towards that arch, both from 0 to 1. */
function heightAt(made: Made, side: Side, off: number, out: number) {
	const { kind, size, rise, sides } = made;
	if (kind === "barrel") return archHeight(size[0], rise, (off * size[0]) / 2);
	if (off >= 1) return 0;
	// Its courses run straight from the arch across the corners to the side's own.
	const diagonal = Math.hypot(...size);
	const from = archHeight(diagonal, rise, (off * diagonal) / 2);
	const to = archHeight(size[side], sides[side], (off * size[side]) / 2);
	return from + ((to - from) * (out - off)) / (1 - off);
}

/** Adds the web of a bay round the origin, in faces that meet in an edge. */
export function web(shape: Shape, made: Made, seed: number) {
	const { kind, size, rise, sides, steps, rough } = made;
	const shares = stops(steps);
	/** One half of what lies under an arch: `rows` of places, each as `off` and `out` above, with their stop along the arch. */
	const half = (side: Side, turn: V, rows: readonly (readonly V[])[]) => {
		const at = (off: number, out: number): V => {
			const [a, b] = [off * turn[0], out * turn[1]];
			const [x, z] = side ? [b, a] : [a, b];
			const y =
				heightAt(made, side, off, Math.abs(out)) + roughAt(made, seed, x, z);
			return [(x * size[0]) / 2, y, (z * size[1]) / 2];
		};
		/** Which way it looks, by two short steps that stay on it: along the arch and towards the bay's middle. */
		const looks = (off: number, out: number) => {
			const SHORT = 1e-4;
			const fan = kind !== "barrel";
			// (In the very middle all faces meet: it looks there as right beside it.)
			const from = fan ? Math.max(out, 0.002) : out;
			const share = fan && out ? off / out : off;
			const place = (s: number, t: number) => at(fan ? s * t : s, t);
			const here = place(share, from);
			const step = sub(
				place(share + (share > 0.5 ? -SHORT : SHORT), from),
				here,
			);
			const in_ = sub(place(share, from + (from > 0 ? -SHORT : SHORT)), here);
			const normal = unit(cross(step, in_));
			return normal[1] > 0 ? scale(normal, -1) : normal;
		};
		const along = lengths(
			size[side],
			kind === "barrel" ? rise : sides[side],
			steps,
		);
		return rows.map((row) =>
			row.map(([off, out], i) => {
				const spot = at(off, out);
				const uv = [
					spot[side ? 0 : 2],
					along[steps]! + turn[0] * along[i]!,
				] as const;
				return corner(shape, spot, looks(off, out), uv, Part.web);
			}),
		);
	};
	if (kind === "barrel") {
		// (Straight along z, it takes more than its two ends only where it is out of true: no finer than its lumps ask.)
		const long = lengths(size[0], rise, steps)[steps]! / steps;
		const pieces = rough ? Math.ceil(size[1] / Math.max(long, 0.1)) : 1;
		within("pieces of a rough barrel", pieces * steps, 1, 100_000);
		const rows = Array.from({ length: pieces + 1 }, (_, i) =>
			shares.map((off): V => [off, (2 * i) / pieces - 1, 0]),
		);
		for (const turn of [-1, 1]) between(shape, half(0, [turn, 1, 0], rows));
		return;
	}
	// From the bay's middle out to the side, each row a stop longer than the last.
	const rows = shares.map((out, i) =>
		shares.slice(0, i + 1).map((off): V => [off, out, 0]),
	);
	for (const side of [0, 1] as const)
		for (const end of [-1, 1])
			for (const turn of [-1, 1]) {
				const made = half(side, [turn, end, 0], rows);
				for (let i = 0; i < steps; i++)
					for (let k = 0; k <= i; k++) {
						const [a, c, d] = [
							made[i]![k]!,
							made[i + 1]![k]!,
							made[i + 1]![k + 1]!,
						];
						triangle(shape, a, c, d);
						if (k < i) triangle(shape, a, d, made[i]![k + 1]!);
					}
			}
}
