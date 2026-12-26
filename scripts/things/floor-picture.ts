/** The colours of a floor as a picture for a GLB (./file.ts): a quarter of it, if all of it is that quarter turned over. */
import sharp from "sharp";
import { seenAt } from "../../src/algorithms/floors";
import { stuffOf } from "../../src/parts/household/kinds";
import type { Part } from "../../src/things/kit/thing";

/** So many texels at the most are along its longer side, and so many metres is one of them wide. */
const MOST = 768;
const FINEST = 0.0035;

export async function floorPicture({
	surface,
	tones,
}: NonNullable<Part["laid"]>) {
	const { size, laid, plan, line } = surface;
	if (!laid && !plan && !line) return undefined;
	const folded = !laid;
	const [wide, long] = folded
		? (size.map((v) => v / 2) as [number, number])
		: size;
	const across = (metres: number) =>
		Math.max(
			4,
			Math.round(metres / Math.max(FINEST, Math.max(wide, long) / MOST)),
		);
	// (Of a plan it is one texel a knot; a line along it is the same from end to end.)
	const [nx, nz] =
		plan && folded
			? [plan.nx, plan.nz]
			: [across(wide), folded ? 4 : across(long)];
	const at = seenAt(surface);
	const colours = tones.map((name) => stuffOf(name).colour);
	const data = new Uint8Array(nx * nz * 3);
	for (let j = 0; j < nz; j++)
		for (let i = 0; i < nx; i++) {
			const [tone, light] = at(
				((i + 0.5) / nx) * wide - (folded ? 0 : wide / 2),
				((j + 0.5) / nz) * long - (folded ? 0 : long / 2),
			);
			const colour = colours[tone]!;
			for (let k = 0; k < 3; k++)
				data[(j * nx + i) * 3 + k] = Math.min(
					255,
					Math.round(colour[k]! * light ** (1 / 2.2)),
				);
		}
	const image = sharp(data, { raw: { width: nx, height: nz, channels: 3 } });
	return {
		bytes: new Uint8Array(
			await image
				.webp(
					folded ? { lossless: true, effort: 6 } : { quality: 80, effort: 6 },
				)
				.toBuffer(),
		),
		folded,
		/** Where each corner lies in it; `on` as ../../src/algorithms/floors/sheet.ts has it. */
		uv: (on: Float32Array) => {
			const out = new Float32Array(on.length / 2);
			for (let i = 0; i < on.length / 4; i++) {
				out[i * 2] = on[i * 4]! / wide + (folded ? 0 : 0.5);
				out[i * 2 + 1] = on[i * 4 + 1]! / long + (folded ? 0 : 0.5);
			}
			return out;
		},
	};
}
