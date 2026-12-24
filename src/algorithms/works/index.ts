/**
 * What people build of beams, boards, ropes, stones and tubes, and old trees. Unlike the other entries this is
 * a box to put pieces in: `works()` is an empty one, each piece is added to it, and `meshOf` gives the shape.
 */
import type { Mesh } from "../mesh";
import type { Works } from "./pieces";
import { stuffs } from "./stuffs";

export type { Mesh } from "../mesh";
/** For what takes a `chance`: with this, and a seed, a wall is the same each time. */
export { randomOf } from "../random";
export type { V } from "../vector";
export { archRing, block, courses, flag, frameAt, type Frame } from "./masonry";
export {
	beam,
	chain,
	post,
	rope,
	slab,
	tube,
	turned,
	works,
	type Of,
	type Works,
} from "./pieces";
export { stuffs, type Stuff } from "./stuffs";
export { deadTree, trunk } from "./trees";

/**
 * All that is in the box as one shape. `extra.look`: the stuff's number in `stuffs`, its shade, its seed, and how
 * far it lies open to the light; `extra.grain`: metres along its grain and across it. A piece that came to
 * nothing is told of: the box itself takes any.
 */
export function meshOf({ position, normal, look, grain, index }: Works): Mesh {
	for (const list of [position, normal, look, grain])
		if (!list.every(Number.isFinite))
			throw new RangeError("a piece has a value that is no number");
	for (let i = 0; i < position.length; i += 3) {
		const out = Math.hypot(normal[i]!, normal[i + 1]!, normal[i + 2]!);
		const stuff = stuffs[look[(i / 3) * 4]!];
		if (!stuff) throw new RangeError("a piece is of a stuff not in `stuffs`");
		if (out < 0.5)
			throw new RangeError(
				`a piece of ${stuff} is flat: it goes from a place to that same place, or is a beam along its own \`up\``,
			);
	}
	return {
		position: Float32Array.from(position),
		normal: Float32Array.from(normal),
		index: Uint32Array.from(index),
		extra: {
			look: { size: 4, data: Float32Array.from(look) },
			grain: { size: 2, data: Float32Array.from(grain) },
		},
	};
}
