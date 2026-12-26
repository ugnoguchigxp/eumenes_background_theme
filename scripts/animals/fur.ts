/** Coat volume shares the skin. Only free-standing tufts need their own geometry. */
import type { SettledAnimal } from "./asked";
import type { MadeAnimal } from "./animal";
import { facing, type Piece } from "./piece";
import { BONE_INDEX } from "./rig";
import { speciesOf } from "./species";

type Vec3 = [number, number, number];

function ramp(lo: number, hi: number, x: number) {
	const u = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
	return u * u * (3 - 2 * u);
}

/** Displace a welded corner only once. Rolling the tips back over the next
 * ring makes a continuous scalloped silhouette while retaining the rig. */
export function shapeCoat(a: MadeAnimal, same: Uint32Array): boolean {
	const { settled: s, at, normal, anat, shoulderHeight: h } = a;
	const first = speciesOf(s.species);
	const second = s.mixWith ? speciesOf(s.mixWith) : first;
	const preset = s.mixAmount >= 0.5 ? second : first;
	const loft = { smooth: 0, double: 0.026, long: 0.058, curly: 0.079 };
	const { wool, mane, ruff, kind } = s.coat;
	const extra = loft[kind] - loft[preset.coat.kind];
	const brush =
		s.tail.bushiness -
		(first.tail.bushiness * (1 - s.mixAmount) +
			second.tail.bushiness * s.mixAmount);
	if (!wool && !mane && !extra && !brush && !ruff) return false;
	for (let v = 0; v < same.length; v++) {
		const i = v * 3,
			o = v * 5;
		if (same[v] !== v) {
			const from = same[v]! * 3;
			for (let k = 0; k < 3; k++) at[i + k] = at[from + k]!;
			continue;
		}
		const p = anat[o + 3]!,
			t = anat[o + 2]!,
			u = anat[o]!;
		if (p === 8) continue;
		const x = at[i]! / h,
			y = at[i + 1]! / h,
			z = at[i + 2]! / h;
		let amount = 0;
		if (p === 3) {
			amount = brush * 0.034 * ramp(0.01, 0.28, t) * ramp(1.01, 0.82, t);
		} else {
			const torso =
				p < 2 ? ramp(0.884, 0.753, u) : p >= 4 ? ramp(0.37, 0.03, t) : 0;
			const crown =
				p === 1 && s.family === "carnivore"
					? ramp(0.79, 0.87, u) *
						ramp(0.94, 0.89, u) *
						ramp(1.1, 0.58, anat[o + 1]!)
					: 0;
			const curls =
				Math.sin(28 * z + 1.6 * Math.sin(25 * y)) *
				Math.cos(21 * x - 16 * y + 1.9 * Math.sin(z * 19));
			const coat =
				wool *
				(0.093 + 0.024 * curls + 0.01 * Math.cos(36 * z + 29 * y - 23 * x));
			amount = torso * (coat + extra) + crown * wool * 0.087;
			if (p >= 4 || (p === 0 && y < 0.78)) {
				const fade = ramp(0.76, 0.49, y);
				const radius = Math.hypot(x, y - 0.78) + 0.01;
				at[i]! += (h * fade * amount * x) / radius;
				at[i + 1]! += (h * fade * amount * (y - 0.78)) / radius;
				amount *= 1 - fade;
			}
			if (p < 2) {
				const collar = ramp(0.49, 0.73, u) * ramp(0.881, 0.805, u);
				const angle = Math.atan2(x, y - 0.9);
				amount +=
					collar *
					(0.055 * ruff +
						mane *
							(0.205 +
								0.034 * Math.cos(10 * angle + 5 * z) +
								0.026 * Math.sin(28 * z - 3 * angle)));
				at[i + 2]! -= h * collar * mane * 0.057;
			}
			if (p >= 4 && s.family === "carnivore") {
				amount += wool * 0.039 * ramp(0.39, 0.53, t) * ramp(0.73, 0.62, t);
			}
		}
		for (let k = 0; k < 3; k++) at[i + k]! += h * amount * normal[i + k]!;
	}
	return true;
}

function addPuffSphere(
	pos: number[],
	uv: number[],
	idx: number[],
	of: number[],
	hold: number[],
	center: Vec3,
	rx: number,
	ry: number,
	rz: number,
	weights: readonly number[],
	rings = 5,
	segs = 7,
) {
	const start = pos.length / 3;
	for (let r = 0; r <= rings; r++) {
		const phi = (Math.PI * r) / rings;
		for (let s = 0; s < segs; s++) {
			const th = (2 * Math.PI * s) / segs;
			pos.push(
				center[0] + Math.sin(phi) * Math.sin(th) * rx,
				center[1] + Math.cos(phi) * ry,
				center[2] + Math.sin(phi) * Math.cos(th) * rz,
			);
			uv.push(s / segs, r / rings);
			of.push(weights[0]!, weights[1]!, weights[2]!, weights[3]!);
			hold.push(weights[4]!, weights[5]!, weights[6]!, weights[7]!);
		}
	}
	for (let r = 0; r < rings; r++) {
		for (let s = 0; s < segs; s++) {
			const sn = (s + 1) % segs;
			const a = start + r * segs + s;
			const b = start + r * segs + sn;
			const c = start + (r + 1) * segs + sn;
			const d = start + (r + 1) * segs + s;
			if (r > 0) idx.push(a, b, d);
			if (r < rings - 1) idx.push(b, c, d);
		}
	}
}

function addLockTuft(
	pos: number[],
	uv: number[],
	idx: number[],
	of: number[],
	hold: number[],
	root: Vec3,
	dir: Vec3,
	len: number,
	width: number,
	droop: number,
	weights: readonly number[],
) {
	const start = pos.length / 3;
	const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
	const d: Vec3 = [dir[0] / dl, dir[1] / dl, dir[2] / dl];
	const ref: Vec3 = Math.abs(d[1]) < 0.85 ? [0, 1, 0] : [0, 0, 1];
	const sx = d[1] * ref[2] - d[2] * ref[1];
	const sy = d[2] * ref[0] - d[0] * ref[2];
	const sz = d[0] * ref[1] - d[1] * ref[0];
	const sl = Math.hypot(sx, sy, sz) || 1;
	const side: Vec3 = [sx / sl, sy / sl, sz / sl];
	const nx = side[1] * d[2] - side[2] * d[1];
	const ny = side[2] * d[0] - side[0] * d[2];
	const nz = side[0] * d[1] - side[1] * d[0];
	const steps = 2;
	for (let i = 0; i <= steps; i++) {
		const t = i / steps;
		const w = width * (1 - 0.78 * t) * (1 + 0.25 * Math.sin(t * Math.PI));
		const h = width * 0.52 * (1 - 0.78 * t);
		const cx = root[0] + d[0] * len * t;
		const cy = root[1] + d[1] * len * t - droop * len * t * t;
		const cz = root[2] + d[2] * len * t;
		for (let k = 0; k < 4; k++) {
			const ang = (k * Math.PI) / 2;
			const cs = Math.cos(ang) * w;
			const sn = Math.sin(ang) * h;
			pos.push(
				cx + side[0] * cs + nx * sn,
				cy + side[1] * cs + ny * sn,
				cz + side[2] * cs + nz * sn,
			);
			uv.push(k / 4, t);
			of.push(weights[0]!, weights[1]!, weights[2]!, weights[3]!);
			hold.push(weights[4]!, weights[5]!, weights[6]!, weights[7]!);
		}
	}
	for (let i = 0; i < steps; i++) {
		for (let k = 0; k < 4; k++) {
			const kn = (k + 1) % 4;
			const a = start + i * 4 + k;
			const b = start + i * 4 + kn;
			const c = start + (i + 1) * 4 + kn;
			const dIdx = start + (i + 1) * 4 + k;
			idx.push(a, b, c, a, c, dIdx);
		}
	}
}

function makeSolidPiece(
	name: string,
	pos: number[],
	uv: number[],
	idx: number[],
	of: number[],
	hold: number[],
	colourTop: string,
	colourBot: string,
	thin = false,
	shadowless = false,
	outlineScale?: number,
): Piece | null {
	if (idx.length === 0) return null;
	const at = new Float32Array(pos);
	const index = new Uint32Array(idx);
	const normal = facing(at, index);
	return {
		name,
		at,
		normal,
		uv: new Float32Array(uv),
		index,
		of: new Uint8Array(of),
		hold: new Uint8Array(hold),
		thin,
		shadowless,
		outlineScale,
		gradient: [colourTop, colourBot],
		art: {
			key: `fur:${name}:${colourTop}:${colourBot}`,
			width: 64,
			height: 64,
			draw: (ctx) => {
				const g = ctx.createLinearGradient(0, 0, 0, 64);
				g.addColorStop(0, colourTop);
				g.addColorStop(1, colourBot);
				ctx.fillStyle = g;
				ctx.fillRect(0, 0, 64, 64);
			},
		},
	};
}

export function buildFurPieces(
	settled: SettledAnimal,
	animal: MadeAnimal,
): Piece[] {
	const pieces: Piece[] = [];
	const H = animal.shoulderHeight;

	// Goat beard (weighted to jaw bone)
	if (settled.coat.beard > 0.1) {
		const amt = settled.coat.beard;
		const pos: number[] = [];
		const uv: number[] = [];
		const idx: number[] = [];
		const of: number[] = [];
		const hold: number[] = [];
		const jtIdx = BONE_INDEX.jaw * 3;
		const tip: Vec3 = [
			animal.rest.tail[jtIdx]!,
			animal.rest.tail[jtIdx + 1]!,
			animal.rest.tail[jtIdx + 2]!,
		];
		const w = [BONE_INDEX.jaw, 0, 0, 0, 255, 0, 0, 0];
		for (let i = -2; i <= 2; i++) {
			const root: Vec3 = [
				tip[0] + i * 0.014 * H,
				tip[1] - 0.008 * H,
				tip[2] - 0.025 * H - Math.abs(i) * 0.012 * H,
			];
			addLockTuft(
				pos,
				uv,
				idx,
				of,
				hold,
				root,
				[i * 0.06, -0.95, -0.22],
				(0.14 - Math.abs(i) * 0.018) * H * amt,
				0.018 * H,
				0.05,
				w,
			);
		}
		const p = makeSolidPiece(
			"goat_beard",
			pos,
			uv,
			idx,
			of,
			hold,
			settled.coat.baseColour,
			settled.coat.subColour,
		);
		if (p) pieces.push(p);
	}

	// Lion tail tip tuft (bushy/curled tails are now smoothly thick in the base mesh itself!)
	if (settled.tail.bushiness > 0.25 && settled.tail.kind === "tufted") {
		const amt = settled.tail.bushiness;
		const pos: number[] = [];
		const uv: number[] = [];
		const idx: number[] = [];
		const of: number[] = [];
		const hold: number[] = [];
		const ti = BONE_INDEX.tail5 * 3;
		const end: Vec3 = [
			animal.rest.tail[ti]!,
			animal.rest.tail[ti + 1]!,
			animal.rest.tail[ti + 2]!,
		];
		const w = [BONE_INDEX.tail5, 0, 0, 0, 255, 0, 0, 0];
		addPuffSphere(
			pos,
			uv,
			idx,
			of,
			hold,
			end,
			0.052 * H * amt,
			0.058 * H * amt,
			0.065 * H * amt,
			w,
			5,
			7,
		);
		const p = makeSolidPiece(
			"tail_tuft",
			pos,
			uv,
			idx,
			of,
			hold,
			settled.coat.accentColour,
			settled.coat.accentColour,
		);
		if (p) pieces.push(p);
	}

	return pieces;
}
