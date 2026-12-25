/**
 * A sword at somebody's side: it goes past their belt on the left, its near end before them and the rest of it behind.
 * It keeps its shape, and goes with their hips.
 */
import { Matrix4, Vector3 } from "three";
import type { Dressed } from "./dress";
import type { Model } from "./model";
import type { Rig } from "./rig";
import type { Laid } from "./worn-neck";

/** How high the belt is, as a part of the way from the hips to the breast. */
const HIGH = 0.3;
/** Metres over and under that within which it is looked for how far they go, clothes and all. */
const NEAR = 0.035;
/** Degrees round from the front to the left at which it goes past. */
const ROUND = 66;
/** From its near end to its far one, as they stand. */
const WAY = new Vector3(0.2, -0.46, -0.87).normalize();
/** Where the belt has it, as a part of its length from its middle to its near end. */
const HELD = 0.2;
/** Metres between it and what they wear. */
const CLEAR = 0.004;
/** What hangs beside them is not what a belt goes round. */
const ARMS = /shoulder|arm|elbow|hand|thumb|index|middle|ring|pinky/;

export function belts(_: Model, rig: Rig) {
	const bone = rig.names.indexOf("hips");
	const arms = new Set(
		rig.names.flatMap((name, i) => (ARMS.test(name) ? [i] : [])),
	);
	/**
	 * `flat`: corners of it from its middle, its near end to the left of whoever holds it before them, y through it and z
	 * across it. `all`: those of the whole of it.
	 */
	return (
		{ made, pieces }: Dressed,
		flat: Float32Array,
		all: readonly Float32Array[] = [flat],
	): Laid => {
		const joint = (name: string) =>
			new Vector3().fromArray(made.joints, rig.names.indexOf(name) * 3);
		const hips = joint("hips");
		const middle = hips.clone().lerp(joint("spine_3"), HIGH);
		const round = (ROUND * Math.PI) / 180;
		const out = new Vector3(Math.sin(round), 0, Math.cos(round));
		const at = new Vector3();
		let far = 0;
		for (const worn of [made, ...pieces])
			for (let v = 0; v < worn.at.length / 3; v++) {
				at.fromArray(worn.at, v * 3).sub(middle);
				if (Math.abs(at.y) < NEAR && !arms.has(worn.of[v * 4]!))
					far = Math.max(far, at.dot(out));
			}
		let [thick, end] = [0, 0];
		for (const part of all)
			for (let i = 0; i < part.length; i += 3) {
				end = Math.min(end, part[i]!);
				// (Of what it has round its near end only the belt's own place counts.)
				if (part[i]! < 0) thick = Math.max(thick, Math.abs(part[i + 1]!));
			}
		const [near, off] = [
			WAY.clone().negate(),
			out.clone().addScaledVector(WAY, -out.dot(WAY)).normalize(),
		];
		const place = new Matrix4()
			.makeBasis(near, off, near.clone().cross(off))
			.setPosition(
				middle
					.clone()
					.addScaledVector(out, far + thick + CLEAR)
					// (All of it is twice as long as it goes to its far end.)
					.addScaledVector(WAY, -2 * HELD * end),
			);
		const many = flat.length / 3;
		const laid = new Float32Array(flat.length);
		const [of, hold] = [new Uint8Array(many * 4), new Uint8Array(many * 4)];
		for (let v = 0; v < many; v++) {
			at.fromArray(flat, v * 3)
				.applyMatrix4(place)
				.toArray(laid, v * 3);
			[of[v * 4], hold[v * 4]] = [bone, 255];
		}
		return { at: laid, of, hold, comes: { bone: "hips", at: place } };
	};
}
