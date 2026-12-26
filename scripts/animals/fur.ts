/**
 * Fur volume Piece generators:
 *   - lionMane (layered curved crown/ruff locks around head-neck-chest)
 *   - cheekRuff (wolf/husky/shiba/tiger cheek & collar tufts)
 *   - woolFleece (sheep wool & poodle curly puff clusters covering torso, leaving muzzle & legs clear)
 *   - goatBeard (tapered chin tufts weighted to jaw)
 *   - bushyTail (tail fluff volume / lion tail tip tuft along tail1..5)
 *   - whiskers (thin curved filaments weighted to head, shadowless)
 *
 * Every Piece inherits smooth skin weights from the nearest underlying body vertex
 * and blends muted colours from the animal's coat so fur joins seamlessly.
 */
import type { SettledAnimal } from "./asked";
import type { MadeAnimal } from "./animal";
import { facing, type Piece } from "./piece";
import { BONE_INDEX } from "./rig";
import { rngOf } from "./species";

type Vec3 = [number, number, number];

function nearestBodyWeight(
	animal: MadeAnimal,
	px: number,
	py: number,
	pz: number,
): [number, number, number, number, number, number, number, number] {
	const n = animal.at.length / 3;
	let best = 0;
	let bestD = Infinity;
	for (let v = 0; v < n; v += 3) {
		const dx = animal.at[v * 3]! - px;
		const dy = animal.at[v * 3 + 1]! - py;
		const dz = animal.at[v * 3 + 2]! - pz;
		const d = dx * dx + dy * dy + dz * dz;
		if (d < bestD) {
			bestD = d;
			best = v;
		}
	}
	return [
		animal.of[best * 4]!,
		animal.of[best * 4 + 1]!,
		animal.of[best * 4 + 2]!,
		animal.of[best * 4 + 3]!,
		animal.hold[best * 4]!,
		animal.hold[best * 4 + 1]!,
		animal.hold[best * 4 + 2]!,
		animal.hold[best * 4 + 3]!,
	];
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
			idx.push(a, d, c, a, c, b);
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
	const steps = 3;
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
	const rand = rngOf(settled.seed * 313 + 91);

	const jt = (name: keyof typeof BONE_INDEX): Vec3 => {
		const i = BONE_INDEX[name] * 3;
		return [
			animal.rest.head[i]!,
			animal.rest.head[i + 1]!,
			animal.rest.head[i + 2]!,
		];
	};

	// 1. Lion mane (layered curved crown & ruff tufts around neck1/neck2/head)
	if (settled.coat.mane > 0.08) {
		const amt = settled.coat.mane;
		const pos: number[] = [];
		const uv: number[] = [];
		const idx: number[] = [];
		const of: number[] = [];
		const hold: number[] = [];
		const cHead = jt("head");
		const cNeck = jt("neck1");
		const cMid = jt("neck2");

		// Two rings of thick overlapping tufts around face & chest
		const rings: Array<{
			ctr: Vec3;
			r: number;
			count: number;
			len: number;
			back: number;
		}> = [
			{
				ctr: [0, cHead[1] + 0.01 * H, cHead[2] - 0.01 * H],
				r: 0.16 * H,
				count: 16,
				len: 0.24 * H * amt,
				back: 0.72,
			},
			{
				ctr: [0, cMid[1] + 0.02 * H, cMid[2] - 0.02 * H],
				r: 0.175 * H,
				count: 18,
				len: 0.3 * H * amt,
				back: 0.85,
			},
			{
				ctr: [0, cNeck[1], cNeck[2]],
				r: 0.185 * H,
				count: 16,
				len: 0.26 * H * amt,
				back: 0.9,
			},
		];
		for (const ring of rings) {
			for (let i = 0; i < ring.count; i++) {
				const a = (2 * Math.PI * i) / ring.count + (rand() - 0.5) * 0.12;
				const rx = Math.sin(a) * ring.r;
				const ry = Math.cos(a) * ring.r * 1.08;
				const root: Vec3 = [ring.ctr[0] + rx, ring.ctr[1] + ry, ring.ctr[2]];
				const dir: Vec3 = [
					Math.sin(a) * 0.55,
					Math.cos(a) * 0.48 - 0.12,
					-ring.back,
				];
				const w = nearestBodyWeight(animal, root[0], root[1], root[2]);
				addLockTuft(
					pos,
					uv,
					idx,
					of,
					hold,
					root,
					dir,
					ring.len * (0.88 + rand() * 0.24),
					0.068 * H,
					0.28,
					w,
				);
			}
		}
		const p = makeSolidPiece(
			"lion_mane",
			pos,
			uv,
			idx,
			of,
			hold,
			settled.coat.accentColour,
			"#4f3d2c",
		);
		if (p) pieces.push(p);
	}

	// 2. Cheek & collar ruff (wolf, husky, shiba, tiger, retriever) — soft backward-swept fur (no spiked collar!)
	if (settled.coat.ruff > 0.25) {
		const amt = settled.coat.ruff;
		const pos: number[] = [];
		const uv: number[] = [];
		const idx: number[] = [];
		const of: number[] = [];
		const hold: number[] = [];
		const cNeck = jt("neck2");
		const count = 10;
		for (let i = 0; i < count; i++) {
			const a = (2 * Math.PI * i) / count;
			// Only cheeks and throat chest ruff
			if (Math.cos(a) > 0.35) continue;
			const root: Vec3 = [
				Math.sin(a) * 0.105 * H,
				cNeck[1] + Math.cos(a) * 0.085 * H,
				cNeck[2] + 0.01 * H,
			];
			const dir: Vec3 = [Math.sin(a) * 0.42, -0.32, -0.85];
			const w = nearestBodyWeight(animal, root[0], root[1], root[2]);
			addLockTuft(
				pos,
				uv,
				idx,
				of,
				hold,
				root,
				dir,
				0.11 * H * amt,
				0.056 * H,
				0.2,
				w,
			);
		}
		const p = makeSolidPiece(
			"cheek_ruff",
			pos,
			uv,
			idx,
			of,
			hold,
			settled.coat.baseColour,
			settled.coat.subColour,
			false,
			true,
		);
		if (p) pieces.push(p);
	}

	// 3. Wool fleece / poodle curly clusters covering torso densely (head & lower legs left clear)
	if (settled.coat.wool > 0.15) {
		const amt = settled.coat.wool;
		const pos: number[] = [];
		const uv: number[] = [];
		const idx: number[] = [];
		const of: number[] = [];
		const hold: number[] = [];
		const n = animal.at.length / 3;
		const stride = Math.max(1, Math.floor(n / 420));
		for (let v = 0; v < n; v += stride) {
			const s = animal.anat[v * 5]!;
			const pid = Math.round(animal.anat[v * 5 + 3]!);
			const lt = animal.anat[v * 5 + 2]!;
			const isTorso = pid === 0 && s > 0.01 && s < 0.74;
			const isUpperLeg =
				pid >= 4 && pid <= 7 && lt < 0.35 && settled.species === "poodle";
			const isCrown =
				pid === 1 &&
				s > 0.8 &&
				s < 0.91 &&
				Math.abs(animal.anat[v * 5 + 1]!) < 1.15 &&
				settled.species === "poodle";
			if (!isTorso && !isUpperLeg && !isCrown) continue;
			const px = animal.at[v * 3]!;
			const py = animal.at[v * 3 + 1]!;
			const pz = animal.at[v * 3 + 2]!;
			const nx = animal.normal[v * 3]!;
			const ny = animal.normal[v * 3 + 1]!;
			const nz = animal.normal[v * 3 + 2]!;
			const puffR = (0.072 + 0.022 * rand()) * H * amt * (isCrown ? 0.78 : 1);
			const w: number[] = [
				animal.of[v * 4]!,
				animal.of[v * 4 + 1]!,
				animal.of[v * 4 + 2]!,
				animal.of[v * 4 + 3]!,
				animal.hold[v * 4]!,
				animal.hold[v * 4 + 1]!,
				animal.hold[v * 4 + 2]!,
				animal.hold[v * 4 + 3]!,
			];
			addPuffSphere(
				pos,
				uv,
				idx,
				of,
				hold,
				[
					px + nx * puffR * 0.22,
					py + ny * puffR * 0.22,
					pz + nz * puffR * 0.22,
				],
				puffR,
				puffR * 0.94,
				puffR * 1.06,
				w,
				4,
				6,
			);
		}
		const p = makeSolidPiece(
			"wool_fleece",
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

	// 4. Goat beard (weighted to jaw bone)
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

	// 5. Bushy tail fluff / lion tail tip tuft
	if (settled.tail.bushiness > 0.25 && settled.tail.kind !== "bob") {
		const amt = settled.tail.bushiness;
		const pos: number[] = [];
		const uv: number[] = [];
		const idx: number[] = [];
		const of: number[] = [];
		const hold: number[] = [];
		if (settled.tail.kind === "tufted") {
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
		} else if (
			settled.tail.kind === "bushy" ||
			settled.tail.kind === "curled"
		) {
			for (let s = 2; s <= 5; s++) {
				const bi = BONE_INDEX[`tail${s}` as keyof typeof BONE_INDEX];
				const p0: Vec3 = [
					animal.rest.head[bi * 3]!,
					animal.rest.head[bi * 3 + 1]!,
					animal.rest.head[bi * 3 + 2]!,
				];
				const p1: Vec3 = [
					animal.rest.tail[bi * 3]!,
					animal.rest.tail[bi * 3 + 1]!,
					animal.rest.tail[bi * 3 + 2]!,
				];
				const mid: Vec3 = [
					(p0[0] + p1[0]) * 0.5,
					(p0[1] + p1[1]) * 0.5,
					(p0[2] + p1[2]) * 0.5,
				];
				const r = (0.048 + 0.015 * Math.sin(((s - 1) / 4) * Math.PI)) * H * amt;
				const w = [bi, 0, 0, 0, 255, 0, 0, 0];
				addPuffSphere(
					pos,
					uv,
					idx,
					of,
					hold,
					mid,
					r * 0.9,
					r,
					r * 1.15,
					w,
					4,
					6,
				);
			}
			const p = makeSolidPiece(
				"tail_fluff",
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
	}

	// 6. Whiskers (thin curved filaments, head bone, shadowless)
	if (settled.coat.whiskers > 0.2) {
		const amt = settled.coat.whiskers;
		const pos: number[] = [];
		const uv: number[] = [];
		const idx: number[] = [];
		const of: number[] = [];
		const hold: number[] = [];
		const hi = BONE_INDEX.head * 3;
		const nose: Vec3 = [
			animal.rest.tail[hi]!,
			animal.rest.tail[hi + 1]!,
			animal.rest.tail[hi + 2]!,
		];
		const w = [BONE_INDEX.head, 0, 0, 0, 255, 0, 0, 0];
		for (const sgn of [1, -1] as const) {
			for (let row = 0; row < 3; row++) {
				const root: Vec3 = [
					nose[0] + sgn * 0.032 * H,
					nose[1] + (row - 1) * 0.012 * H - 0.008 * H,
					nose[2] - 0.035 * H,
				];
				const len = (0.14 + row * 0.018) * H * amt;
				const dir: Vec3 = [sgn * 0.95, (row - 1) * 0.14 - 0.06, -0.22];
				addLockTuft(pos, uv, idx, of, hold, root, dir, len, 0.003 * H, 0.08, w);
			}
		}
		const p = makeSolidPiece(
			"whiskers",
			pos,
			uv,
			idx,
			of,
			hold,
			"#d7d3cb",
			"#c8c3ba",
			true,
			true,
		);
		if (p) pieces.push(p);
	}

	return pieces;
}
