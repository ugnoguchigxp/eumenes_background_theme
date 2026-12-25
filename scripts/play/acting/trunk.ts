/** How far somebody goes from the middle of their trunk each way, clothes and all: for hands that come to lie on it. */
import { Vector3 } from "three";
import { bent, moved, type Rig } from "./people";
import type { Bones } from "./turns";
import { clamp, mix } from "./turns";

/** Corners, and the bones that hold them. */
type Held = { at: Float32Array; of: Uint8Array; hold: Uint8Array };
/** Metres from one ring to the next, and how many parts each has. */
const RING = 0.025;
const PARTS = 32;
const TURN = 2 * Math.PI;

export type Trunk = {
	/** How far before the hips' joint the middle is, and how high the lowest ring lies. */
	middle: number;
	low: number;
	/** Metres from the middle, ring by ring from below, each from straight ahead round by the left. */
	rings: readonly Float32Array[];
};
/** Of somebody as they stand; and the same with their shoulder blades, that go with their arms. */
export function trunksOf(
	rig: Rig,
	joints: Float32Array,
	stands: Bones,
	worn: readonly Held[],
): { trunk: Trunk; whole: Trunk } {
	const named = (which: RegExp) =>
		new Set(rig.names.flatMap((name, j) => (which.test(name) ? [j] : [])));
	const own = named(/hips|spine|_leg$|hem_/);
	const blades = named(/_shoulder$/);
	const hips = stands.at("hips");
	const [low, high] = [hips.y - 0.22, stands.at("neck").y];
	const empty = () =>
		Array.from(
			{ length: Math.ceil((high - low) / RING) + 1 },
			() => new Float32Array(PARTS),
		);
	const [trunk, whole] = [empty(), empty()];
	const bones = moved(rig, joints, stands.stance());
	for (const piece of worn) {
		const at = bent(piece.at, piece, bones);
		for (let v = 0; v < at.length / 3; v++) {
			const y = Math.round((at[v * 3 + 1]! - low) / RING);
			if (!trunk[y]) continue;
			let [held, more] = [0, 0];
			for (let i = v * 4; i < v * 4 + 4; i++)
				if (own.has(piece.of[i]!)) held += piece.hold[i]!;
				else if (blades.has(piece.of[i]!)) more += piece.hold[i]!;
			if (held + more < 200) continue;
			const [x, z] = [at[v * 3]!, at[v * 3 + 2]! - hips.z];
			const part = Math.round((Math.atan2(x, z) / TURN) * PARTS + PARTS);
			const far = Math.hypot(x, z);
			for (const { [y]: ring } of held < 200 ? [whole] : [trunk, whole])
				ring![part % PARTS] = Math.max(ring![part % PARTS]!, far);
		}
	}
	// (Where a mesh is coarse a part of a ring may have no corner: it is as far there as beside it.)
	for (const ring of [...trunk, ...whole])
		for (const [i, far] of ring.entries())
			if (!far)
				ring[i] = Math.max(
					ring[(i + 1) % PARTS]!,
					ring[(i + PARTS - 1) % PARTS]!,
				);
	const of = (rings: Float32Array[]) => ({ middle: hips.z, low, rings });
	return { trunk: of(trunk), whole: of(whole) };
}

/** How far it is from the middle at a height, and so many radians round from straight ahead to the left. */
export function farAt({ low, rings }: Trunk, high: number, round: number) {
	const y = clamp((high - low) / RING, 0, rings.length - 1.001);
	const part = (((round / TURN) * PARTS) % PARTS) + PARTS;
	const [j, i] = [Math.floor(y), Math.floor(part)];
	const at = (ring: Float32Array) =>
		mix(ring[i % PARTS]!, ring[(i + 1) % PARTS]!, part - i);
	return mix(at(rings[j]!), at(rings[j + 1]!), y - j);
}
/** Metres from where they stand to the front of it, wherever that is furthest from the hips up. */
export function furthestOf(trunk: Trunk) {
	const { middle, low, rings } = trunk;
	const near = [-2, -1, 0, 1, 2].map((it) => (it / PARTS) * TURN);
	return (
		middle +
		Math.max(
			...rings.flatMap((_, i) =>
				near.map((round) => farAt(trunk, low + i * RING, round)),
			),
		)
	);
}
/** Metres by which a place is in it, less than 0 where it is not. */
export function deepIn(trunk: Trunk, { x, y, z }: Vector3) {
	const { middle, low, rings } = trunk;
	if (y < low || y > low + (rings.length - 1) * RING) return -Infinity;
	const ahead = z - middle;
	return farAt(trunk, y, Math.atan2(x, ahead)) - Math.hypot(x, ahead);
}
/** The place `off` metres off it, and the way out from it there. */
export function onTrunk(
	trunk: Trunk,
	high: number,
	degrees: number,
	off: number,
) {
	const round = (degrees * Math.PI) / 180;
	const at = (round: number) => {
		const far = farAt(trunk, high, round);
		return new Vector3(
			Math.sin(round) * far,
			high,
			trunk.middle + Math.cos(round) * far,
		);
	};
	const along = at(round + 0.2).sub(at(round - 0.2));
	const out = new Vector3(-along.z, 0, along.x).normalize();
	if (out.x * Math.sin(round) + out.z * Math.cos(round) < 0) out.negate();
	return { at: at(round).addScaledVector(out, off), out };
}
