/** Fewer faces for a shape (./web.ts), none of them further off than one is asked for. */
import { MeshoptSimplifier } from "meshoptimizer";
import type { Mesh } from "../../src/algorithms/mesh";

export const { ready } = MeshoptSimplifier;
/** How much it counts, against a place, that a corner looks another way. */
const LOOKS = 0.04;

type Faces = Pick<Mesh, "position" | "normal" | "index">;
/** `off`: metres. `half`: it is there turned over as well, so that where it ends it has to stay. */
export function fewer(shape: Faces, off: number, half: boolean): Faces {
	const known = new Map<string, number>();
	const [position, normal]: number[][] = [[], []];
	// (Corners that are the same have to be one: else each face hangs by itself.)
	const index = Uint32Array.from(shape.index, (i) => {
		const at = [...shape.position.subarray(i * 3, i * 3 + 3)];
		const look = [...shape.normal.subarray(i * 3, i * 3 + 3)];
		const name = [...at.map((v) => v * 1e5), ...look.map((v) => v * 1e3)]
			.map((v) => Math.round(v) + 0)
			.join();
		const to = known.get(name) ?? position!.push(...at) / 3 - 1;
		if (!known.has(name)) normal!.push(...look);
		known.set(name, to);
		return to;
	});
	const [places, looks] = [
		Float32Array.from(position!),
		Float32Array.from(normal!),
	];
	const [left] = MeshoptSimplifier.simplifyWithAttributes(
		index,
		places,
		3,
		looks,
		3,
		[LOOKS, LOOKS, LOOKS],
		null,
		0,
		off,
		["ErrorAbsolute", ...(half ? (["LockBorder"] as const) : [])],
	);
	return { position: places, normal: looks, index: Uint32Array.from(left) };
}
