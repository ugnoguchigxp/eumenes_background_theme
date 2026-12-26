import { Euler, Matrix4 } from "three";
import type { MadeAnimal } from "./animal";
import type { FamilyName } from "./model";
import type { BoneRots } from "./pose";
import {
	BONE_INDEX as B,
	BONE_PARENTS,
	type BoneRest,
	rotateBoneChain,
} from "./rig";

// Each chain is ordered from its proximal joint to the foot. Pitch is measured
// from -Y towards -Z. All four links retain the animal's own rest inclination.
export const legs = [
	{ joint: B.upper_arm_l, toe: "front_toe_l", front: true, phase: 0 },
	{ joint: B.upper_arm_r, toe: "front_toe_r", front: true, phase: 0.5 },
	{ joint: B.thigh_l, toe: "hind_toe_l", front: false, phase: 0.25 },
	{ joint: B.thigh_r, toe: "hind_toe_r", front: false, phase: 0.75 },
] as const;
export const walkDuty = 5 / 8;

function link(rest: BoneRest, j: number) {
	const i = j * 3;
	const y = rest.head[i + 1]! - rest.tail[i + 1]!;
	const z = rest.head[i + 2]! - rest.tail[i + 2]!;
	return { len: Math.hypot(y, z), angle: Math.atan2(z, y) };
}

function plant(
	rest: BoneRest,
	r: BoneRots,
	j: number,
	front: boolean,
	parent: number,
	distal: number,
	dx: number,
	drop: number,
) {
	const a = link(rest, j),
		b = link(rest, j + 1),
		c = link(rest, j + 2);
	const d = Math.min(
		a.len + b.len,
		Math.max(Math.abs(a.len - b.len), Math.hypot(dx, drop), 1e-7),
	);
	const acos = (x: number) => Math.acos(Math.max(-1, Math.min(1, x)));
	const sign = front ? 1 : -1;
	const upper =
		-Math.atan2(dx, drop) +
		sign * acos((a.len ** 2 + d * d - b.len ** 2) / (2 * a.len * d));
	const elbow =
		-sign * acos((d * d - a.len ** 2 - b.len ** 2) / (2 * a.len * b.len));
	r[j] = [upper - a.angle - parent, 0, 0];
	r[j + 1] = [elbow - b.angle + a.angle, 0, 0];
	r[j + 2] = [distal - (upper + elbow) - c.angle + b.angle, 0, 0];
	r[j + 3] = [c.angle - distal, 0, 0];
}

export function restPose(
	rest: BoneRest,
	family: FamilyName,
	h: number,
	pose: "sit" | "lie",
) {
	const y = (j: number) => rest.head[j * 3 + 1]!;
	const z = (j: number) => rest.head[j * 3 + 2]!;
	const sit = pose === "sit" && family === "carnivore";
	const dz = z(B.scapula_l) - z(B.pelvis),
		dy = y(B.scapula_l) - y(B.pelvis);
	const curl = z(B.tail5) > z(B.tail1) + 0.03 * h;
	const drop = sit
		? (rest.seatedDrop ?? Math.min(y(B.pelvis) - 0.239 * h, dz * 0.88))
		: (rest.bellyClearance ?? 0.45 * h) + 0.004 * h;
	// Allow the lower back to round independently of the rib cage. Solve
	// the pitch of the curved chain from the desired shoulder height.
	const arch = sit ? Math.min(0.48, (0.58 * drop) / dz) : 0;
	const r: BoneRots = {
		[B.spine1]: [arch * 0.18, 0, 0],
		[B.spine2]: [arch * 0.47, 0, 0],
		[B.spine3]: [arch * 0.35, 0, 0],
	};
	let pitch = 0;
	if (sit) {
		const shaped = rotateBoneChain(rest, r).positions;
		const sy = shaped[B.scapula_l * 3 + 1]! - y(B.pelvis);
		const sz = shaped[B.scapula_l * 3 + 2]! - z(B.pelvis);
		pitch =
			Math.atan2(sy, sz) -
			Math.asin(Math.min(0.96, (dy + drop - 0.004 * h) / Math.hypot(sy, sz)));
	}
	const chest = pitch + arch;
	r[B.pelvis] = [pitch, 0, 0];
	r[B.scapula_l] = r[B.scapula_r] = [-chest, 0, 0];
	r[B.neck1] = [sit ? -chest * 0.44 : 0.24, 0, 0];
	r[B.neck2] = [sit ? -chest * 0.36 : 0.14, 0, 0];
	r[B.head] = [sit ? -chest * 0.2 : -0.28, 0, 0];
	// Keep a natural curl, lay long, straight tails to one side.
	r[B.tail1] = [-pitch, 0, 0];
	if (!curl) {
		const clearance = rest.tailClearance
			? rest.tailClearance * (sit ? 1 : 0.58)
			: 0.086 * h;
		let prev = pitch,
			tailY = y(B.tail1) - drop + Math.sin(pitch) * (z(B.pelvis) - z(B.tail1));
		for (let k = B.tail1; k <= B.tail5; k++) {
			const angle = Math.atan2(
				rest.tail[k * 3 + 1]! - y(k),
				z(k) - rest.tail[k * 3 + 2]!,
			);
			const length = link(rest, k).len;
			const target = Math.asin(
				Math.max(
					-0.69,
					Math.min(
						0,
						(clearance - tailY) / (length * (1.2 + (B.tail5 - k) * 0.49)),
					),
				),
			);
			tailY += length * Math.sin(target);
			const delta = target - angle;
			r[k] = [delta - prev, k === B.tail1 ? 0.38 : 0.08, 0];
			prev = delta;
		}
	}
	const fk = rotateBoneChain(rest, r).positions;
	for (const { joint: j, front } of legs) {
		const height = fk[j * 3 + 1]! - drop;
		const distal =
			front && sit
				? -0.19
				: front
					? height < 0.15 * h
						? -1.8
						: -1.51
					: -1.642;
		const wrist = y(j + 3) + link(rest, j + 2).len * Math.cos(distal);
		// Bring the hock under the knee when the hips settle. Extending
		// the hock behind the pelvis here folds the thigh into the calf.
		let reach = (sit ? 0.046 : family === "carnivore" ? -0.036 : -0.07) * h;
		if (front) {
			const a = link(rest, j).len,
				b = link(rest, j + 1).len;
			const elbow = Math.max(0.076 * h, height - a + 0.012 * h);
			const span = (length: number, vertical: number) =>
				Math.sqrt(Math.max(0, length * length - vertical * vertical));
			reach = sit
				? -0.032 * h
				: span(b, elbow - wrist) - span(a, height - elbow);
		}
		plant(rest, r, j, front, front ? 0 : pitch, distal, reach, height - wrist);
	}
	return { rotations: r, rootOffsetY: -drop };
}

/** Fit the seat to the finished coat, including the underside of the
 * tail. Changing the height changes the pelvic angle, so evaluate the
 * resulting contact again. Reuse the chosen drop in all six clips. */
export function seatHeight(a: MadeAnimal) {
	const { rest, at, of, hold, anat, shoulderHeight: h } = a;
	if (a.family !== "carnivore") return;
	const limit =
		(rest.head[B.scapula_l * 3 + 2]! - rest.head[B.pelvis * 3 + 2]!) * 0.88;
	// Only the underside of the pelvis and tail constrain this rotation.
	const ids: number[] = [];
	for (let i = 0; i < at.length / 3; i++) {
		const part = anat[5 * i + 3];
		if ((part === 0 && anat[5 * i]! < 0.32) || part === 3) ids.push(i);
	}
	for (let n = 0; n < 6; n++) {
		const pose = restPose(rest, a.family, h, "sit");
		const m = rotateBoneChain(rest, pose.rotations).matrices;
		let low = Infinity;
		for (const v of ids) {
			let y = 0;
			for (let k = 4 * v; k < 4 * v + 4; k++) {
				const w = hold[k]!;
				if (!w) continue;
				const j = of[k]! * 12 + 4;
				y +=
					w *
					(m[j]! * at[v * 3]! +
						m[j + 1]! * at[v * 3 + 1]! +
						m[j + 2]! * at[v * 3 + 2]! +
						m[j + 3]!);
			}
			low = Math.min(low, y / 255);
		}
		const gap = low + pose.rootOffsetY;
		if (Math.abs(gap) < h * 0.0006) break;
		rest.seatedDrop = Math.min(limit, -pose.rootOffsetY + 0.78 * gap);
	}
}

// Smooth the paw's path in world space. The paw is already at rest at
// touch-down and toe-off, even while the shoulders travel over it.
function smooth(t: number) {
	const u = Math.min(1, Math.max(0, t));
	return u * u * (3 - 2 * u);
}

/** Integrated speed in strides. During the last steps each paw aims
 * at the middle of its own next stance, including any braking. */
export function walkDistance(cycle: number, stop = Infinity) {
	if (cycle <= stop - 1.5) return cycle;
	const u = Math.min(1, (cycle - stop + 1.5) / 1.5);
	return stop - 1.5 + 1.5 * (u - u ** 3 + u ** 4 / 2);
}

// Convert the planar solution to local XYZ rotations. Remove the parent's
// pitch, yaw and roll before leaning the whole leg towards its support point.
// Cancel the lean at the paw, keeping the pad flat through stance.
function alignLeg(
	r: BoneRots,
	fk: ReturnType<typeof rotateBoneChain>,
	j: number,
	lean: number,
	fold: number,
) {
	const m = fk.matrices,
		k = BONE_PARENTS[j]! * 12;
	const basis = new Matrix4().set(
		m[k]!,
		m[k + 4]!,
		m[k + 8]!,
		0,
		m[k + 1]!,
		m[k + 5]!,
		m[k + 9]!,
		0,
		m[k + 2]!,
		m[k + 6]!,
		m[k + 10]!,
		0,
		0,
		0,
		0,
		1,
	);
	const x = new Matrix4(),
		z = new Matrix4();
	const set = (index: number) => {
		const e = new Euler().setFromRotationMatrix(basis);
		r[index] = [e.x, e.y, e.z];
	};
	const ankle = r[j + 3]![0];
	basis.multiply(z.makeRotationZ(lean)).multiply(x.makeRotationX(r[j]![0]));
	set(j);
	basis
		.makeRotationX(ankle)
		.multiply(z.makeRotationZ(-lean))
		.multiply(x.makeRotationX(fold));
	set(j + 3);
}

/** Pose adjustments are applied before solving the contacts. Extension
 * is a constant stance offset in shoulder heights, not a moving paw. */
type WalkStyle = {
	prance?: number;
	swingScale?: number;
	swayScale?: number;
	lower?: number;
	bow?: number;
	extension?: number;
};

export function walkPose(
	rest: BoneRest,
	h: number,
	stride: number,
	cycle: number,
	stop = Infinity,
	breath = 0,
	style: WalkStyle = {},
) {
	const t = cycle * 2 * Math.PI;
	const pace = 1 - smooth((cycle - stop + 1.42) / 1.65);
	const distance = walkDistance(cycle, stop);
	const {
		prance = 0,
		swingScale = 1,
		swayScale = 1,
		lower = 0,
		bow = 0,
		extension = 0,
	} = style;
	const sway = Math.sin(t - 0.36) * pace * swayScale;
	const twist = Math.cos(t - 0.36) * pace * swayScale;
	// Withers and croup crest half a step apart. Roll follows the
	// weight-bearing side while the spine absorbs the pelvis's yaw.
	const rise = Math.cos(2 * t - 0.72) * pace * swayScale;
	const pitch = 0.031 * rise;
	// The brisk extra rise peaks as the forepaw comes through.
	const spring = -0.028 * Math.cos(2 * t - 0.56) * pace * prance;
	const slope =
		bow *
		Math.atan2(
			0.445 * h,
			rest.head[3 * B.scapula_l + 2]! - rest.head[3 * B.pelvis + 2]!,
		);
	const brake =
		smooth((cycle - stop + 1.35) / 0.86) - smooth((cycle - stop + 0.49) / 0.83);
	let rootOffsetY = h * (-0.012 - 0.043 * pace + 0.014 * rise + spring - lower);
	const r: BoneRots = {
		[B.pelvis]: [pitch + slope, 0.053 * sway, -0.055 * twist],
		[B.spine1]: [0, -0.039 * sway, 0],
		[B.spine2]: [
			0.022 * brake - 0.012 * breath,
			-0.024 * sway + 0.023 * twist,
			0.046 * twist,
		],
		[B.chest]: [-pitch + 0.012 * breath, -0.028 * twist, 0.052 * sway],
		[B.neck1]: [
			0.084 * pace + 0.032 * Math.sin(2 * t - 0.7) * pace,
			0.029 * twist,
			-0.027 * sway,
		],
		[B.neck2]: [0.04 * pace, 0, 0],
		[B.head]: [
			-0.109 * pace - 0.026 * Math.sin(2 * t - 1.26) * pace,
			-0.021 * twist,
			-0.013 * sway,
		],
		[B.tail1]: [0.035 * twist - pitch, -0.14 * sway, 0],
		[B.tail2]: [0.024 * sway, -0.102 * Math.sin(t - 1.04) * pace, 0],
		[B.tail4]: [0, -0.076 * Math.sin(t - 1.86) * pace, 0],
	};
	const steps = legs.map(({ joint: j, front, phase }) => {
		const landed = Math.floor(cycle + phase) - phase;
		const u = Math.max(0, cycle - landed - walkDuty) / (1 - walkDuty);
		// Leave the last foot of each pair a little ahead of its mate.
		// Never lift an already planted paw just to square the stance.
		const last = Math.floor(stop + phase) - phase;
		const target = (contact: number) =>
			contact < last
				? walkDistance(contact + walkDuty / 2, stop)
				: walkDistance(stop, stop) + 0.145 * (last + 0.5 - stop);
		const start = target(landed);
		const travel = target(landed + 1) - start;
		const swing = Math.sin(Math.PI * u) ** 2 * Math.sqrt(Math.max(0, travel));
		// Bring the wrist forward while the toes are still folded. The offset
		// and its derivative vanish before the paw accepts weight.
		const show = front ? swing * prance : 0;
		const reach =
			stride * (start - distance + travel * smooth(u)) +
			h * (show * 0.136 + (front ? extension : 0));
		const f = reach / ((stride * walkDuty) / 2);
		if (front)
			r[j - 1] = [
				-0.43 * f +
					0.067 * f * f -
					0.064 * swing -
					0.11 * show -
					slope -
					0.2 * bow,
				0,
				0,
			];
		const c = link(rest, j + 2);
		const distal =
			c.angle -
			(front ? 0.435 : 0.43) * f +
			(front ? 0.065 * f * f : 0) +
			(front ? 0.24 : 0.11) * swing +
			0.44 * show -
			(front ? 0.98 * bow : 0);
		const height =
			(front ? 0.144 : 0.128) * swingScale + (front ? 0.163 : 0.041) * prance;
		const lift = h * swing * height * (1.15 - 0.3 * u);
		return {
			j,
			front,
			c,
			reach,
			lift,
			distal,
			fold:
				((front ? 0.56 : 0.41) * swing * swingScale + 0.37 * show) *
				(1.34 - 1.36 * u),
		};
	});
	const fk = rotateBoneChain(rest, r);
	const goals = steps.map(({ j, front, c, reach, lift, distal, fold }) => {
		const ankle = (j + 3) * 3,
			upper = j * 3;
		const dx = rest.head[ankle]! - fk.positions[upper]!;
		const span = rest.head[ankle]! - rest.head[upper]!;
		const dz =
			rest.head[ankle + 2]! +
			reach +
			c.len * Math.sin(distal) -
			fk.positions[upper + 2]!;
		const drop = fk.positions[upper + 1]! - rest.head[ankle + 1]! - lift;
		const wrist = c.len * Math.cos(distal);
		// Keep some flex at full extension. Share any required lowering
		// across the body instead of clipping the reach of a planted paw.
		const max = (link(rest, j).len + link(rest, j + 1).len) * 0.994;
		const vertical = Math.sqrt(Math.max(0, max * max - dz * dz)) + wrist;
		const limit =
			Math.sqrt(Math.max(0, vertical * vertical + span * span - dx * dx)) -
			drop;
		const soft = Math.max(0, 0.012 * h - Math.abs(rootOffsetY - limit));
		rootOffsetY = Math.min(rootOffsetY, limit) - (soft * soft) / (0.048 * h);
		return { j, front, dx, span, dz, drop, wrist, distal, fold };
	});
	for (const { j, front, dx, span, dz, drop, wrist, distal, fold } of goals) {
		const down = drop + rootOffsetY;
		const vertical = Math.sqrt(
			Math.max(0, down * down + dx * dx - span * span),
		);
		const lean = Math.atan2(dx, down) - Math.atan2(span, vertical);
		plant(rest, r, j, front, 0, distal, dz, vertical - wrist);
		alignLeg(r, fk, j, lean, fold);
	}
	return { rotations: r, rootOffsetY, walking: pace };
}
