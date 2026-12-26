/**
 * Anatomical-coordinate procedural coat & eye painter.
 *
 * Rasterizes each family's non-overlapping UV triangles ONCE into a 512x512 anatomy buffer
 * (`[s, theta, limb_t, part_id, side]`), then evaluates all 9 coat patterns purely as functions
 * of anatomical coordinates (stretch-compensated by actual body length / shoulder height ratio).
 * Asymmetric patterns (piebald, calico) work cleanly because left & right UVs never overlap.
 */
import type { SettledAnimal } from "./asked";
import type { FamilyModel } from "./model";
import { rngOf } from "./species";

export interface AnatMap {
	size: number;
	data: Float32Array; // size * size * 5: [s, theta, limb_t, part_id, side]
	mask: Uint8Array; // size * size: 1 if inside UV island
}

const anatCache = new WeakMap<FamilyModel, AnatMap>();

function baryRaster(
	map: AnatMap,
	uv: Float32Array,
	anat: Float32Array,
	tris: Uint32Array,
) {
	const S = map.size;
	for (let i = 0; i < tris.length; i += 3) {
		const i0 = tris[i]!;
		const i1 = tris[i + 1]!;
		const i2 = tris[i + 2]!;
		const ax = uv[i0 * 2]! * S;
		const ay = uv[i0 * 2 + 1]! * S;
		const bx = uv[i1 * 2]! * S;
		const by = uv[i1 * 2 + 1]! * S;
		const cx = uv[i2 * 2]! * S;
		const cy = uv[i2 * 2 + 1]! * S;
		const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
		if (Math.abs(area) < 1e-6) continue;
		const invA = 1 / area;
		const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
		const x1 = Math.min(S - 1, Math.ceil(Math.max(ax, bx, cx)));
		const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy)));
		const y1 = Math.min(S - 1, Math.ceil(Math.max(ay, by, cy)));
		for (let y = y0; y <= y1; y++) {
			for (let x = x0; x <= x1; x++) {
				const px = x + 0.5;
				const py = y + 0.5;
				const w0 = ((bx - px) * (cy - py) - (cx - px) * (by - py)) * invA;
				const w1 = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) * invA;
				const w2 = 1 - w0 - w1;
				if (w0 < -0.002 || w1 < -0.002 || w2 < -0.002) continue;
				const idx = y * S + x;
				map.mask[idx] = 1;
				const o = idx * 5;
				for (let k = 0; k < 5; k++) {
					map.data[o + k] =
						w0 * anat[i0 * 5 + k]! +
						w1 * anat[i1 * 5 + k]! +
						w2 * anat[i2 * 5 + k]!;
				}
			}
		}
	}
}

export function getAnatMap(family: FamilyModel, size = 512): AnatMap {
	const cached = anatCache.get(family);
	if (cached && cached.size === size) return cached;
	const map: AnatMap = {
		size,
		data: new Float32Array(size * size * 5),
		mask: new Uint8Array(size * size),
	};
	baryRaster(map, family.uv, family.anat, family.parts.skin);
	baryRaster(map, family.uv, family.anat, family.parts.eye);
	anatCache.set(family, map);
	return map;
}

function hexToRgb(hex: string): [number, number, number] {
	const v = Number.parseInt(hex.slice(1), 16);
	return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function mixRgb(
	a: [number, number, number],
	b: [number, number, number],
	t: number,
): [number, number, number] {
	const k = t < 0 ? 0 : t > 1 ? 1 : t;
	return [
		Math.round(a[0] + (b[0] - a[0]) * k),
		Math.round(a[1] + (b[1] - a[1]) * k),
		Math.round(a[2] + (b[2] - a[2]) * k),
	];
}

function smooth(a: number, b: number, x: number): number {
	const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
}

function hash2(x: number, y: number, seed: number): number {
	let n =
		Math.imul(x, 374761393) +
		Math.imul(y, 668265263) +
		Math.imul(seed, 1274126177);
	n = Math.imul(n ^ (n >>> 13), 1274126177);
	return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function noise2(x: number, y: number, seed: number): number {
	const ix = Math.floor(x);
	const iy = Math.floor(y);
	const fx = x - ix;
	const fy = y - iy;
	const sx = fx * fx * (3 - 2 * fx);
	const sy = fy * fy * (3 - 2 * fy);
	const a = hash2(ix, iy, seed);
	const b = hash2(ix + 1, iy, seed);
	const c = hash2(ix, iy + 1, seed);
	const d = hash2(ix + 1, iy + 1, seed);
	return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}

/** Paints a complete 512x512 sRGB ImageData texture (coat + markings + nose/hooves/ears + eyes). */
export function paintAnimalTexture(
	family: FamilyModel,
	settled: SettledAnimal,
	bodyAspect = 1.4,
	size = 512,
): Uint8ClampedArray {
	const map = getAnatMap(family, size);
	const out = new Uint8ClampedArray(size * size * 4);
	const base = hexToRgb(settled.coat.baseColour);
	const sub = hexToRgb(settled.coat.subColour);
	const acc = hexToRgb(settled.coat.accentColour);
	const eyeCol = hexToRgb(settled.look.eyeColour);
	const noseCol = hexToRgb(settled.look.noseColour);
	const hoofCol: [number, number, number] = [66, 59, 53];
	const innerEar: [number, number, number] = mixRgb(sub, [168, 128, 120], 0.42);
	const sclera: [number, number, number] = [224, 219, 209];
	const pupilCol: [number, number, number] = [34, 30, 27];
	const pattern = settled.coat.pattern;
	const seed = settled.seed + 11;
	const stretchS = Math.max(0.75, Math.min(2.2, bodyAspect / 1.4));

	// Pre-generate deterministic spots for spotted/calico/piebald
	const rand = rngOf(seed * 977 + 5);
	const spots = Array.from({ length: pattern === "spotted" ? 24 : 7 }, () => ({
		s: 0.08 + rand() * 0.62,
		th: (rand() - 0.5) * 3.8,
		side: rand() > 0.5 ? 1 : -1,
		r: pattern === "spotted" ? 0.022 + rand() * 0.018 : 0.09 + rand() * 0.11,
	}));

	for (let y = 0; y < size; y++) {
		const v = y / size;
		for (let x = 0; x < size; x++) {
			const u = x / size;
			const idx = y * size + x;
			const p = idx * 4;
			if (!map.mask[idx]) {
				out[p] = base[0];
				out[p + 1] = base[1];
				out[p + 2] = base[2];
				out[p + 3] = 255;
				continue;
			}
			const o = idx * 5;
			const s = map.data[o]!;
			const th = map.data[o + 1]!;
			const lt = map.data[o + 2]!;
			const pid = Math.round(map.data[o + 3]!);
			const side = map.data[o + 4]!;

			// Eyeball UV islands (left [0.86..0.92], right [0.93..0.99], v [0.14..0.22])
			if (pid === 8) {
				const isLeft = u < 0.925;
				const eu = isLeft ? (u - 0.86) / 0.06 : (u - 0.93) / 0.06;
				const ev = (v - 0.14) / 0.08;
				const dx = (eu - 0.5) * 2.0; // forward center is around eu = 0 or 1 seam; treat centered on texture
				const dy = (ev - 0.5) * 2.0;
				// Wrap eu around 0/1 since th=0 (+Z forward) sits at eu=0/1!
				const fx = Math.min(eu, 1 - eu) * 2.0;
				let ec = mixRgb(
					sclera,
					eyeCol,
					1 - smooth(0.52, 0.72, Math.hypot(fx, dy)),
				);
				const pShape = settled.look.pupil;
				let inPupil = 0;
				if (pShape === "vertical") {
					inPupil = 1 - smooth(0.16, 0.24, Math.hypot(fx * 2.2, dy * 0.85));
				} else if (pShape === "horizontal") {
					inPupil = 1 - smooth(0.22, 0.3, Math.hypot(fx * 0.8, dy * 2.1));
				} else {
					inPupil = 1 - smooth(0.26, 0.34, Math.hypot(fx, dy));
				}
				ec = mixRgb(ec, pupilCol, inPupil);
				// Crisp cel catchlight dot
				const hi = 1 - smooth(0.08, 0.14, Math.hypot(fx - 0.14, dy + 0.18));
				ec = mixRgb(ec, [242, 239, 233], hi * 0.92);
				out[p] = ec[0];
				out[p + 1] = ec[1];
				out[p + 2] = ec[2];
				out[p + 3] = 255;
				void dx;
				continue;
			}

			// Base coat with subtle organic fur variation & counter-shading
			const nVal = noise2(s * 14 * stretchS, th * 6, seed);
			const ventral = smooth(1.65, 2.75, Math.abs(th));
			let c = mixRgb(base, sub, ventral * (pattern === "solid" ? 0.38 : 0.72));
			c = mixRgb(c, acc, (nVal - 0.5) * 0.16);

			if (pattern === "urajiro") {
				const belly = smooth(1.25, 2.15, Math.abs(th));
				const muzzleL =
					smooth(0.89, 0.95, s) * smooth(0.55, 1.45, Math.abs(th));
				const legsL = pid >= 4 && pid <= 7 ? smooth(0.25, 0.65, lt) : 0;
				c = mixRgb(c, sub, Math.max(belly * 0.9, muzzleL * 0.88, legsL * 0.75));
			} else if (pattern === "mask") {
				const saddle =
					(1 - smooth(0.1, 0.62, Math.abs(s - 0.35))) *
					(1 - smooth(0.75, 1.45, Math.abs(th)));
				const mask =
					smooth(0.84, 0.91, s) * (1 - smooth(0.85, 1.45, Math.abs(th)));
				c = mixRgb(c, sub, smooth(1.15, 2.0, Math.abs(th)) * 0.92);
				c = mixRgb(c, acc, Math.max(saddle * 0.65, mask * 0.55));
			} else if (pattern === "tanPoints") {
				const muzzle = smooth(0.9, 0.95, s) * smooth(0.8, 1.8, Math.abs(th));
				const paws = pid >= 4 && pid <= 7 ? smooth(0.6, 0.82, lt) : 0;
				const brows =
					smooth(0.86, 0.89, s) *
					(1 - smooth(0.9, 0.93, s)) *
					(1 - smooth(0.3, 0.7, Math.abs(Math.abs(th) - 0.75)));
				c = mixRgb(c, sub, Math.max(muzzle, paws, brows * 0.9));
			} else if (pattern === "tiger") {
				// Bold transverse tiger stripes along spine->rib coordinates (stretch compensated)
				const wave = Math.sin(
					s * 34 * stretchS +
						noise2(s * 8, th * 4, seed) * 2.4 +
						Math.abs(th) * 0.65,
				);
				const stripe =
					smooth(0.42, 0.66, wave) * (1 - smooth(1.8, 2.6, Math.abs(th)));
				const limbStripe =
					pid >= 4 && pid <= 7
						? smooth(0.42, 0.68, Math.sin(lt * 22 + nVal * 1.5))
						: 0;
				const tailStripe =
					pid === 3 ? smooth(0.35, 0.62, Math.sin(lt * 24)) : 0;
				c = mixRgb(
					c,
					acc,
					Math.max(stripe * 0.92, limbStripe * 0.75, tailStripe * 0.88),
				);
			} else if (pattern === "tabby") {
				const swirl = Math.sin(
					s * 24 * stretchS + Math.cos(th * 3.2) * 1.2 + nVal * 2.2,
				);
				const mark =
					smooth(0.32, 0.6, swirl) * (1 - smooth(1.7, 2.5, Math.abs(th)));
				const dorsal =
					(1 - smooth(0.15, 0.45, Math.abs(th))) *
					(pid === 0 || pid === 1 ? 0.6 : 0);
				c = mixRgb(c, acc, Math.max(mark * 0.72, dorsal));
			} else if (pattern === "spotted") {
				// Deer fawn spots / soft organic specks on dorsal flank
				if (pid === 0 && Math.abs(th) < 1.55) {
					let hit = 0;
					for (const sp of spots) {
						const ds = (s - sp.s) * stretchS;
						const dt = (th - sp.th) * 0.14;
						const d = Math.hypot(ds, dt);
						hit = Math.max(hit, 1 - smooth(sp.r * 0.6, sp.r, d));
					}
					c = mixRgb(c, acc, hit * 0.85);
				}
			} else if (pattern === "piebald" || pattern === "calico") {
				// Asymmetric patches exploiting non-overlapping L/R UVs!
				let patchA = 0;
				let patchB = 0;
				for (let si = 0; si < spots.length; si++) {
					const sp = spots[si]!;
					if (Math.sign(side) !== Math.sign(sp.side) && sp.side !== 0) continue;
					const d = Math.hypot(
						(s - sp.s) * stretchS,
						(Math.abs(th) - 0.8) * 0.25,
					);
					const hit = 1 - smooth(sp.r * 0.8, sp.r * 1.05, d);
					if (pattern === "calico" && si % 2 === 1)
						patchB = Math.max(patchB, hit);
					else patchA = Math.max(patchA, hit);
				}
				c = mixRgb(sub, c, 0.25);
				c = mixRgb(c, base, patchA * 0.92);
				if (pattern === "calico") c = mixRgb(c, acc, patchB * 0.9);
			}

			// Anatomical parts override
			if (pid === 2) {
				// Subtle ear tip / inner ear tint
				const inner = smooth(0.15, 0.75, lt) * 0.35;
				c = mixRgb(c, innerEar, inner);
			}
			if (pid === 1 && s > 0.975) {
				// Nose pad
				c = mixRgb(c, noseCol, smooth(0.975, 0.992, s));
			}
			if (pid >= 4 && pid <= 7 && lt > 0.84) {
				const hoofMix = settled.family === "ungulate" ? 0.9 : 0.35;
				c = mixRgb(c, hoofCol, smooth(0.84, 0.92, lt) * hoofMix);
			}
			if (pid === 3 && settled.tail.kind === "tufted" && lt > 0.75) {
				c = mixRgb(c, acc, smooth(0.75, 0.92, lt));
			}

			out[p] = c[0];
			out[p + 1] = c[1];
			out[p + 2] = c[2];
			out[p + 3] = 255;
		}
	}
	return out;
}
