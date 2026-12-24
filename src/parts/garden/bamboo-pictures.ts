import { randomOf } from "../random";
import { SPRAYS } from "./bamboo";

/** Texels along a side of a spray's picture. */
export const SPRAY = 256;
/**
 * Sprays of bamboo's leaves, one picture after another. Red: how light a leaf is; green: how far across it one is, from
 * its left edge to its right; blue: how far along it; alpha: 0.5 at a leaf's edge, more within.
 */
export function sprayPictures(): Uint8Array<ArrayBuffer> {
	const data = new Uint8Array(SPRAY * SPRAY * 4 * SPRAYS);
	for (let picture = 0; picture < SPRAYS; picture++) {
		const random = randomOf(picture + 1, 461);
		// Twigs from its foot; leaves to both sides of each in turn, and one that ends it.
		const twigs = 3;
		const leaves = Array.from({ length: twigs }, (_, n) => {
			const lean = (n - 1) * (0.5 + 0.12 * random());
			const long = (n === 1 ? 0.7 : 0.6) * (0.92 + 0.16 * random());
			const many = 7 + ((picture + n) % 3);
			return Array.from({ length: many }, (_, k) => {
				const last = k === many - 1;
				const side = (k + n) % 2 ? 1 : -1;
				const up = last ? 1 : 0.16 + (0.8 * k) / many;
				const turn =
					lean +
					(last
						? 0.1 * side
						: side * (0.95 - 0.45 * (k / many) + 0.3 * (random() - 0.5)));
				return {
					x: Math.sin(lean) * long * up,
					y: Math.cos(lean) * long * up,
					c: Math.cos(turn),
					s: Math.sin(turn),
					long: 0.25 + 0.06 * random(),
					wide: 0.0185 + 0.005 * random(),
					bend: 0.09 * (random() - 0.5),
					tone: 0.3 + 0.65 * random(),
				};
			});
		}).flat();
		for (let j = 0; j < SPRAY; j++)
			for (let i = 0; i < SPRAY; i++) {
				const [px, py] = [(i + 0.5) / SPRAY - 0.5, (j + 0.5) / SPRAY];
				let [best, tone, across, along] = [-2, 0.5, 0.5, 0.5];
				for (const leaf of leaves) {
					const [dx, dy] = [px - leaf.x, py - leaf.y];
					const t = (dx * leaf.s + dy * leaf.c) / leaf.long;
					if (t < -0.05 || t > 1.05) continue;
					const off = dx * leaf.c - dy * leaf.s - leaf.bend * t * t;
					// Broadest a third of the way up, and drawn out to a point.
					const wide =
						leaf.wide *
						Math.max(0, t) ** 0.45 *
						Math.max(0, 1 - t) ** 0.85 *
						1.75;
					const inside = (wide - Math.abs(off)) * SPRAY;
					if (inside <= best) continue;
					best = inside;
					tone = leaf.tone;
					across = 0.5 + (0.5 * off) / Math.max(wide, 1e-4);
					along = t;
				}
				const o = (picture * SPRAY * SPRAY + j * SPRAY + i) * 4;
				const byte = (v: number) =>
					Math.round(255 * Math.min(1, Math.max(0, v)));
				data[o] = byte(tone);
				data[o + 1] = byte(across);
				data[o + 2] = byte(along);
				data[o + 3] = byte(0.5 + best * 0.25);
			}
	}
	return data;
}
