import type { FamilyName } from "./model";
import type { BoneRots } from "./pose";
import { BONE_INDEX as B, type BoneRest, rotateBoneChain } from "./rig";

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
	const drop = sit
		? Math.min(y(B.pelvis) - 0.239 * h, dz * 0.78)
		: (rest.bellyClearance ?? 0.45 * h) + 0.004 * h;
	const pitch = sit
		? Math.atan2(dy, dz) -
			Math.asin(Math.min(0.94, (dy + drop - 0.018 * h) / Math.hypot(dy, dz)))
		: 0;
	const r: BoneRots = {
		[B.pelvis]: [pitch, 0, 0],
		[B.scapula_l]: [-pitch, 0, 0],
		[B.scapula_r]: [-pitch, 0, 0],
		[B.neck1]: [sit ? -pitch * 0.6 : 0.24, 0, 0],
		[B.neck2]: [sit ? -pitch * 0.28 : 0.14, 0, 0],
		[B.head]: [sit ? -pitch * 0.12 : -0.28, 0, 0],
	};
	// Keep a natural curl, lay long, straight tails to one side.
	const curl = z(B.tail5) > z(B.tail1) + 0.03 * h;
	r[B.tail1] = [-pitch, 0, 0];
	if (!curl) {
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
						(0.086 * h - tailY) / (length * (1.2 + (B.tail5 - k) * 0.49)),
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
		let reach = -0.07 * h;
		if (front) {
			const a = link(rest, j).len,
				b = link(rest, j + 1).len;
			const elbow = Math.max(0.076 * h, height - a + 0.012 * h);
			const span = (length: number, vertical: number) =>
				Math.sqrt(Math.max(0, length * length - vertical * vertical));
			reach = sit
				? 0.055 * h
				: span(b, elbow - wrist) - span(a, height - elbow);
		}
		plant(rest, r, j, front, front ? 0 : pitch, distal, reach, height - wrist);
	}
	return { rotations: r, rootOffsetY: -drop };
}

export function walkPose(
	rest: BoneRest,
	h: number,
	stride: number,
	cycle: number,
) {
	const t = cycle * 2 * Math.PI;
	const rootOffsetY = (-0.044 + 0.007 * Math.cos(2 * t)) * h;
	const r: BoneRots = {
		[B.neck1]: [-0.038 * Math.sin(2 * t), 0.036 * Math.sin(t), 0],
		[B.head]: [0.036 * Math.sin(2 * t), 0, 0],
		[B.tail1]: [0.04 * Math.cos(t), 0.11 * Math.sin(t), 0],
		[B.tail2]: [0, 0.08 * Math.sin(t - 0.6), 0],
	};
	const steps = legs.map((leg) => {
		const p = (((cycle + leg.phase) % 1) + 1) % 1;
		const u = Math.max(0, p - walkDuty) / (1 - walkDuty);
		const f = p <= walkDuty ? 1 - (2 * p) / walkDuty : -Math.cos(Math.PI * u);
		const scap = leg.front ? -0.22 * f : 0;
		if (leg.front) r[leg.joint - 1] = [scap, 0, 0];
		return { ...leg, f, scap, lift: 0.102 * h * Math.sin(Math.PI * u) ** 2 };
	});
	const fk = rotateBoneChain(rest, r).positions;
	for (const { joint: j, front, f, scap, lift } of steps) {
		const c = link(rest, j + 2);
		const distal = c.angle - (front ? 0.24 : 0.3) * f;
		const ankle = (j + 3) * 3;
		const dx =
			rest.head[ankle + 2]! +
			stride * walkDuty * 0.5 * f +
			c.len * Math.sin(distal) -
			fk[j * 3 + 2]!;
		const drop =
			fk[j * 3 + 1]! +
			rootOffsetY -
			rest.head[ankle + 1]! -
			lift -
			c.len * Math.cos(distal);
		plant(rest, r, j, front, scap, distal, dx, drop);
	}
	return { rotations: r, rootOffsetY };
}
