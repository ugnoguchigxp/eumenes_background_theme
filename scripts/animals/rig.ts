/**
 * Shared 45-bone quadruped rig (41 deform bones + 4 ground-contact toe nodes).
 *
 * Coordinate convention (everywhere in scripts/animals):
 *   - Units: metres (base shapes normalized to shoulderHeight = 1.0 m)
 *   - +X: animal's left
 *   - +Y: up (lowest sole/hoof point stands on y = 0)
 *   - +Z: forward (towards the nose)
 */

export const BONE_NAMES = [
	// 0..9: torso, neck, head, jaw
	"root",
	"pelvis",
	"spine1",
	"spine2",
	"spine3",
	"chest",
	"neck1",
	"neck2",
	"head",
	"jaw",
	// 10..11: eyes
	"eye_l",
	"eye_r",
	// 12..17: integrated ears (3 segments each)
	"ear_l_1",
	"ear_l_2",
	"ear_l_3",
	"ear_r_1",
	"ear_r_2",
	"ear_r_3",
	// 18..22: tail (5 segments)
	"tail1",
	"tail2",
	"tail3",
	"tail4",
	"tail5",
	// 23..27: left forelimb
	"scapula_l",
	"upper_arm_l",
	"forearm_l",
	"metacarpus_l",
	"front_foot_l",
	// 28..32: right forelimb
	"scapula_r",
	"upper_arm_r",
	"forearm_r",
	"metacarpus_r",
	"front_foot_r",
	// 33..36: left hindlimb
	"thigh_l",
	"shin_l",
	"metatarsus_l",
	"hind_foot_l",
	// 37..40: right hindlimb
	"thigh_r",
	"shin_r",
	"metatarsus_r",
	"hind_foot_r",
	// 41..44: ground-contact reference nodes (non-deforming)
	"front_toe_l",
	"front_toe_r",
	"hind_toe_l",
	"hind_toe_r",
] as const;

export type BoneName = (typeof BONE_NAMES)[number];

export const DEFORM_BONE_COUNT = 41;
export const BONE_COUNT = BONE_NAMES.length; // 45

export const BONE_INDEX: Record<BoneName, number> = Object.fromEntries(
	BONE_NAMES.map((name, i) => [name, i]),
) as Record<BoneName, number>;

export const BONE_PARENTS: readonly number[] = [
	-1, // 0 root
	0, // 1 pelvis -> root
	1, // 2 spine1 -> pelvis
	2, // 3 spine2 -> spine1
	3, // 4 spine3 -> spine2
	4, // 5 chest -> spine3
	5, // 6 neck1 -> chest
	6, // 7 neck2 -> neck1
	7, // 8 head -> neck2
	8, // 9 jaw -> head
	8, // 10 eye_l -> head
	8, // 11 eye_r -> head
	8, // 12 ear_l_1 -> head
	12, // 13 ear_l_2 -> ear_l_1
	13, // 14 ear_l_3 -> ear_l_2
	8, // 15 ear_r_1 -> head
	15, // 16 ear_r_2 -> ear_r_1
	16, // 17 ear_r_3 -> ear_r_2
	1, // 18 tail1 -> pelvis
	18, // 19 tail2 -> tail1
	19, // 20 tail3 -> tail2
	20, // 21 tail4 -> tail3
	21, // 22 tail5 -> tail4
	5, // 23 scapula_l -> chest
	23, // 24 upper_arm_l -> scapula_l
	24, // 25 forearm_l -> upper_arm_l
	25, // 26 metacarpus_l -> forearm_l
	26, // 27 front_foot_l -> metacarpus_l
	5, // 28 scapula_r -> chest
	28, // 29 upper_arm_r -> scapula_r
	29, // 30 forearm_r -> upper_arm_r
	30, // 31 metacarpus_r -> forearm_r
	31, // 32 front_foot_r -> metacarpus_r
	1, // 33 thigh_l -> pelvis
	33, // 34 shin_l -> thigh_l
	34, // 35 metatarsus_l -> shin_l
	35, // 36 hind_foot_l -> metatarsus_l
	1, // 37 thigh_r -> pelvis
	37, // 38 shin_r -> thigh_r
	38, // 39 metatarsus_r -> shin_r
	39, // 40 hind_foot_r -> metatarsus_r
	27, // 41 front_toe_l -> front_foot_l
	32, // 42 front_toe_r -> front_foot_r
	36, // 43 hind_toe_l -> hind_foot_l
	40, // 44 hind_toe_r -> hind_foot_r
];

/** Rest bone geometry: head[3], tail[3], up[3] for each bone (BONE_COUNT * 3 floats each). */
export interface BoneRest {
	bellyClearance?: number;
	tailClearance?: number;
	seatedDrop?: number;
	head: Float32Array;
	tail: Float32Array;
	up: Float32Array;
}

/** 3x4 affine matrix in row-major order: x' = m[0..2].x + m[3], y' = m[4..6].x + m[7], z' = m[8..10].x + m[11]. */
export type Affine12 = Float32Array;

type Vec3 = [number, number, number];

function sub(a: Vec3, b: Vec3): Vec3 {
	return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function dot(a: Vec3, b: Vec3): number {
	return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function cross(a: Vec3, b: Vec3): Vec3 {
	return [
		a[1] * b[2] - a[2] * b[1],
		a[2] * b[0] - a[0] * b[2],
		a[0] * b[1] - a[1] * b[0],
	];
}
function len(a: Vec3): number {
	return Math.hypot(a[0], a[1], a[2]);
}
function norm(a: Vec3, fallback: Vec3 = [0, 1, 0]): Vec3 {
	const l = len(a);
	return l > 1e-8 ? [a[0] / l, a[1] / l, a[2] / l] : fallback;
}
function get3(arr: Float32Array, i: number): Vec3 {
	return [arr[i * 3]!, arr[i * 3 + 1]!, arr[i * 3 + 2]!];
}

/** Right-handed orthonormal basis [side, dir, normal] and bone length. */
export function boneFrame(
	head: Vec3,
	tail: Vec3,
	up: Vec3,
): { side: Vec3; dir: Vec3; normal: Vec3; length: number } {
	const delta = sub(tail, head);
	const length = len(delta);
	const dir: Vec3 = length > 1e-6 ? norm(delta, [0, 0, 1]) : [0, 0, 1];
	const upN = norm(up, Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1]);
	const proj = dot(upN, dir);
	const ortho: Vec3 = [
		upN[0] - proj * dir[0],
		upN[1] - proj * dir[1],
		upN[2] - proj * dir[2],
	];
	const normal =
		len(ortho) > 1e-5
			? norm(ortho)
			: norm(cross(Math.abs(dir[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], dir));
	const side = norm(cross(dir, normal));
	const fixedNormal = norm(cross(side, dir));
	return { side, dir, normal: fixedNormal, length };
}

/**
 * Computes per-bone 3x4 affine matrices (BONE_COUNT * 12 floats) transforming points from
 * `base` rest pose to `target` rest pose, preserving orientation and scaling along bone axis
 * (len1 / len0) and cross-section (`girth[bone]`, default 1.0).
 */
export function buildAffineMatrices(
	base: BoneRest,
	target: BoneRest,
	girth?: Float32Array,
): Float32Array {
	const out = new Float32Array(BONE_COUNT * 12);
	for (let j = 0; j < BONE_COUNT; j++) {
		const h0 = get3(base.head, j);
		const t0 = get3(base.tail, j);
		const u0 = get3(base.up, j);
		const h1 = get3(target.head, j);
		const t1 = get3(target.tail, j);
		const u1 = get3(target.up, j);
		const f0 = boneFrame(h0, t0, u0);
		const f1 = boneFrame(h1, t1, u1);

		const isRigid = j === 0 || j === 10 || j === 11 || j >= DEFORM_BONE_COUNT;
		const sLen =
			isRigid || f0.length < 1e-5
				? 1
				: Math.min(4.0, Math.max(0.25, f1.length / f0.length));
		const sG = isRigid ? 1 : (girth?.[j] ?? 1);

		// R = [f1.side * sG, f1.dir * sLen, f1.normal * sG] * [f0.side, f0.dir, f0.normal]^T
		const cols1: [Vec3, Vec3, Vec3] = [
			[f1.side[0] * sG, f1.side[1] * sG, f1.side[2] * sG],
			[f1.dir[0] * sLen, f1.dir[1] * sLen, f1.dir[2] * sLen],
			[f1.normal[0] * sG, f1.normal[1] * sG, f1.normal[2] * sG],
		];
		const rows0: [Vec3, Vec3, Vec3] = [f0.side, f0.dir, f0.normal];

		const o = j * 12;
		for (let r = 0; r < 3; r++) {
			let tx = 0;
			for (let c = 0; c < 3; c++) {
				const v =
					cols1[0][r]! * rows0[0][c]! +
					cols1[1][r]! * rows0[1][c]! +
					cols1[2][r]! * rows0[2][c]!;
				out[o + r * 4 + c] = v;
				tx += v * h0[c]!;
			}
			out[o + r * 4 + 3] = h1[r]! - tx;
		}
	}
	return out;
}

/** Applies affine LBS to rest vertices `at0`, returning predicted positions. */
export function applyAffineLBS(
	at0: Float32Array,
	of: Uint8Array,
	hold: Uint8Array,
	matrices: Float32Array,
	out?: Float32Array,
): Float32Array {
	const n = at0.length / 3;
	const dst = out ?? new Float32Array(at0.length);
	for (let v = 0; v < n; v++) {
		const px = at0[v * 3]!;
		const py = at0[v * 3 + 1]!;
		const pz = at0[v * 3 + 2]!;
		let x = 0;
		let y = 0;
		let z = 0;
		let total = 0;
		for (let k = 0; k < 4; k++) {
			const w = hold[v * 4 + k]!;
			if (!w) continue;
			const o = of[v * 4 + k]! * 12;
			x +=
				w *
				(matrices[o]! * px +
					matrices[o + 1]! * py +
					matrices[o + 2]! * pz +
					matrices[o + 3]!);
			y +=
				w *
				(matrices[o + 4]! * px +
					matrices[o + 5]! * py +
					matrices[o + 6]! * pz +
					matrices[o + 7]!);
			z +=
				w *
				(matrices[o + 8]! * px +
					matrices[o + 9]! * py +
					matrices[o + 10]! * pz +
					matrices[o + 11]!);
			total += w;
		}
		if (total > 0) {
			const inv = 1 / total;
			dst[v * 3] = x * inv;
			dst[v * 3 + 1] = y * inv;
			dst[v * 3 + 2] = z * inv;
		} else {
			dst[v * 3] = px;
			dst[v * 3 + 1] = py;
			dst[v * 3 + 2] = pz;
		}
	}
	return dst;
}

/** Transforms bone `rest` positions using a `parent -> child` forward-kinematics rotation delta. */
export function rotateBoneChain(
	base: BoneRest,
	rotations: Record<number, Vec3>, // bone index -> [rx, ry, rz] Euler XYZ in radians (local space around bone head)
): { positions: Float32Array; matrices: Float32Array } {
	const mats = new Float32Array(BONE_COUNT * 12);
	const pos = new Float32Array(BONE_COUNT * 3);
	const quatFromEuler = ([rx, ry, rz]: Vec3): [
		number,
		number,
		number,
		number,
	] => {
		const cx = Math.cos(rx * 0.5);
		const sx = Math.sin(rx * 0.5);
		const cy = Math.cos(ry * 0.5);
		const sy = Math.sin(ry * 0.5);
		const cz = Math.cos(rz * 0.5);
		const sz = Math.sin(rz * 0.5);
		return [
			sx * cy * cz + cx * sy * sz,
			cx * sy * cz - sx * cy * sz,
			cx * cy * sz + sx * sy * cz,
			cx * cy * cz - sx * sy * sz,
		];
	};
	const mat3FromQuat = ([x, y, z, w]: [
		number,
		number,
		number,
		number,
	]): number[] => [
		1 - 2 * (y * y + z * z),
		2 * (x * y - z * w),
		2 * (x * z + y * w),
		2 * (x * y + z * w),
		1 - 2 * (x * x + z * z),
		2 * (y * z - x * w),
		2 * (x * z - y * w),
		2 * (y * z + x * w),
		1 - 2 * (x * x + y * y),
	];
	const mulMat3 = (a: number[], b: number[]): number[] => {
		const out = Array.from<number>({ length: 9 });
		for (let r = 0; r < 3; r++)
			for (let c = 0; c < 3; c++)
				out[r * 3 + c] =
					a[r * 3]! * b[c]! +
					a[r * 3 + 1]! * b[3 + c]! +
					a[r * 3 + 2]! * b[6 + c]!;
		return out;
	};
	const mulVec = (m: number[], v: Vec3): Vec3 => [
		m[0]! * v[0] + m[1]! * v[1] + m[2]! * v[2],
		m[3]! * v[0] + m[4]! * v[1] + m[5]! * v[2],
		m[6]! * v[0] + m[7]! * v[1] + m[8]! * v[2],
	];

	const worldRot: number[][] = [];
	const worldPos: Vec3[] = [];
	for (let j = 0; j < BONE_COUNT; j++) {
		const p = BONE_PARENTS[j]!;
		const h0 = get3(base.head, j);
		const localR = rotations[j]
			? mat3FromQuat(quatFromEuler(rotations[j]!))
			: [1, 0, 0, 0, 1, 0, 0, 0, 1];
		if (p < 0) {
			worldRot[j] = localR;
			worldPos[j] = h0;
		} else {
			const hp0 = get3(base.head, p);
			const offset = mulVec(worldRot[p]!, sub(h0, hp0));
			worldPos[j] = [
				worldPos[p]![0] + offset[0],
				worldPos[p]![1] + offset[1],
				worldPos[p]![2] + offset[2],
			];
			worldRot[j] = mulMat3(worldRot[p]!, localR);
		}
		const r = worldRot[j]!;
		const wp = worldPos[j]!;
		pos[j * 3] = wp[0];
		pos[j * 3 + 1] = wp[1];
		pos[j * 3 + 2] = wp[2];
		const o = j * 12;
		const t = sub(wp, mulVec(r, h0));
		for (let row = 0; row < 3; row++) {
			mats[o + row * 4] = r[row * 3]!;
			mats[o + row * 4 + 1] = r[row * 3 + 1]!;
			mats[o + row * 4 + 2] = r[row * 3 + 2]!;
			mats[o + row * 4 + 3] = t[row]!;
		}
	}
	return { positions: pos, matrices: mats };
}
