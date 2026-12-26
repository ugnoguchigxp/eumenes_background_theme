import { Vector4 } from "three";
import type { Person } from "./asked";
import { rimsOf } from "./eye-drawn";
import { browed, mouthOf } from "./face-lines";
import { measureFace } from "./fit";
import { bodyRings } from "./measures";
import type { Model } from "./model";
import type { Made } from "./person";
import type { Axis } from "./portrait-card";

export type Vector = Record<Axis, number>;
export function portraitMeasures(model: Model) {
	const rings = bodyRings(model);
	const lids = rimsOf(model);
	const brow = Array.from({ length: 9 }, () => new Vector4());
	return (p: Person, m: Made): Vector => {
		const z = measureFace(model, m.at);
		const width = z.cheekboneWidth!;
		const { sizes: s, half } = m.drawing;
		const mm = 2000 * half;
		const body = (name: string) => Math.log(rings[name]!(m.at, m.joints));
		const mouth = mouthOf(p, m.drawing);
		browed(brow, p, m.drawing);
		// Sample the actual lid edges. Equal slopes can have visibly different arches.
		const opening = (i: number) =>
			lids.reduce(
				(sum, r) => sum + m.at[3 * r.up[i]! + 1]! - m.at[3 * r.low[i]! + 1]!,
				0,
			) / lids.length;
		const centre = opening(6);
		return {
			length: s.chinAt / 2,
			jaw: (s.jawHalf + z.jawWidth! / width) / 2,
			cheek: z.cheekFullness! / width,
			chinLength: z.chinLength! / width,
			chinProjection: z.chinForward! / width,
			forehead: z.foreheadHeight! / width,
			tilt: z.eyeSlant! / z.eyeWidth!,
			opening: z.eyeOpening! / z.eyeWidth!,
			eyeWidth: z.eyeWidth! / width,
			spacing: z.eyeSpacing! / width,
			depth: z.eyeDepth! / width,
			lidPeak: (opening(9) - opening(3)) / Math.max(0.001, centre),
			browGap: (brow[4]!.y - (s.eyeTall * mm) / 4) / mm,
			browWeight: (2 * brow[4]!.z) / mm,
			browSlope: (brow[8]!.y - brow[0]!.y) / (brow[8]!.x - brow[0]!.x),
			arch: (brow[4]!.y - (brow[0]!.y + brow[8]!.y) / 2) / mm,
			noseLength: (s.noseAt / 2 + z.noseLength! / width) / 2,
			noseWidth: (s.noseHalf + z.noseWidth! / width) / 2,
			noseBridge: z.noseBridge! / width,
			projection: z.noseForward! / width,
			noseTip: z.noseUpturn! / width,
			noseToMouth: (s.mouthAt - s.noseAt) / 2,
			mouthWidth: (2 * mouth.wide) / mm,
			upperLip: mouth.upper / mm,
			lowerLip: mouth.lower / mm,
			corners: mouth.rise / mm,
			earSize: z.earLength! / width,
			earSpread: z.earSpread! / width,
			height: body("height"),
			shoulders: body("shoulderWidth"),
			chest: body("chestDepth"),
			waist: body("waistWidth"),
			arms: body("armThickness"),
			neck: body("neckThickness"),
			hips: body("hipWidth"),
			thighs: body("thigh"),
		};
	};
}
