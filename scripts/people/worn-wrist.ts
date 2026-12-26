/**
 * Fits a bracelet prop (src/things/bracelet.ts) onto the left wrist (`left_forearm_wrist`).
 * Uses bare wrist cross-section when uncovered, and expands over the sleeve cuff when covered.
 */
import { Matrix4, Vector3 } from "three";
import type { Dressed } from "./dress";
import { wrists } from "./extras-wrist";
import type { Model } from "./model";
import type { Rig } from "./rig";
import type { Laid } from "./worn-neck";

export function bracelets(model: Model, rig: Rig) {
	const readWrist = wrists(model, rig);
	const wristBone = rig.names.indexOf("left_forearm_wrist");
	const handBone = rig.names.indexOf("left_hand");

	return (
		{ made, clothes }: Dressed,
		flat: Float32Array,
		all: readonly Float32Array[] = [flat],
	): Laid => {
		const wrist = readWrist(made, clothes, 1);
		const origin = new Vector3().fromArray(made.joints, handBone * 3);
		const { way, back, side } = wrist;
		// Scan clothes directly for sleeve coverage near the wrist (extras-wrist's 0.05 m check misses wide cuffs).
		const rel = new Vector3();
		const sleevePts: [number, number][] = [];
		let minLx = Infinity;
		let maxLx = -Infinity;
		let minLz = Infinity;
		let maxLz = -Infinity;
		let sumS = 0;
		for (const piece of clothes)
			for (let v = 0; v < piece.at.length / 3; v++) {
				rel.fromArray(piece.at, v * 3).sub(origin);
				const s = rel.dot(way);
				if (s > -0.008 && s < 0.048) {
					rel.addScaledVector(way, -s);
					const r = rel.length();
					if (r < 0.11) {
						const lx = rel.dot(side);
						const lz = rel.dot(back);
						sleevePts.push([lx, lz]);
						minLx = Math.min(minLx, lx);
						maxLx = Math.max(maxLx, lx);
						minLz = Math.min(minLz, lz);
						maxLz = Math.max(maxLz, lz);
						sumS += s;
					}
				}
			}

		const hits = sleevePts.length;
		const sleeved = hits >= 8 || wrist.place === undefined;
		let rx = 0;
		let rz = 0;
		let cx = 0;
		let cz = 0;
		let along = wrist.place ?? 0.021;
		if (sleeved && hits >= 8) {
			cx = (minLx + maxLx) / 2;
			cz = (minLz + maxLz) / 2;
			let rMax = 0;
			for (const [lx, lz] of sleevePts)
				rMax = Math.max(rMax, Math.hypot(lx - cx, lz - cz));
			rx = Math.max((maxLx - minLx) / 2, rMax * 0.98);
			rz = Math.max((maxLz - minLz) / 2, rMax * 0.98);
			along = Math.max(0.018, Math.min(0.034, sumS / hits + 0.006));
		} else if (!sleeved) {
			const sec = wrist.section(along);
			const samples = 16;
			for (let k = 0; k < samples; k++) {
				const ang = (k / samples) * Math.PI * 2;
				const pt = sec(ang, 0);
				rel.copy(pt).sub(origin);
				rz = Math.max(rz, Math.abs(rel.dot(back)));
				rx = Math.max(rx, Math.abs(rel.dot(side)));
			}
		}
		if (rx < 0.018) rx = 0.028;
		if (rz < 0.015) rz = 0.024;

		let minY = Infinity;
		let maxY = -Infinity;
		let innerR = Infinity;
		for (const part of all)
			for (let i = 0; i < part.length; i += 3) {
				minY = Math.min(minY, part[i + 1]!);
				maxY = Math.max(maxY, part[i + 1]!);
				const r = Math.hypot(part[i]!, part[i + 2]!);
				if (r > 0.012) innerR = Math.min(innerR, r);
			}
		const midY = (minY + maxY) / 2;
		if (!Number.isFinite(innerR)) innerR = 0.031;

		const clear = sleeved ? 0.0055 : 0.0018;
		const maxScale = sleeved ? 3.2 : 1.85;
		const sx = Math.min(maxScale, Math.max(0.75, (rx + clear) / innerR));
		const sz = Math.min(maxScale, Math.max(0.75, (rz + clear) / innerR));
		const sy = sleeved ? Math.min(1.4, (sx + sz) / 2) : (sx + sz) / 2;

		const centre = origin
			.clone()
			.addScaledVector(way, along)
			.addScaledVector(side, cx)
			.addScaledVector(back, cz);
		// Rotate 180 deg around `way` so C-cuff openings (+z in bracelet.ts) face the inner wrist (-back).
		const place = new Matrix4()
			.makeBasis(side.clone().negate(), way, back.clone().negate())
			.setPosition(centre);

		const many = flat.length / 3;
		const laid = new Float32Array(flat.length);
		const of = new Uint8Array(many * 4);
		const hold = new Uint8Array(many * 4);
		const p = new Vector3();
		for (let v = 0; v < many; v++) {
			p.set(
				flat[v * 3]! * sx,
				(flat[v * 3 + 1]! - midY) * sy,
				flat[v * 3 + 2]! * sz,
			).applyMatrix4(place);
			p.toArray(laid, v * 3);
			of[v * 4] = wristBone;
			hold[v * 4] = 255;
		}
		return {
			at: laid,
			of,
			hold,
			comes: { bone: "left_forearm_wrist", at: place },
		};
	};
}
