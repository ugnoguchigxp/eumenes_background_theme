/** Soft Z-axis side-profile guard: keeps random faces inside healthy human proportions without jumps. */
import type { Person } from "./asked";
import type { Model } from "./model";
import type { ShapingName } from "./sculpt";

/** C1-smooth ramp (zero value and zero slope at 0) so small dial nudges never jump. */
const over = (excess: number) =>
	excess > 0 ? (excess * excess) / (excess + 0.003) : 0;
const clamp = (x: number, lo: number, hi: number) =>
	Math.min(hi, Math.max(lo, x));

export function profileGuard(
	model: Model,
	at: Float32Array,
	p: Person,
): Partial<Record<ShapingName, number>> {
	const keep = (1 - 0.7 * p.likeness) * (0.25 + 0.75 * p.drawn);
	if (keep <= 0) return {};
	const marks = model.marks;
	const z = (name: string) => at[marks[name]! * 3 + 2]!;
	const y = (name: string) => at[marks[name]! * 3 + 1]!;
	const lipZ = Math.max(z("lip1"), z("lip2"), z("lip3"), z("lip4"));
	const noseZ = z("nosetip");
	const subZ = z("subnasale");
	const pogZ = z("pogonion");
	const browZ = z("glabella");
	const eyeZ = (z("iris_l") + z("iris_r")) / 2;
	const noseY = y("nosetip");
	const pogY = y("pogonion");
	const lipY = (y("lip1") + y("lip4")) / 2;
	// Normalize against a 125 mm reference face height so checks are invariant before headSize scaling.
	const scale = 0.125 / Math.max(0.06, y("glabella") - pogY);
	const eLineZ = pogZ + ((noseZ - pogZ) * (lipY - pogY)) / (noseY - pogY || 1);
	const eLine = (lipZ - eLineZ) * scale;
	const lipChin = (lipZ - pogZ) * scale;
	const noseProj = (noseZ - subZ) * scale;
	const eyeBrow = (eyeZ - browZ) * scale;

	const free = (name: ShapingName) =>
		Math.max(0, 1 - Math.abs(p.face[name] ?? 0) / 0.35);

	let mouthOut = 0;
	let chinOut = 0;
	let noseTipOut = 0;
	let browOut = 0;

	// Protruding snout past E-line
	if (eLine > 0.0032) {
		mouthOut -= clamp(over(eLine - 0.0032) / 0.0065, 0, 0.65);
		chinOut += clamp(over(eLine - 0.004) / 0.014, 0, 0.35);
	}
	// Concave / sunken mouth behind E-line
	if (eLine < -0.0092) {
		mouthOut += clamp(over(-0.0092 - eLine) / 0.0085, 0, 0.55);
		noseTipOut -= clamp(over(-0.01 - eLine) / 0.014, 0, 0.4);
	}
	// Weak or overly jutting chin relative to lips
	if (lipChin > 0.013) chinOut += clamp(over(lipChin - 0.013) / 0.009, 0, 0.45);
	if (lipChin < -0.0035)
		chinOut -= clamp(over(-0.0035 - lipChin) / 0.009, 0, 0.45);
	// Flat nose projection
	if (noseProj < 0.0125)
		noseTipOut += clamp(over(0.0125 - noseProj) / 0.0075, 0, 0.55);
	// Shallow eye socket / bulging eyes relative to brow ridge
	if (eyeBrow > -0.0122)
		browOut += clamp(over(eyeBrow + 0.0122) / 0.004, 0, 0.75);

	const out: Partial<Record<ShapingName, number>> = {};
	const put = (name: ShapingName, v: number) => {
		const scaled = v * keep * free(name);
		if (Math.abs(scaled) > 1e-5) out[name] = scaled;
	};
	put("mouthOut", clamp(mouthOut, -0.65, 0.55));
	put("chinOut", clamp(chinOut, -0.45, 0.55));
	put("noseTipOut", clamp(noseTipOut, -0.4, 0.55));
	put("browOut", clamp(browOut, 0, 0.75));
	return out;
}
