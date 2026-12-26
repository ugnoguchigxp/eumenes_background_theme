/**
 * Fits a ring prop (src/things/ring.ts) onto the left ring finger proximal phalanx
 * (`left_hand_ring_1`), scaling uniformly from measured finger skin radius and binding rigidly.
 */
import { Matrix4, Vector3 } from "three";
import type { Dressed } from "./dress";
import type { Model } from "./model";
import type { Rig } from "./rig";
import type { Laid } from "./worn-neck";

export function rings(model: Model, rig: Rig) {
	const fingerBone = rig.names.indexOf("left_hand_ring_1");
	const nextBone = rig.names.indexOf("left_hand_ring_2");
	const handBone = rig.names.indexOf("left_hand");
	const indexBone = rig.names.indexOf("left_hand_index_1");
	const pinkyBone = rig.names.indexOf("left_hand_pinky_1");
	const midBone = rig.names.indexOf("left_hand_middle_1");

	// Skin vertices belonging mainly to the left ring finger root.
	const nearVerts: number[] = [];
	const skinSet = new Set(model.parts.skin);
	for (const v of skinSet) {
		let w = 0;
		for (let k = 0; k < 4; k++) {
			const b = rig.of[v * 4 + k]!;
			if (b === fingerBone || b === nextBone || b === handBone)
				w += rig.hold[v * 4 + k]! / 255;
		}
		if (w > 0.6) nearVerts.push(v);
	}

	return (
		{ made }: Dressed,
		flat: Float32Array,
		all: readonly Float32Array[] = [flat],
	): Laid => {
		const joint = (j: number) => new Vector3().fromArray(made.joints, j * 3);
		const a = joint(fingerBone);
		const b = joint(nextBone);
		const origin = joint(handBone);
		const axis = b.clone().sub(a);
		const segLen = axis.length() || 0.032;
		axis.divideScalar(segLen);

		// Dorsal (back of hand) direction for stone orientation (+z of ring).
		const back = new Vector3().crossVectors(
			joint(indexBone).sub(joint(pinkyBone)),
			joint(midBone).sub(origin),
		);
		back.addScaledVector(axis, -back.dot(axis)).normalize();
		const side = new Vector3().crossVectors(axis, back).normalize();

		// Measure finger radius at 44% along the proximal phalanx (clear of webbing).
		const tAt = 0.44 * segLen;
		const radii: number[] = [];
		const rel = new Vector3();
		for (const v of nearVerts) {
			rel.fromArray(made.at, v * 3).sub(a);
			const s = rel.dot(axis);
			if (Math.abs(s - tAt) < 0.006) {
				const r = rel.addScaledVector(axis, -s).length();
				if (r > 0.003 && r < 0.016) radii.push(r);
			}
		}
		radii.sort((p, q) => p - q);
		const fingerR =
			radii.length >= 4 ? radii[Math.floor(radii.length * 0.55)]! : 0.008;

		// Measure incoming ring inner radius and vertical band midpoint from all parts.
		let minY = Infinity;
		let maxY = -Infinity;
		for (const part of all)
			for (let i = 1; i < part.length; i += 3) {
				minY = Math.min(minY, part[i]!);
				maxY = Math.max(maxY, part[i]!);
			}
		const midY = (minY + maxY) / 2;
		let innerR = Infinity;
		for (const part of all)
			for (let i = 0; i < part.length; i += 3) {
				if (Math.abs(part[i + 1]! - midY) < 0.004) {
					const r = Math.hypot(part[i]!, part[i + 2]!);
					if (r > 0.004) innerR = Math.min(innerR, r);
				}
			}
		if (!Number.isFinite(innerR)) innerR = 0.009;

		const scale = Math.min(1.5, Math.max(0.65, (fingerR + 0.0003) / innerR));
		const centre = a.clone().addScaledVector(axis, tAt);
		// Basis maps ring +x → side, +y → finger axis, +z → back of hand.
		const place = new Matrix4().makeBasis(side, axis, back).setPosition(centre);

		const many = flat.length / 3;
		const laid = new Float32Array(flat.length);
		const of = new Uint8Array(many * 4);
		const hold = new Uint8Array(many * 4);
		const p = new Vector3();
		for (let v = 0; v < many; v++) {
			p.set(
				flat[v * 3]! * scale,
				(flat[v * 3 + 1]! - midY) * scale,
				flat[v * 3 + 2]! * scale,
			).applyMatrix4(place);
			p.toArray(laid, v * 3);
			of[v * 4] = fingerBone;
			hold[v * 4] = 255;
		}
		return {
			at: laid,
			of,
			hold,
			comes: { bone: "left_hand_ring_1", at: place },
		};
	};
}
