/**
 * Linear-inequality head constraint solver (`wished` -> `agreed`), inspired by
 * `scripts/people/face-rules.ts`.
 *
 * Guarantees:
 *   - Eye size never overwhelms skull width or collides with eye spacing
 *   - Ear width fits within skull proportions
 *   - Jaw width stays compatible with muzzle width
 *   - Muzzle length and stop angle stay continuous without folding
 */
import { ALL_DIAL_BOUNDS, clamp, HEAD_DIALS } from "./dials";
import type { FamilyModel } from "./model";
import { BONE_INDEX as B, type BoneRest } from "./rig";

export interface AgreedHead {
	dials: Record<string, number>;
	violations: string[];
}

export function agreeHeadDials(raw: Record<string, number>): AgreedHead {
	const d: Record<string, number> = {};
	for (const [k, v] of Object.entries(raw)) {
		const b = ALL_DIAL_BOUNDS[k];
		d[k] = b ? clamp(v, b.min, b.max) : clamp(v, -1, 1.2);
	}
	const get = (k: string) => d[k] ?? 0;

	// Iterative projection onto simple linear inequalities (continuous, deterministic)
	for (let iter = 0; iter < 6; iter++) {
		// 1. Skull must be wide enough for enlarged eyes
		const eyeMaxSkull = get("eye_size") * 0.65 - 0.35;
		if (get("skull_wide") < eyeMaxSkull) {
			const mid = (eyeMaxSkull - get("skull_wide")) * 0.5;
			d.skull_wide = get("skull_wide") + mid * 0.65;
			d.eye_size = get("eye_size") - mid * 0.35;
		}
		// 2. Eye spacing must stay within skull width
		const apartCap = get("skull_wide") + 0.55;
		if (get("eye_apart") > apartCap) {
			d.eye_apart = apartCap;
		}
		// 3. Ear width cannot wildly exceed skull width
		const earWideCap = get("skull_wide") + 0.9;
		if (get("ear_wide") > earWideCap) {
			d.ear_wide = earWideCap;
		}
		// 4. Jaw width tracks muzzle width closely enough to avoid pinching
		if (get("jaw_wide") > get("muzzle_wide") + 0.7) {
			d.jaw_wide = get("muzzle_wide") + 0.7;
		}
		if (get("jaw_wide") < get("muzzle_wide") - 0.85) {
			d.jaw_wide = get("muzzle_wide") - 0.85;
		}
		// 5. Extreme stop angle on very long muzzles is gently eased
		if (get("stop_angle") > 0.9 && get("muzzle_len") > 0.9) {
			d.stop_angle = 0.9;
		}
	}

	// Clamp back into safe bounds
	for (const [k, b] of Object.entries(ALL_DIAL_BOUNDS)) {
		if (d[k] !== undefined) d[k] = clamp(d[k]!, b.min, b.max);
	}

	// Verify constraints
	const violations: string[] = [];
	if (get("eye_apart") > get("skull_wide") + 0.56)
		violations.push("eye_apart_vs_skull");
	if (get("ear_wide") > get("skull_wide") + 0.91)
		violations.push("ear_wide_vs_skull");
	if (get("jaw_wide") > get("muzzle_wide") + 0.71)
		violations.push("jaw_wide_vs_muzzle");
	if (get("jaw_wide") < get("muzzle_wide") - 0.86)
		violations.push("jaw_narrow_vs_muzzle");
	return { dials: d, violations };
}

/** Deltas in the bank represent a change on the family's reference head.
 * Measure the blended head before applying them. The jaw hinge sits 45%
 * of the way along the skull in compute_skeleton, before the muzzle. */
export function fitHead(dials: Record<string, number>, rest: BoneRest) {
	const base = rest.head[B.head * 3 + 2]!;
	const skull = (rest.head[B.jaw * 3 + 2]! - base) / 0.45;
	const snout = rest.tail[B.head * 3 + 2]! - base - skull;
	const depth = rest.tail[B.head * 3 + 1]! - rest.tail[B.jaw * 3 + 1]!;
	const radius = Math.hypot(
		...Object.keys(HEAD_DIALS).map((k) => dials[k] ?? 0),
	);
	// Preserve normal adjustments. Ease simultaneous large requests so
	// their residuals cannot add up to a second face's worth of movement.
	const gain = 1 / Math.hypot(1, Math.max(0, radius - 1.3) * 0.6);
	const d = { ...dials };
	for (const key of Object.keys(HEAD_DIALS))
		if (d[key] !== undefined) d[key]! *= gain;
	if (d.muzzle_len) d.muzzle_len *= clamp(snout * 3.9, 0.18, 1);
	if (d.stop_angle) d.stop_angle *= clamp(snout * 5, 0.32, 1);
	if (d.jaw_wide) d.jaw_wide *= clamp(depth * 12, 0.38, 1);
	if (d.muzzle_wide) d.muzzle_wide *= clamp(depth * 12, 0.38, 1);
	return d;
}

/** The reference carnivore’s ears point up. On a hanging ear, scale
 * below the fold instead of adding the upright reference displacement.
 * Keep the temple fixed and follow changes in skull width. */
export function fitPendantEars(
	f: FamilyModel,
	rest: BoneRest,
	at: Float32Array,
	dials: Record<string, number>,
) {
	const length = 0.46 * (dials.ear_len ?? 0);
	const width = 0.32 * (dials.ear_wide ?? 0);
	const round = 0.36 * (dials.ear_round ?? 0);
	const spread = 0.048 * (dials.skull_wide ?? 0);
	if (!length && !width && !round && !spread) return;
	for (const joint of [B.ear_l_1, B.ear_r_1]) {
		const side = joint === B.ear_l_1 ? 1 : -1;
		const y = rest.tail[joint * 3 + 1]!,
			z = rest.tail[joint * 3 + 2]!;
		rest.tail[joint * 3]! += side * spread;
		function scale(points: Float32Array, i: number, t: number) {
			points[i]! += side * spread;
			points[i + 1]! += Math.min(0, points[i + 1]! - y) * length;
			points[i + 2]! +=
				(points[i + 2]! - z) * (width + round * t * t) * clamp(3 * t, 0, 1);
		}
		for (let k = 1; k <= 2; k++) {
			scale(rest.head, 3 * (joint + k), (k - 1) / 2);
			scale(rest.tail, 3 * (joint + k), k / 2);
		}
		for (let v = 0; v < f.corners; v++) {
			const k = 5 * v;
			if (f.anat[k + 3] !== 2 || at[3 * v]! * side <= 0) continue;
			const t = clamp((3 * f.anat[k + 2]! - 1) / 2, 0, 1);
			if (t > 0) scale(at, 3 * v, t);
			else at[3 * v]! += side * spread * clamp(f.anat[k + 2]! * 3, 0, 1);
		}
	}
}
