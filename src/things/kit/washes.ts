/** Colours that go over into one another across a part of a thing, as they do on some marks (./marks.ts). */
import type { Mesh } from "../../algorithms/mesh";
import { type Flat, meshOf, scored } from "../../algorithms/solid";
import { clamp, mix, type V } from "../../algorithms/vector";
import type { StuffName } from "../../parts/household/kinds";

/** The colour of a stuff laid over what is there: all of it at `from` and before, and none of it at `to` and beyond. Places are [x, y], as seen from the front. */
export type Wash = { stuff: StuffName; from: Flat; to: Flat };
type Rgb = readonly [number, number, number];

/** Where corners alone have colours, one goes over into another in so many steps. */
const STEPS = 2;

/** The way that a colour goes, so long that it is 1 further along it at `to` than at `from`. */
function wayOf({ from, to }: Wash) {
	const [x, y] = [to[0] - from[0], to[1] - from[1]];
	const long = x * x + y * y;
	const way: V = [x / long, y / long, 0];
	return { way, start: from[0] * way[0] + from[1] * way[1] };
}

/** What colour there is at each place of what is of `stuff` and has others laid over it; `colourOf`: that of a stuff. */
export function colourAt(
	stuff: StuffName,
	washes: readonly Wash[],
	colourOf: (stuff: StuffName) => Rgb,
) {
	const all = washes.map((wash) => ({
		...wayOf(wash),
		colour: colourOf(wash.stuff),
	}));
	const own = colourOf(stuff);
	return (x: number, y: number) =>
		all.reduce<Rgb>((was, { way, start, colour }) => {
			const much = 1 - clamp(x * way[0] + y * way[1] - start);
			return was.map((v, k) => mix(v, colour[k]!, much)) as never as Rgb;
		}, own);
}

/** A shape cut through wherever a colour on it begins, changes or ends, so that its corners can have them. */
export function cutFor(shape: Mesh, washes: readonly Wash[]) {
	const out = {
		position: [...shape.position],
		normal: [...shape.normal],
		index: [...shape.index],
	};
	for (const { way, start } of washes.map(wayOf))
		for (let k = 0; k <= STEPS; k++) scored(out, way, start + k / STEPS);
	return meshOf(out);
}

/** The colour of each corner of a shape, three numbers a corner. */
export function coloursOf({ position }: Mesh, at: ReturnType<typeof colourAt>) {
	const out = new Float32Array(position.length);
	for (let i = 0; i < position.length; i += 3)
		out.set(at(position[i]!, position[i + 1]!), i);
	return out;
}
