/** Stone vaults, a bay at a time, and the arches that they stand on. */
import type { Mesh } from "../mesh";
import { Part, meshOf, shape } from "./shape";
import type { Arch, Vault } from "./kinds";
import { behind, whole, wholeArch } from "./limits";
import { boss, drawn } from "./ribs";
import { web } from "./web";

export type { Mesh } from "../mesh";
export { archHeight } from "./arch";
export type { Arch, Vault } from "./kinds";
export type { Moulding, Rib } from "./ribs";

/**
 * One bay round the origin, as it is seen from below: it springs at the height 0. `uv`: metres along the courses
 * of its stones, and across them, up from where it springs. `extra.part`: 0 the web, 1 a rib across the corners,
 * 3 the stone in the middle.
 */
export function vault(values: Vault, seed: number): Mesh {
	const made = whole(values, seed);
	const out = shape();
	web(out, made, seed);
	if (made.kind === "ribbed") {
		const { size, rise, sides, ribs, steps, rough } = made;
		const span = Math.hypot(...size);
		// (The narrower the corner, and the higher a side stands over the rib, the farther back the web lies beside it.)
		const lean =
			Math.max(size[0] / size[1], size[1] / size[0]) *
			Math.max(1, sides[0] / rise, sides[1] / rise);
		for (const turn of [-1, 1])
			drawn(out, [size[0] / span, (turn * size[1]) / span], {
				...ribs,
				span,
				rise,
				steps,
				back: behind(ribs.wide, lean) + rough,
				part: Part.diagonal,
			});
		if (made.boss) boss(out, rise, made.boss, ribs.deep * 1.15);
	}
	return meshOf(out);
}

/** An arch over the origin that spans x and springs at the height 0. `uv` as for a vault; `extra.part` is 2. */
export function arch(values: Arch): Mesh {
	const made = wholeArch(values);
	const out = shape();
	drawn(out, [1, 0], { ...made, part: Part.arch });
	return meshOf(out);
}
