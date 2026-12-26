/**
 * What things that people make are put together from: what is turned on a wheel, carried along a line, or cut out of a
 * board. As with ../works this is a box to put pieces in: `solid()` is an empty one, each piece is added to it, and
 * `meshOf` gives the shape. The things themselves are in ../../things.
 */
import type { Mesh } from "../mesh";
import type { Solid } from "./pieces";

export type { Mesh } from "../mesh";
export type { V } from "../vector";
export { drawn, type Drawn } from "./drawing";
export { line, type Way } from "./lines";
export { bordered, grown, merged, pieced } from "./outlines";
export {
	bent,
	block,
	boxed,
	plate,
	post,
	solid,
	spun,
	swept,
	type Side,
	type Solid,
	type Thick,
} from "./pieces";
export { raised, scored } from "./raised";
export {
	cornered,
	curve,
	oval,
	rounds,
	sided,
	walled,
	type Flat,
	type Outline,
	type Row,
} from "./sections";

/** All that is in the box as one shape. A piece that came to nothing is told of: the box itself takes any. */
export function meshOf({ position, normal, index }: Solid): Mesh {
	if (!index.length) throw new RangeError("there is nothing in the box");
	for (const list of [position, normal])
		if (!list.every(Number.isFinite))
			throw new RangeError("a piece has a value that is no number");
	for (let i = 0; i < normal.length; i += 3)
		if (Math.hypot(normal[i]!, normal[i + 1]!, normal[i + 2]!) < 0.5)
			throw new RangeError("a piece is so thin that it looks nowhere");
	return {
		position: Float32Array.from(position),
		normal: Float32Array.from(normal),
		index: Uint32Array.from(index),
		extra: {},
	};
}
