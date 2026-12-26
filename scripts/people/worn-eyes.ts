/**
 * Fits an eyewear prop (glasses or sunglasses from src/things/eyewear.ts) onto a person's face.
 * Scales uniformly to clear the temples and eyes, seats the front plane ahead of eyelashes/brows,
 * and binds rigidly to the `head` bone.
 */
import { Matrix4, Vector3 } from "three";
import type { Dressed } from "./dress";
import { smooth } from "./extras-mesh";
import type { Model } from "./model";
import type { Rig } from "./rig";
import type { Laid } from "./worn-neck";

export function spectacles(model: Model, rig: Rig) {
	const bone = rig.names.indexOf("head");
	const { marks, at: rest, zones } = model;
	const frontCorners: number[] = [];
	const sideCorners: number[] = [];
	for (let v = 0; v < model.head; v++) {
		if (zones[v * 3 + 1]! < 100) {
			sideCorners.push(v);
			if (rest[v * 3 + 2]! > 0.055) frontCorners.push(v);
		}
	}

	return (
		{ made }: Dressed,
		flat: Float32Array,
		all: readonly Float32Array[] = [flat],
	): Laid => {
		const mark = (name: string) =>
			new Vector3().fromArray(made.at, marks[name]! * 3);
		const irisL = mark("iris_l");
		const irisR = mark("iris_r");
		const earL = mark("earroot_l");
		const earR = mark("earroot_r");
		const midX = (irisL.x + irisR.x) / 2;
		const eyeY = (irisL.y + irisR.y) / 2 - 0.002;
		const eyeSpread = Math.max(0.031, Math.abs(irisL.x - irisR.x) / 2);
		const earHalfW = Math.max(Math.abs(earL.x), Math.abs(earR.x));
		const earTopY = (earL.y + earR.y) / 2 + 0.02;

		// Measure incoming eyewear orientation & bounds across all parts.
		// (`heldOf()` rotates props by π around Y, so the dense front lens plane may sit at -z.)
		let minZ = Infinity;
		let maxZ = -Infinity;
		let maxAbsX = 0;
		for (const part of all)
			for (let i = 0; i < part.length; i += 3) {
				maxAbsX = Math.max(maxAbsX, Math.abs(part[i]!));
				minZ = Math.min(minZ, part[i + 2]!);
				maxZ = Math.max(maxZ, part[i + 2]!);
			}
		let nearMin = 0;
		let nearMax = 0;
		for (const part of all)
			for (let i = 0; i < part.length; i += 3) {
				if (part[i + 2]! < minZ + 0.02) nearMin++;
				if (part[i + 2]! > maxZ - 0.02) nearMax++;
			}
		const flip = nearMin > nearMax;
		if (flip) {
			const oldMin = minZ;
			minZ = -maxZ;
			maxZ = -oldMin;
		}
		// Measure vertical midpoint of the front lens plane.
		let frontMinY = Infinity;
		let frontMaxY = -Infinity;
		for (const part of all)
			for (let i = 0; i < part.length; i += 3) {
				const pz = flip ? -part[i + 2]! : part[i + 2]!;
				if (pz > maxZ - 0.015) {
					frontMinY = Math.min(frontMinY, part[i + 1]!);
					frontMaxY = Math.max(frontMaxY, part[i + 1]!);
				}
			}
		const lensY = frontMinY < frontMaxY ? (frontMinY + frontMaxY) / 2 : 0.025;

		const targetHalfW = Math.max(earHalfW + 0.005, eyeSpread + 0.036);
		const scale = Math.min(
			1.22,
			Math.max(0.84, targetHalfW / (maxAbsX || 0.07)),
		);

		// Find forward clearance in front of the eyes, brow, and nose bridge flanks.
		const lensHalfSpan = targetHalfW;
		const lensHalfH = ((frontMaxY - frontMinY) / 2) * scale + 0.006;
		let zFront = mark("bridge").z + 0.006;
		for (const v of frontCorners) {
			const x = made.at[v * 3]!;
			const y = made.at[v * 3 + 1]!;
			const z = made.at[v * 3 + 2]!;
			if (
				Math.abs(x - midX) <= lensHalfSpan &&
				Math.abs(y - eyeY) <= lensHalfH
			) {
				// Allow lower inner bridge flanks slightly behind the rim front.
				const noseZone =
					Math.abs(x - midX) < eyeSpread * 0.45 && y < eyeY - 0.004;
				if (!noseZone) zFront = Math.max(zFront, z);
			}
		}
		zFront += 0.004;

		const widthAt = (y: number, z: number, g: number) => {
			let out = 0;
			for (const v of sideCorners)
				if (
					Math.abs(made.at[v * 3 + 1]! - y) < 0.01 &&
					Math.abs(made.at[v * 3 + 2]! - z) < 0.01
				)
					out = Math.max(out, made.at[v * 3]! * g);
			return out;
		};

		const many = flat.length / 3;
		const laid = new Float32Array(flat.length);
		const of = new Uint8Array(many * 4);
		const hold = new Uint8Array(many * 4);
		const depthSpan = Math.max(0.06, maxZ - minZ);
		for (let v = 0; v < many; v++) {
			const x = flip ? -flat[v * 3]! : flat[v * 3]!;
			const y = flat[v * 3 + 1]!;
			const z = flip ? -flat[v * 3 + 2]! : flat[v * 3 + 2]!;
			const tz = smooth(maxZ - 0.012, maxZ - depthSpan * 0.72, z);
			const g = x >= 0 ? 1 : -1;
			const wy = eyeY + (y - lensY) * scale + tz * (earTopY - eyeY) * 0.15;
			const wz = zFront + (z - maxZ) * scale;
			let wx = midX + x * scale;
			if (tz > 0.05 && Math.abs(x) > maxAbsX * 0.65) {
				const need = widthAt(wy, wz, g) + 0.0035;
				if (wx * g < need) wx = g * need;
			}
			laid[v * 3] = wx;
			laid[v * 3 + 1] = wy;
			laid[v * 3 + 2] = wz;
			of[v * 4] = bone;
			hold[v * 4] = 255;
		}
		const place = new Matrix4().makeTranslation(
			midX,
			eyeY - lensY * scale,
			zFront - maxZ * scale,
		);
		return { at: laid, of, hold, comes: { bone: "head", at: place } };
	};
}
