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
	face: Float32Array; // orbital coordinates in the common rest mesh
	mask: Uint8Array; // size * size: 1 if inside UV island
}

const anatCache = new WeakMap<FamilyModel, AnatMap>();

function baryRaster(
	map: AnatMap,
	uv: Float32Array,
	anat: Float32Array,
	tris: Uint32Array,
	family: FamilyModel,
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
				if (anat[i0 * 5 + 3] === 1) {
					const pos = family.at,
						eye = family.parts.eye[0]! * 3;
					const ex = pos[eye]!;
					for (let j = 0; j < 3; j++) {
						const q =
							w0 * pos[i0 * 3 + j]! +
							w1 * pos[i1 * 3 + j]! +
							w2 * pos[i2 * 3 + j]!;
						map.face[3 * idx + j] =
							(j === 0 ? Math.abs(q) : q - pos[eye + j]!) / ex;
					}
				}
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
		face: new Float32Array(size * size * 3),
	};
	baryRaster(map, family.uv, family.anat, family.parts.skin, family);
	baryRaster(map, family.uv, family.anat, family.parts.eye, family);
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

	const hoofCol: [number, number, number] = [66, 59, 53];
	const innerEar = mixRgb(sub, [172, 118, 103], 0.7);
	const down = mixRgb(sub, [254, 244, 221], 0.52);
	const shadow = mixRgb(acc, [75, 49, 35], 0.38);
	const pupilCol: [number, number, number] = [34, 30, 27];
	const pattern = settled.coat.pattern;
	const seed = settled.seed + 11;
	const long = settled.coat.kind === "long";
	const pendant =
		settled.ears.kind === "lopShort" || settled.ears.kind === "lopLong";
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
		for (let x = 0; x < size; x++) {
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

			// Cornea UVs carry lid-local coordinates and normalized radius.
			if (pid === 8) {
				const fx = s,
					dy = th,
					r = lt;
				const cat = settled.look.pupil === "vertical";
				const horizontal = settled.look.pupil === "horizontal";
				const iris = Math.hypot(fx * 1.05, dy * 0.76);
				const pupil = horizontal
					? Math.hypot(fx, dy * 2.6)
					: Math.hypot(fx * (cat ? 2.05 : 1.1), dy * 0.8);
				const ink: [number, number, number] = [40, 31, 29];
				const glow = mixRgb(
					eyeCol,
					[228, 192, 125],
					(cat ? 0.52 : 0.31) * smooth(0.18, -0.68, dy),
				);
				const amber = mixRgb(
					glow,
					[251, 215, 158],
					0.33 * smooth(-0.05, -0.45, dy),
				);
				let ec = mixRgb(
					amber,
					ink,
					Math.max(smooth(0.57, 0.89, iris), smooth(0, 0.68, dy) * 0.73),
				);
				ec = mixRgb(ec, pupilCol, 1 - smooth(0.51, 0.57, pupil));
				ec = mixRgb(ec, ink, smooth(0.7, 0.86, r + dy * 0.09));
				const hi = Math.hypot(fx + side * 0.24, dy - 0.23);
				const secondary = Math.hypot(fx - side * 0.24, dy + 0.31);
				ec = mixRgb(
					ec,
					[255, 249, 236],
					Math.max(
						1 - smooth(0.102, 0.156, hi),
						0.72 * (1 - smooth(0.046, 0.09, secondary)),
					),
				);
				out[p] = ec[0];
				out[p + 1] = ec[1];
				out[p + 2] = ec[2];
				out[p + 3] = 255;
				continue;
			}

			// Base coat with subtle organic fur variation & counter-shading (continuous absTh!)
			const absTh = Math.abs(th);
			const nVal = noise2(s * 14 * stretchS, absTh * 6, seed);
			// Directional strokes flow towards the haunch and under the jaw.
			// Jitter the boundaries, not every texel of the base colour.
			const grain =
				noise2(s * 87, absTh * 54 - 121 * s, seed + 3) -
				0.5 +
				0.55 * (noise2(s * 143, absTh * 107 - 230 * s, seed + 5) - 0.5);
			const edgeTh = absTh + grain * 0.19;
			const ventral = smooth(1.65, 2.75, absTh);
			let c = mixRgb(base, sub, ventral * (pattern === "solid" ? 0.38 : 0.72));
			c = mixRgb(c, acc, (nVal - 0.5) * 0.14);

			if (pattern === "urajiro") {
				const belly = smooth(1.75, 2.17, edgeTh);
				const collar = smooth(0.57, 0.71, s) * smooth(0.896, 0.822, s);
				const bib =
					smooth(1.58, 1.84, edgeTh + 0.19 * Math.sin((s - 0.745) * 92)) *
					collar;
				const legs = pid >= 4 && pid <= 7;
				const socks = legs
					? smooth(0.34, 0.68, lt + 0.068 * grain - 0.071 * Math.cos(th))
					: 0;
				// From the outside of the curl a cream stripe turns over
				// the back and blends into a warm, darker inner curve.
				const brush = pid === 3 && settled.tail.kind === "curled";
				const turn = brush
					? smooth(1.58, 2.04, edgeTh + 0.58 * Math.sin(5 * lt - 1.18)) *
						smooth(0.1, 0.43, lt)
					: 0;
				const cheek = smooth(0.832, 0.908, s) * smooth(1.34, 1.6, edgeTh);
				c = mixRgb(
					c,
					down,
					Math.max(belly * 0.89, bib, cheek, socks * 0.89, turn),
				);
				if (pid < 2) {
					const fold = s + 0.024 * (absTh - 2.08) + 0.004 * grain;
					const shade = Math.max(
						smooth(0.019, 0.0, Math.abs(fold - 0.792)),
						smooth(0.015, 0, Math.abs(fold - 0.741)) * 0.8,
					);
					const edge = smooth(0.8, 1.72, absTh) * smooth(3.09, 2.49, absTh);
					c = mixRgb(c, shadow, shade * edge * 0.36);
				}
			} else if (pattern === "mask") {
				const saddle =
					(1 - smooth(0.1, 0.62, Math.abs(s - 0.35))) *
					(1 - smooth(0.75, 1.45, absTh));
				const mask = smooth(0.84, 0.91, s) * (1 - smooth(0.85, 1.45, absTh));
				c = mixRgb(c, sub, smooth(1.15, 2.0, absTh) * 0.92);
				c = mixRgb(c, acc, Math.max(saddle * 0.65, mask * 0.55));
			} else if (pattern === "tanPoints") {
				const muzzle = smooth(0.9, 0.95, s) * smooth(0.8, 1.8, absTh);
				const paws = pid >= 4 && pid <= 7 ? smooth(0.6, 0.82, lt) : 0;
				const brows =
					smooth(0.86, 0.89, s) *
					(1 - smooth(0.9, 0.93, s)) *
					(1 - smooth(0.3, 0.7, Math.abs(absTh - 0.75)));
				c = mixRgb(c, sub, Math.max(muzzle, paws, brows * 0.9));
			} else if (pattern === "tiger") {
				// Bold transverse tiger stripes along spine->rib coordinates (stretch compensated)
				const wave = Math.sin(
					s * 34 * stretchS +
						noise2(s * 8, absTh * 4, seed) * 2.4 +
						absTh * 0.65,
				);
				const stripe = smooth(0.42, 0.66, wave) * (1 - smooth(1.8, 2.6, absTh));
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
				const flank =
					smooth(
						0.36,
						0.66,
						Math.sin(
							s * 74 * stretchS +
								Math.cos(absTh * 2.4) * 0.8 +
								nVal * 2.1 +
								grain * 0.92,
						),
					) *
					(1 - smooth(1.65, 2.35, absTh));
				const dorsal =
					(1 - smooth(0.18, 0.42, absTh)) * (pid === 0 || pid === 1 ? 0.68 : 0);
				const legBand =
					pid >= 4 && pid <= 7 && lt < 0.78
						? smooth(
								0.44,
								0.78,
								Math.sin(lt * 31 + 0.67 * Math.cos(th) + grain * 0.72),
							) *
							0.75 *
							smooth(0.78, 0.61, lt)
						: 0;
				const tailRing =
					pid === 3
						? smooth(0.28, 0.6, Math.sin(lt * 47 + 0.54 * grain)) * 0.82
						: 0;
				c = mixRgb(
					c,
					acc,
					Math.max(
						pid === 0 ? flank * 0.76 : 0,
						dorsal,

						legBand,
						tailRing,
					),
				);
				// Cream chest bib, whisker pads, belly, and dainty white paws
				const catBib =
					smooth(0.56, 0.72, s) *
					(1 - smooth(0.84, 0.91, s)) *
					smooth(1.5, 2.3, absTh);
				const catMuzzle = smooth(0.91, 0.96, s) * smooth(0.95, 1.8, absTh);
				const catBelly = smooth(1.85, 2.55, edgeTh);
				const neck = smooth(0.62, 0.695, s) * smooth(0.858, 0.82, s);
				const bars =
					smooth(
						0.45,
						0.84,
						Math.sin((s + 0.017 * Math.sin(1.7 * absTh) - 0.004 * grain) * 116),
					) *
					smooth(0.25, 1, absTh) *
					smooth(2.89, 1.93, absTh);
				const catPaws = pid >= 4 && pid <= 7 ? smooth(0.76, 0.88, lt) : 0;
				c = mixRgb(
					c,
					sub,
					Math.max(
						catBib * 0.88,
						catMuzzle * 0.82,
						catBelly * 0.72,
						catPaws * 0.92,
					),
				);
				if (pid < 2) {
					c = mixRgb(c, down, neck * 0.47 * smooth(1.5, 2.8, edgeTh));
					c = mixRgb(c, acc, bars * neck * 0.66);
				}
			} else if (pattern === "spotted") {
				// Deer fawn spots / soft organic specks on dorsal flank
				if (pid === 0 && absTh < 1.55) {
					let hit = 0;
					for (const sp of spots) {
						const ds = (s - sp.s) * stretchS;
						const dt = (absTh * Math.sign(side || 1) - sp.th) * 0.14;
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
					const d = Math.hypot((s - sp.s) * stretchS, (absTh - 0.8) * 0.25);
					const hit = 1 - smooth(sp.r * 0.8, sp.r * 1.05, d);
					if (pattern === "calico" && si % 2 === 1)
						patchB = Math.max(patchB, hit);
					else patchA = Math.max(patchA, hit);
				}
				c = mixRgb(sub, c, 0.25);
				c = mixRgb(c, base, patchA * 0.92);
				if (pattern === "calico") c = mixRgb(c, acc, patchB * 0.9);
			}

			// Wrap the forehead stripes, eyeliner and brows around the skull.
			// Fade into the neck in longitudinal coordinates.
			if (
				pid === 1 &&
				s > 0.81 &&
				(pattern === "tabby" ||
					pattern === "tiger" ||
					pattern === "urajiro" ||
					pattern === "mask")
			) {
				const x = map.face[idx * 3]!,
					y = map.face[idx * 3 + 1]!,
					z = map.face[idx * 3 + 2]!;
				const grain = (noise2(s * 192, absTh * 38, seed) - 0.5) * 0.09;
				const bridge = smooth(-0.7, 0.32, z) * smooth(0.87, 0.22, x);
				const orbit = Math.hypot((x - 1) * 1.18, y * 1.28, z * 0.63);
				const pale = smooth(
					-0.245,
					-0.435,
					y +
						0.28 * bridge +
						grain +
						0.102 * Math.sin(3.5 * x) +
						0.08 * smooth(1.6, 2.1, x),
				);
				if (pattern === "urajiro" || pattern === "mask") {
					const brow =
						1 -
						smooth(
							0.69,
							1.05,
							Math.hypot(
								(x - 0.876) * 3.35,
								(y - 0.49 + 0.28 * (x - 0.9)) * 4.4,
								z * 1.08,
							) + grain,
						);
					const mask =
						pattern === "mask" ? smooth(0.2, 0.94, bridge) * 0.82 : 0;
					const blaze = smooth(0.27, 0.08, x - 0.23 * y) * smooth(0.08, 0.7, y);
					const liner =
						smooth(0.205, 0.03, Math.abs(y + 0.12 - 0.36 * (x - 1))) *
						smooth(0.36, 0.65, x) *
						smooth(1.37, 0.87, x);
					const shaded = mixRgb(
						base,
						shadow,
						Math.max(blaze * 0.29, liner * 0.59),
					);
					const cheeks = mixRgb(
						shaded,
						down,
						Math.max(pale, brow * 0.98, mask),
					);
					c = mixRgb(c, cheeks, smooth(0.82, 0.908, s));
				} else {
					const browY = y + grain;
					const browX = x + grain + 0.1 * Math.sin(y * 3);
					const streak = (d: number, width: number) =>
						smooth(width, 0.4 * width, Math.abs(d));
					const crown =
						Math.max(
							streak(browX - 0.31 + 0.18 * Math.sin(y * 3.2), 0.15),
							streak(browX - 0.77 + 0.24 * y, 0.155),
							streak(browX - 1.25 + 0.15 * y, 0.145),
						) *
						smooth(0.19, 0.56, browY) *
						smooth(0.97, 0.85, s);
					const t = (0.932 - s) * 13;
					const sideLine =
						Math.max(
							streak(y - 0.3 * t + grain, 0.1),
							streak(y + 0.43 + 0.14 * Math.sin(t * 4) + grain, 0.135),
							streak(y + 0.95 - 0.45 * t + grain, 0.13),
						) *
						smooth(0.05, 0.32, t) *
						smooth(1.33, 0.58, t) *
						smooth(1.0, 1.32, x);
					const ivory = Math.max(
						smooth(-0.36, -0.68, y + grain - 0.12 * Math.sin(4 * x)) *
							smooth(0.873, 0.956, s),
						0.74 * smooth(0.88, 0.41, orbit),
					);
					const facial = mixRgb(
						mixRgb(base, down, ivory),
						acc,
						Math.max(crown, sideLine) * 0.92,
					);
					c = mixRgb(c, facial, smooth(0.81, 0.872, s));
				}
				c = mixRgb(c, shadow, 0.7 * smooth(0.61, 0.35, orbit));
				// Narrow shadows under the jaw and along the whisker pads.
				const chin =
					smooth(2.17, 2.93, absTh) *
					smooth(0.816, 0.875, s) *
					smooth(0.955, 0.898, s);
				c = mixRgb(c, shadow, 0.28 * chin);
				if (pattern === "tabby") {
					const dots = Math.max(
						...[0, 1, 2].map((i) =>
							smooth(
								0.052,
								0.017,
								Math.hypot(x - 0.4 - 0.11 * i, y + 0.83 - 0.023 * i),
							),
						),
					);
					c = mixRgb(c, shadow, 0.76 * dots * smooth(0.94, 0.97, s));
				}
			}
			if (settled.coat.mane > 0 && pid < 2) {
				const edge =
					s + 0.012 * Math.cos(14 * absTh) + 0.006 * Math.sin(23 * absTh);
				const mask = smooth(0.47, 0.62, edge) * smooth(0.885, 0.844, edge);
				const bronze = mixRgb(
					[69, 46, 37],
					base,
					0.18 + 0.26 * smooth(2.65, 0.28, absTh) + 0.1 * nVal,
				);
				c = mixRgb(c, bronze, mask * smooth(0, 0.64, settled.coat.mane));
			}
			if (long && pid !== 2) {
				// Streamlines comb down the brisket and back over the ribs.
				// Both layers of streaks follow the same waviness, so a
				// change in atlas resolution preserves the larger locks.
				const bib = smooth(0.48, 0.74, s) * smooth(0.865, 0.795, s);
				const skirt = smooth(1.32, 2.78, absTh);
				const leg = pid >= 4;
				const tail = pid === 3;
				const stroke = tail
					? lt * 6 + absTh * 0.33
					: leg
						? lt * 7
						: s * 16 - 1.25 * absTh;
				const cross = tail
					? lt * 21 - absTh * (1.87 + 1.12 * lt)
					: leg
						? absTh * 6 - lt * 8
						: absTh * 8 + s * (4 + 4 * skirt) + bib * 1.52;
				const flow =
					cross +
					0.32 * Math.sin(stroke * 3.6 + cross * 0.66) +
					0.5 * noise2(cross, stroke, seed + 6);
				const ripple = noise2(flow, stroke, seed + 7) - 0.5;
				const fine = noise2(flow * 3.8, stroke * 1.4, seed + 9) - 0.5;
				const fleck = ripple * 0.86 + fine * 0.48;
				const length = tail
					? 1
					: leg
						? smooth(2.24, 0.42, absTh) * smooth(0.8, 0.43, lt)
						: smooth(0.91, 0.81, s) * (0.31 + 0.62 * skirt + 0.22 * bib);
				const pale = tail
					? smooth(0.94, 2.66, absTh + fleck * 0.76)
					: leg
						? length
						: smooth(1.8 - 0.52 * bib, 2.8 - 0.46 * bib, absTh + fleck * 0.84) *
							smooth(0.887, 0.828, s);
				if (pattern === "solid") {
					c = mixRgb(
						c,
						acc,
						0.31 *
							smooth(1.83, 0.03, absTh) *
							(leg || tail ? 0 : smooth(0.87, 0.74, s)),
					);
					c = mixRgb(c, sub, 0.8 * pale);
					if (pid === 1) {
						const x = map.face[idx * 3]!,
							y = map.face[idx * 3 + 1]!,
							z = map.face[idx * 3 + 2]!;
						const orbit = Math.hypot(1.12 * (x - 1), 1.27 * y, z * 0.68);
						const brow = Math.hypot(2.7 * (x - 0.9), 4 * (y - 0.45), z);
						const muzzle = smooth(0.924, 0.97, s) * smooth(0.28, 1.98, edgeTh);
						const cheeks = smooth(0.855, 0.904, s) * smooth(1.48, 2.29, edgeTh);
						c = mixRgb(
							c,
							down,
							0.52 * Math.max(smooth(1.15, 0.28, brow) * 0.53, cheeks, muzzle),
						);
						c = mixRgb(c, shadow, 0.44 * smooth(0.68, 0.22, orbit));
						if (s > 0.945 && absTh > 0.9) {
							const pad = (s - 0.965) * 74;
							const depth = (absTh - 1.79) * 3.65;
							const pore = Math.min(
								Math.hypot(pad - 0.51, depth + 0.14),
								Math.hypot(pad + 0.01, depth - 0.04),
								Math.hypot(pad - 0.24, depth - 0.39),
							);
							c = mixRgb(c, shadow, 0.57 * smooth(0.163, 0.05, pore));
						}
						c = mixRgb(
							c,
							acc,
							0.44 *
								smooth(0.834, 0.879, s) *
								smooth(0.924, 0.88, s) *
								smooth(0.65, 1.65, absTh),
						);
					}
				}
				c = mixRgb(
					c,
					fleck < 0 ? shadow : down,
					Math.abs(fleck) * length * 0.77,
				);
			}
			// Anatomical parts override
			if (
				pid === 2 &&
				pendant &&
				(long ||
					(settled.family === "carnivore" && settled.ears.kind === "lopShort"))
			) {
				const flow = (x / size) * 115 + 0.43 * Math.sin(lt * 7.8 + th);
				const silk =
					noise2(flow, lt * 4, seed + 21) +
					0.57 * noise2(3 * flow, lt * 6, seed + 11) -
					0.785;
				c = mixRgb(base, acc, 0.28 + 0.61 * smooth(0.16, 0.97, lt));
				c = mixRgb(c, silk < 0 ? shadow : sub, Math.abs(silk) * 0.49);
				c = mixRgb(c, shadow, 0.3 * smooth(0.79, 0.98, lt));
			} else if (pid === 2) {
				const edge = th + 0.13 * (noise2(lt * 51, th * 9, seed) - 0.5);
				const lining =
					smooth(0.31, 0.48, edge) *
					smooth(0.16, 0.44, lt) *
					smooth(0.96, 0.81, lt);
				const hollow = mixRgb(
					innerEar,
					shadow,
					0.73 * smooth(0.33, 0.81, th) * smooth(0.93, 0.4, lt),
				);
				c = mixRgb(base, hollow, lining);
				const silk =
					smooth(0.3, 0.49, edge) *
					smooth(0.81, 0.47, edge) *
					smooth(0.19, 0.33, lt) *
					smooth(0.93, 0.51, lt);
				c = mixRgb(c, down, silk * 0.92);
				c = mixRgb(c, shadow, 0.48 * smooth(0.7, 1, lt));
			}
			if (pid >= 4 && pid <= 7 && lt > 0.84) {
				if (settled.family === "carnivore") {
					const groove =
						smooth(0.076, 0.018, Math.abs(absTh - 2.68)) *
						smooth(0.85, 0.935, lt);
					c = mixRgb(c, [80, 59, 45], groove * 0.75);
				}
				const hoofMix = settled.family === "ungulate" ? 0.9 : 0.025;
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

	// 2-pass 4-neighbor gutter dilation to prevent bilinear seam bleed into UV island borders
	const filled = new Uint8Array(map.mask);
	const nextFilled = new Uint8Array(filled);
	for (let pass = 0; pass < 2; pass++) {
		for (let y = 0; y < size; y++) {
			for (let x = 0; x < size; x++) {
				const idx = y * size + x;
				if (filled[idx]) continue;
				let sr = 0;
				let sg = 0;
				let sb = 0;
				let cnt = 0;
				if (x > 0 && filled[idx - 1]) {
					const np = (idx - 1) * 4;
					sr += out[np]!;
					sg += out[np + 1]!;
					sb += out[np + 2]!;
					cnt++;
				}
				if (x + 1 < size && filled[idx + 1]) {
					const np = (idx + 1) * 4;
					sr += out[np]!;
					sg += out[np + 1]!;
					sb += out[np + 2]!;
					cnt++;
				}
				if (y > 0 && filled[idx - size]) {
					const np = (idx - size) * 4;
					sr += out[np]!;
					sg += out[np + 1]!;
					sb += out[np + 2]!;
					cnt++;
				}
				if (y + 1 < size && filled[idx + size]) {
					const np = (idx + size) * 4;
					sr += out[np]!;
					sg += out[np + 1]!;
					sb += out[np + 2]!;
					cnt++;
				}
				if (cnt > 0) {
					const p = idx * 4;
					out[p] = Math.round(sr / cnt);
					out[p + 1] = Math.round(sg / cnt);
					out[p + 2] = Math.round(sb / cnt);
					out[p + 3] = 255;
					nextFilled[idx] = 1;
				}
			}
		}
		filled.set(nextFilled);
	}
	return out;
}
