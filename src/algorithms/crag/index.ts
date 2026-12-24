/**
 * Bare rock too big to lie about: walls, stacks, arches, columns. As with ../works this is a box to put pieces in:
 * `crag()` is an empty one, each piece is added to it, and `meshOf` gives the shape. A piece may take longer
 * than one picture has time for, so all but `columns` are made bit by bit: `whole` does all of one at once.
 */
import type { Mesh } from "../mesh";
import type { Crag } from "./shape";

export type { Mesh } from "../mesh";
export type { V } from "../vector";
export {
	columns,
	crag,
	limb,
	stack,
	wall,
	whole,
	type Breaks,
	type Columns,
	type Crag,
	type Foot,
} from "./shape";

/**
 * All that is in the box as one shape. `extra.open`: how much light finds its way to each corner, 0 to 1, less in a
 * crack; `extra.shade`: how light it is, about 1; `extra.seed`: a number that its marks may be drawn from.
 */
export function meshOf({ position, normal, rock, index, wrong }: Crag): Mesh {
	if (wrong) throw new RangeError(wrong);
	for (const list of [position, normal, rock])
		if (!list.every(Number.isFinite))
			throw new RangeError("a piece has a value that is no number");
	const known = (at: 1 | 2 | 3) => ({
		size: 1 as const,
		data: Float32Array.from(
			{ length: rock.length / 4 },
			(_, i) => rock[i * 4 + at]!,
		),
	});
	return {
		position: Float32Array.from(position),
		normal: Float32Array.from(normal),
		index: Uint32Array.from(index),
		extra: { shade: known(1), seed: known(2), open: known(3) },
	};
}
