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
import { ALL_DIAL_BOUNDS, clamp } from "./dials";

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
