/** Fewer faces for a shape (./web.ts), none of them further off than one is asked for. */
import { MeshoptSimplifier } from "meshoptimizer";
import { hanging } from "./web-again";
import { type Faces, facesOf, skinOf } from "./web-least";

export const { ready } = MeshoptSimplifier;
/** How much it counts, against a place, that a corner looks another way. */
const LOOKS = 0.04;
/** So much of its skin has to be left of each thing in it: what is as thin as it may be off would be gone. */
const LEFT = 0.85;
/** So many times what is too thin for it is tried again, each time only half as far off. */
const AGAIN = 4;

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
	const all = {
		position: Float32Array.from(position!),
		normal: Float32Array.from(normal!),
	};
	const done: number[] = [];
	let left = hanging({ ...all, index });
	for (let i = 0; i < AGAIN && left.length; i++) {
		const [now] = MeshoptSimplifier.simplifyWithAttributes(
			Uint32Array.from(left.flatMap(({ index }) => [...index])),
			all.position,
			3,
			all.normal,
			3,
			[LOOKS, LOOKS, LOOKS],
			null,
			0,
			off / 2 ** i,
			["ErrorAbsolute", ...(half ? (["LockBorder"] as const) : [])],
		);
		const which = new Map(
			left.flatMap(({ index }, own) => [...index].map((i) => [i, own])),
		);
		const faces = Map.groupBy(facesOf(now), ([a]) => which.get(a!)!);
		left = left.filter((one, own) => {
			const index = Uint32Array.from((faces.get(own) ?? []).flat());
			const isGone = skinOf({ ...all, index }) < skinOf(one) * LEFT;
			if (!isGone) done.push(...index);
			return isGone;
		});
	}
	done.push(...left.flatMap(({ index }) => [...index]));
	return { ...all, index: Uint32Array.from(done) };
}
