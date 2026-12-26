/**
 * Procedural horn and antler Piece generators (deer antlers, goat horns, sheep ram horns).
 * All horns are 100% weighted to the `head` bone and scaled smoothly by `amount` (0..1)
 * so species blending passes cleanly through zero without abrupt pops.
 */
import type { SettledAnimal } from "./asked";
import { facing, type Piece } from "./piece";
import { BONE_INDEX } from "./rig";
import { rngOf } from "./species";

type Vec3 = [number, number, number];

function add(a: Vec3, b: Vec3): Vec3 {
	return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
function sub(a: Vec3, b: Vec3): Vec3 {
	return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function scale(a: Vec3, s: number): Vec3 {
	return [a[0] * s, a[1] * s, a[2] * s];
}
function cross(a: Vec3, b: Vec3): Vec3 {
	return [
		a[1] * b[2] - a[2] * b[1],
		a[2] * b[0] - a[0] * b[2],
		a[0] * b[1] - a[1] * b[0],
	];
}
function norm(a: Vec3): Vec3 {
	const l = Math.hypot(a[0], a[1], a[2]) || 1;
	return [a[0] / l, a[1] / l, a[2] / l];
}

class TubeBuilder {
	pos: number[] = [];
	uv: number[] = [];
	idx: number[] = [];
	sides: number;
	constructor(sides = 7) {
		this.sides = sides;
	}
	addTube(points: Vec3[], radii: number[], ridgeAmp = 0, ridgeFreq = 14): void {
		const startV = this.pos.length / 3;
		const n = points.length;
		for (let i = 0; i < n; i++) {
			const t = i / Math.max(1, n - 1);
			const prev = points[Math.max(0, i - 1)]!;
			const next = points[Math.min(n - 1, i + 1)]!;
			const dir = norm(sub(next, prev));
			const ref: Vec3 = Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1];
			const u = norm(cross(ref, dir));
			const v = norm(cross(dir, u));
			const ridge = ridgeAmp
				? 1 + ridgeAmp * Math.sin(t * Math.PI * ridgeFreq)
				: 1;
			const r = Math.max(0.001, radii[i]! * ridge);
			for (let k = 0; k < this.sides; k++) {
				const a = (2 * Math.PI * k) / this.sides;
				const ca = Math.cos(a) * r;
				const sa = Math.sin(a) * r;
				this.pos.push(
					points[i]![0] + u[0] * ca + v[0] * sa,
					points[i]![1] + u[1] * ca + v[1] * sa,
					points[i]![2] + u[2] * ca + v[2] * sa,
				);
				this.uv.push(k / this.sides, t);
			}
		}
		for (let i = 0; i < n - 1; i++) {
			for (let k = 0; k < this.sides; k++) {
				const kn = (k + 1) % this.sides;
				const a = startV + i * this.sides + k;
				const b = startV + i * this.sides + kn;
				const c = startV + (i + 1) * this.sides + kn;
				const d = startV + (i + 1) * this.sides + k;
				this.idx.push(a, b, c, a, c, d);
			}
		}
		// Cap tip
		const tipIdx = this.pos.length / 3;
		const last = points[n - 1]!;
		this.pos.push(last[0], last[1], last[2]);
		this.uv.push(0.5, 1);
		const baseLast = startV + (n - 1) * this.sides;
		for (let k = 0; k < this.sides; k++) {
			const kn = (k + 1) % this.sides;
			this.idx.push(baseLast + k, baseLast + kn, tipIdx);
		}
	}

	build(name: string, colourA: string, colourB: string): Piece {
		const at = new Float32Array(this.pos);
		const index = new Uint32Array(this.idx);
		const normal = facing(at, index);
		const nV = at.length / 3;
		const of = new Uint8Array(nV * 4);
		const hold = new Uint8Array(nV * 4);
		const headBone = BONE_INDEX.head;
		for (let v = 0; v < nV; v++) {
			of[v * 4] = headBone;
			hold[v * 4] = 255;
		}
		return {
			name,
			at,
			normal,
			uv: new Float32Array(this.uv),
			index,
			of,
			hold,
			gradient: [colourA, colourB],
			art: {
				key: `horn:${name}:${colourA}:${colourB}`,
				width: 64,
				height: 64,
				draw: (ctx) => {
					const g = ctx.createLinearGradient(0, 0, 0, 64);
					g.addColorStop(0, colourA);
					g.addColorStop(1, colourB);
					ctx.fillStyle = g;
					ctx.fillRect(0, 0, 64, 64);
				},
			},
		};
	}
}

export function buildHornsPiece(
	settled: SettledAnimal,
	restHead: Float32Array,
	restTail: Float32Array,
	shoulderHeight: number,
): Piece | null {
	const { kind, amount, tines } = settled.horns;
	if (kind === "none" || amount <= 0.02) return null;

	const hIdx = BONE_INDEX.head * 3;
	const earL = BONE_INDEX.ear_l_1 * 3;
	const earR = BONE_INDEX.ear_r_1 * 3;
	const headBase: Vec3 = [
		restHead[hIdx]!,
		restHead[hIdx + 1]!,
		restHead[hIdx + 2]!,
	];
	const headTip: Vec3 = [
		restTail[hIdx]!,
		restTail[hIdx + 1]!,
		restTail[hIdx + 2]!,
	];
	const hLen = Math.hypot(
		headTip[0] - headBase[0],
		headTip[1] - headBase[1],
		headTip[2] - headBase[2],
	);
	const H = shoulderHeight * amount;
	const rand = rngOf(settled.seed * 193 + 7);
	const tb = new TubeBuilder(kind === "antler" ? 5 : 6);

	// Anchor roots slightly forward & inward of ear roots on top of the cranium
	const earMidY = (restHead[earL + 1]! + restHead[earR + 1]!) * 0.5;
	const earMidZ = (restHead[earL + 2]! + restHead[earR + 2]!) * 0.5;
	const halfSpan = Math.max(
		0.02 * H,
		Math.abs(restHead[earL]! - restHead[earR]!) * 0.34,
	);

	for (const sgn of [1, -1] as const) {
		const asym = 1 + (rand() - 0.5) * 0.06;
		const root: Vec3 = [
			sgn * halfSpan,
			earMidY - hLen * 0.04,
			earMidZ + hLen * 0.14,
		];

		if (kind === "antler") {
			const steps = 8;
			const beamPts: Vec3[] = [];
			const beamRad: number[] = [];
			for (let i = 0; i <= steps; i++) {
				const t = i / steps;
				const x =
					root[0] + sgn * H * (0.34 * Math.sin(t * 1.45) + 0.06 * t) * asym;
				const y = root[1] + H * (0.58 * t + 0.08 * Math.sin(t * Math.PI));
				const z = root[2] + H * (-0.28 * Math.sin(t * 1.65) + 0.14 * t * t);
				beamPts.push([x, y, z]);
				beamRad.push(H * (0.024 * (1 - 0.72 * t)));
			}
			tb.addTube(beamPts, beamRad, 0.08, 12);

			// Add branching tines along beam
			const nTines = Math.max(2, Math.min(5, Math.round(tines)));
			for (let ti = 0; ti < nTines; ti++) {
				const anchorIdx = Math.min(
					steps - 1,
					Math.max(1, Math.round(1.5 + ti * (7.2 / nTines))),
				);
				const basePt = beamPts[anchorIdx]!;
				const baseR = beamRad[anchorIdx]! * 0.8;
				const tLen =
					H * (0.14 + 0.08 * (1 - ti / nTines)) * (0.9 + rand() * 0.2);
				const dir = norm([
					sgn * (0.28 + 0.12 * (ti % 2)),
					0.88,
					0.55 - 0.16 * ti,
				]);
				const tPts: Vec3[] = [];
				const tRad: number[] = [];
				for (let k = 0; k <= 3; k++) {
					const u = k / 3;
					const bend = scale([0, 0.2, 0.15], u * u * tLen);
					tPts.push(add(add(basePt, scale(dir, u * tLen)), bend));
					tRad.push(baseR * (1 - 0.86 * u));
				}
				tb.addTube(tPts, tRad, 0.04, 8);
			}
		} else if (kind === "goat") {
			const steps = 9;
			const pts: Vec3[] = [];
			const rad: number[] = [];
			for (let i = 0; i <= steps; i++) {
				const t = i / steps;
				pts.push([
					root[0] + sgn * H * 0.12 * Math.pow(t, 1.3),
					root[1] + H * (0.34 * t - 0.14 * t * t),
					root[2] - H * (0.32 * t * t + 0.08 * t),
				]);
				rad.push(H * (0.032 * (1 - 0.82 * t)));
			}
			tb.addTube(pts, rad, 0.12, 18);
		} else {
			// Sheep: thick spiraling ram horns curving back, down, and forward beside ears
			const steps = 14;
			const pts: Vec3[] = [];
			const rad: number[] = [];
			const rOrbit = H * 0.15;
			for (let i = 0; i <= steps; i++) {
				const t = i / steps;
				const ang = t * Math.PI * 1.48;
				pts.push([
					root[0] +
						sgn * (H * 0.16 * Math.pow(t, 0.85) + H * 0.05 * Math.sin(ang)),
					root[1] + rOrbit * Math.sin(ang) * 0.72 + H * 0.02,
					root[2] - rOrbit * (1 - Math.cos(ang)) * 0.88 - H * 0.04 * t,
				]);
				rad.push(H * (0.048 * (1 - 0.72 * t)));
			}
			tb.addTube(pts, rad, 0.14, 24);
		}
	}

	return kind === "antler"
		? tb.build("antlers", "#9f8c73", "#c9baa3")
		: kind === "goat"
			? tb.build("goat_horns", "#595047", "#8a7e70")
			: tb.build("sheep_horns", "#8e7e67", "#b8a88f");
}
