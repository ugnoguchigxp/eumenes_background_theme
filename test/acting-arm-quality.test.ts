/**
 * Cross-action guard test for forearm-trunk clearance, wrist swing angle limits,
 * sleeve deformation integrity, and castOf() default bag behavior.
 */
import { expect, test } from "bun:test";
import { Matrix4, Quaternion, Vector3 } from "three";
import { settled } from "../scripts/people/asked";
import { dresser } from "../scripts/people/dress";
import { bent, moved } from "../scripts/people/rig";
import { understood } from "../scripts/people/understood";
import { acting } from "../scripts/play/acting/act";
import { builtOf } from "../scripts/play/acting/built";
import { handFor } from "../scripts/play/acting/gestures";
import { castOf } from "../scripts/play/acting/index";
import { deepIn } from "../scripts/play/acting/trunk";
import { Bones } from "../scripts/play/acting/turns";
import { GESTURES, gestures } from "../src/play/gestures";
import { model } from "./people.fixture";

const d = dresser(model);
const around = {
	groundAt: () => 0,
	prop: () => ({ at: [0, 0, 0] as [number, number, number], yaw: 0 }),
	person: () => ({ at: [0, 0] as [number, number], eyes: 1.5, yaw: 0 }),
};
const baseNow = {
	at: [0, 0] as [number, number],
	yaw: 0,
	stands: true,
	pace: 0,
	step: 0,
	wears: {},
};

const archetypes = [
	{
		label: "slim-woman-cardigan",
		asked: {
			seed: 4,
			sex: -0.8,
			age: 28,
			wear: {
				top: "shirt",
				over: "cardigan",
				bottom: "longSkirt",
				slung: "none",
			},
		},
		sleeve: "cardigan",
	},
	{
		label: "avg-man-blazer",
		asked: {
			seed: 3,
			sex: 1,
			age: 40,
			wear: {
				top: "shirt",
				over: "blazer",
				bottom: "straight",
				slung: "none",
			},
		},
		sleeve: "blazer",
	},
	{
		label: "heavy-man-blazer",
		asked: {
			seed: 9,
			sex: 1,
			age: 46,
			body: { weight: 1.8 },
			wear: {
				top: "shirt",
				over: "blazer",
				bottom: "straight",
				slung: "none",
			},
		},
		sleeve: "blazer",
	},
] as const;

const establishedGestures = [
	"bow",
	"wave",
	"point",
	"beckon",
	"clap",
	"cheer",
	"pray",
	"think",
	"shake-head",
	"refuse",
	"thumbs-up",
	"thumbs-down",
	"fist-pump",
	"clench",
	"stamp",
	"despair",
	"shy",
	"pose",
	"cheek",
	"whisper",
	"call-out",
	"brood",
	"laugh",
	"weep",
	"relief",
	"doze",
	"myself",
	"face-palm",
	"listen",
	"shrug",
	"count",
	"so-big",
	"peer",
	"hush",
	"kneel",
	"search",
	"stretch",
	"one-foot",
] as const;

const bearings = ["folded", "clasped", "hips", "behind"] as const;
const startles = ["back", "flinch", "flat"] as const;

function wristSwingDeg(
	q: Quaternion,
	joints: Float32Array,
	elbowIdx: number,
	handIdx: number,
) {
	const axis = new Vector3()
		.fromArray(joints, handIdx * 3)
		.sub(new Vector3().fromArray(joints, elbowIdx * 3))
		.normalize();
	const spin = 2 * Math.atan2(new Vector3(q.x, q.y, q.z).dot(axis), q.w);
	const qTwist = new Quaternion().setFromAxisAngle(axis, spin);
	const qSwing = q.clone().multiply(qTwist.invert());
	return (2 * Math.acos(Math.min(1, Math.abs(qSwing.w))) * 180) / Math.PI;
}

function checkSleeve(
	garment: { at: Float32Array; of: Uint8Array; hold: Uint8Array },
	joints: Float32Array,
	mats: Matrix4[],
) {
	const pos = bent(garment.at, garment, mats);
	for (let i = 0; i < pos.length; i++) {
		if (!Number.isFinite(pos[i]!)) return { nan: true, uBad: 100, fBad: 100 };
	}
	const jpos = (name: string) => {
		const i = d.rig.names.indexOf(name);
		return new Vector3().fromArray(joints, i * 3).applyMatrix4(mats[i]!);
	};
	let uBadMax = 0;
	let fBadMax = 0;
	const tmp = new Vector3();
	for (const side of ["left", "right"] as const) {
		const ai = d.rig.names.indexOf(`${side}_arm`);
		const ati = d.rig.names.indexOf(`${side}_arm_twist`);
		const ei = d.rig.names.indexOf(`${side}_elbow`);
		const hi = d.rig.names.indexOf(`${side}_hand`);
		const a = jpos(`${side}_arm`);
		const e = jpos(`${side}_elbow`);
		const h = jpos(`${side}_hand`);
		const uAxis = e.clone().sub(a);
		const fAxis = h.clone().sub(e);
		const uLen = uAxis.length();
		const fLen = fAxis.length();
		uAxis.divideScalar(uLen);
		fAxis.divideScalar(fLen);
		const a0 = new Vector3().fromArray(joints, ai * 3);
		const e0 = new Vector3().fromArray(joints, ei * 3);
		const h0 = new Vector3().fromArray(joints, hi * 3);
		const u0 = e0.clone().sub(a0).normalize();
		const f0 = h0.clone().sub(e0).normalize();
		const uSet = new Set([ai, ati]);
		const fSet = new Set([
			ei,
			d.rig.names.indexOf(`${side}_forearm_twist`),
			d.rig.names.indexOf(`${side}_forearm_wrist`),
		]);
		let uTot = 0;
		let uBad = 0;
		let fTot = 0;
		let fBad = 0;
		for (let v = 0; v < garment.at.length / 3; v++) {
			let uw = 0;
			let fw = 0;
			for (let k = 0; k < 4; k++) {
				const b = garment.of[v * 4 + k]!;
				const w = garment.hold[v * 4 + k]! / 255;
				if (uSet.has(b)) uw += w;
				if (fSet.has(b)) fw += w;
			}
			if (uw > 0.7) {
				const s = tmp
					.fromArray(garment.at, v * 3)
					.sub(a0)
					.dot(u0);
				if (s > 0.05 && s < uLen - 0.04) {
					uTot++;
					const p1 = new Vector3().fromArray(pos, v * 3).sub(a);
					const r = p1.addScaledVector(uAxis, -p1.dot(uAxis)).length();
					if (r < 0.022) uBad++;
				}
			}
			if (fw > 0.7) {
				const s = tmp
					.fromArray(garment.at, v * 3)
					.sub(e0)
					.dot(f0);
				if (s > 0.04 && s < fLen - 0.01) {
					fTot++;
					const p1 = new Vector3().fromArray(pos, v * 3).sub(e);
					const r = p1.addScaledVector(fAxis, -p1.dot(fAxis)).length();
					if (r < 0.018) fBad++;
				}
			}
		}
		if (uTot) uBadMax = Math.max(uBadMax, (uBad / uTot) * 100);
		if (fTot) fBadMax = Math.max(fBadMax, (fBad / fTot) * 100);
	}
	return { nan: false, uBad: uBadMax, fBad: fBadMax };
}

test("established gestures, bearings, and startles stay clear of trunk, keep wrist bend anatomical, and preserve sleeves", () => {
	const failures: string[] = [];
	const spineIdx = d.rig.names.indexOf("spine_2");
	const hipsIdx = d.rig.names.indexOf("hips");

	for (const { label, asked, sleeve } of archetypes) {
		const person = settled(understood(asked));
		const dr = d.dress(person);
		const built = builtOf(d.rig, dr);
		const act = acting(built, () => {
			throw new Error("no wear");
		});
		const garment = dr.pieces.find((p) => p.name === sleeve)!;
		const idleMats = moved(d.rig, dr.made.joints, built.idle.at(0));
		const idleSpine = idleMats[spineIdx]!;
		const idleHipsY = new Vector3()
			.fromArray(dr.made.joints, hipsIdx * 3)
			.applyMatrix4(idleMats[hipsIdx]!).y;

		const actions: {
			name: string;
			now: (t: number) => Record<string, unknown>;
			times: number[];
			maxWrist: number;
			maxDeep: number;
			around?: Record<string, unknown>;
		}[] = [
			...bearings.map((b) => ({
				name: `bearing:${b}`,
				now: () => ({
					...baseNow,
					manners: { arms: [{ how: b, much: 1 }], stand: [], head: [] },
				}),
				times: [1.0],
				maxWrist: b === "folded" ? 60 : 72,
				maxDeep: 0.015,
			})),
			{
				name: "bearing:folded-turned",
				now: () => ({
					...baseNow,
					looks: { at: "it", how: 1 },
					manners: { arms: [{ how: "folded", much: 1 }], stand: [], head: [] },
				}),
				times: [1.0],
				maxWrist: 60,
				maxDeep: 0.015,
				around: {
					...around,
					seen: () => new Vector3(-2, 1.5, 0.2),
				},
			},
			...establishedGestures.map((how) => ({
				name: `gesture:${how}`,
				now: (t: number) => ({
					...baseNow,
					gesture: { how, since: t, long: 2.4 },
				}),
				times: [0.4, 0.9, 1.4, 1.9],
				maxWrist: how === "think" ? 80 : 72,
				maxDeep: how === "bow" ? 0.032 : 0.015,
			})),
			...startles.map((how) => ({
				name: `startle:${how}`,
				now: (t: number) => ({
					...baseNow,
					startle: { how, since: t, long: 2.0 },
				}),
				times: [0.25, 0.6, 1.0, 1.4],
				maxWrist: how === "flat" ? 85 : 72,
				maxDeep: 0.015,
			})),
		];

		for (const action of actions) {
			for (const t of action.times) {
				const out = act(
					action.now(t) as never,
					t,
					(action.around ?? around) as never,
				);
				const mats = moved(d.rig, dr.made.joints, out.stance);
				const toTrunk = idleSpine
					.clone()
					.multiply(mats[spineIdx]!.clone().invert());
				const jpos = (name: string) => {
					const i = d.rig.names.indexOf(name);
					return new Vector3()
						.fromArray(dr.made.joints, i * 3)
						.applyMatrix4(mats[i]!);
				};
				const currentHipsY = new Vector3()
					.fromArray(dr.made.joints, hipsIdx * 3)
					.applyMatrix4(mats[hipsIdx]!).y;
				let deep = -Infinity;
				let maxWrist = 0;
				for (const side of ["left", "right"] as const) {
					const e = jpos(`${side}_elbow`);
					const h = jpos(`${side}_hand`);
					for (let k = 1; k <= 10; k++) {
						const rawPt = e.clone().lerp(h, k / 10);
						const pt = rawPt.clone().applyMatrix4(toTrunk);
						if (rawPt.y > currentHipsY + 0.08 && pt.y > idleHipsY + 0.04)
							deep = Math.max(deep, deepIn(built.trunk, pt));
					}
					const q = out.stance.turns.get(`${side}_hand`) ?? new Quaternion();
					const w = wristSwingDeg(
						q,
						dr.made.joints,
						d.rig.names.indexOf(`${side}_elbow`),
						d.rig.names.indexOf(`${side}_hand`),
					);
					maxWrist = Math.max(maxWrist, w);
				}
				const s = checkSleeve(garment, dr.made.joints, mats);
				if (deep > action.maxDeep)
					failures.push(
						`${label} ${action.name}@${t}: deep=${(deep * 1000).toFixed(1)}mm`,
					);
				if (maxWrist > action.maxWrist)
					failures.push(
						`${label} ${action.name}@${t}: wrist=${maxWrist.toFixed(1)}°`,
					);
				if (s.nan || s.uBad >= 5 || s.fBad >= 5)
					failures.push(
						`${label} ${action.name}@${t}: sleeve nan=${s.nan} u=${s.uBad.toFixed(1)}% f=${s.fBad.toFixed(1)}%`,
					);
			}
		}
	}

	expect(failures).toEqual([]);
}, 60000);

test("castOf defaults wear.slung to none when omitted, while respecting explicit requests", () => {
	for (let seed = 0; seed <= 30; seed++) {
		const p = castOf({
			seed,
			wear: { top: "shirt", over: "blazer", bottom: "straight" },
		});
		expect(p.wear.slung).toBe("none");
	}
	const explicit = castOf({
		seed: 3,
		wear: { top: "shirt", slung: "rucksack" },
	});
	expect(explicit.wear.slung).toBe("rucksack");
});

test("point aims accurately at near, far, high, low, and side targets without overextending", () => {
	const person = settled(understood(archetypes[1].asked));
	const dr = d.dress(person);
	const built = builtOf(d.rig, dr);
	const act = acting(built, () => {
		throw new Error("no wear");
	});
	const deg = (rad: number) => (rad * 180) / Math.PI;
	const targets: [string, Vector3, boolean][] = [
		["close-eye", new Vector3(0, 1.6, 0.85), true],
		["close-high", new Vector3(0, 1.85, 0.85), true],
		["close-chest", new Vector3(0, 1.3, 0.85), true],
		["far-mid", new Vector3(0.4, 1.3, 3.5), false],
		["far-high", new Vector3(0.5, 2.8, 3.0), false],
		["far-low", new Vector3(0.5, 0.3, 2.5), false],
		["side-left", new Vector3(2.0, 1.5, 1.0), false],
		["side-right", new Vector3(-2.0, 1.5, 1.0), false],
	];
	for (const [label, target, isClose] of targets) {
		const t = GESTURES.point.long * 0.5;
		const out = act(
			{
				...baseNow,
				gesture: {
					how: "point",
					to: "it",
					since: t,
					long: GESTURES.point.long,
				},
			} as never,
			4 + t,
			{ ...around, seen: () => target } as never,
		);
		const side = handFor({ how: "point" }, undefined, built.seed, target);
		const e = out.bones.at(`${side}_elbow`);
		const h = out.bones.at(`${side}_hand`);
		const foreDir = h.clone().sub(e).normalize();
		const handDir = built.hands[side].fingers
			.clone()
			.applyQuaternion(out.bones.turn(`${side}_hand`))
			.normalize();
		const idxDir = out.bones
			.at(`${side}_hand_index_3`)
			.sub(out.bones.at(`${side}_hand_index_1`))
			.normalize();
		const wristBend = deg(
			Math.acos(Math.min(1, Math.max(-1, foreDir.dot(handDir)))),
		);
		const aimErr = deg(
			Math.acos(
				Math.min(
					1,
					Math.max(-1, idxDir.dot(target.clone().sub(h).normalize())),
				),
			),
		);
		expect([label, wristBend < 35, wristBend]).toEqual([
			label,
			true,
			wristBend,
		]);
		expect([label, aimErr < 8, aimErr]).toEqual([label, true, aimErr]);
		if (isClose) {
			const tipDist = out.bones.at(`${side}_hand_index_3`).distanceTo(target);
			expect([label, tipDist > 0.28, tipDist]).toEqual([label, true, tipDist]);
		}
	}
});

test("gestures have no thumb snap across frames and fold the thumb inward on fists and counting", () => {
	const person = settled(understood(archetypes[1].asked));
	const dr = d.dress(person);
	const built = builtOf(d.rig, dr);
	const act = acting(built, () => {
		throw new Error("no wear");
	});
	const deg = (rad: number) => (rad * 180) / Math.PI;
	const frame = 1 / 60;
	const target = new Vector3(0.2, 1.55, 1.5);
	for (const how of gestures) {
		if (GESTURES[how].seated) continue;
		const long = GESTURES[how].long;
		const prev: Partial<Record<"left" | "right", Quaternion>> = {};
		for (let t = 0; t <= long; t += frame) {
			const out = act(
				{ ...baseNow, gesture: { how, to: "it", since: t, long } } as never,
				4 + t,
				{ ...around, seen: () => target } as never,
			);
			for (const side of ["left", "right"] as const) {
				const th =
					out.stance.turns.get(`${side}_hand_thumb_2`) ?? new Quaternion();
				if (prev[side]) {
					const jump = deg(prev[side]!.angleTo(th));
					expect([how, side, jump < 10, jump]).toEqual([how, side, true, jump]);
				}
				prev[side] = th.clone();
			}
		}
	}

	const stands = new Bones(built, built.idle.at(0));
	const thumbInwardDist = (bones: Bones, side: "left" | "right") => {
		const w = bones.at(`${side}_hand`);
		const inv = bones.turn(`${side}_hand`).invert();
		const restPinky = stands
			.rest(`${side}_hand_pinky_1`)
			.sub(stands.rest(`${side}_hand`));
		const restIndex = stands
			.rest(`${side}_hand_index_1`)
			.sub(stands.rest(`${side}_hand`));
		const toThumb = restIndex.clone().sub(restPinky).normalize();
		return bones
			.at(`${side}_hand_thumb_3`)
			.sub(w)
			.applyQuaternion(inv)
			.dot(toThumb);
	};
	for (const [how, t] of [
		["point", GESTURES.point.long * 0.5],
		["clench", GESTURES.clench.long * 0.5],
		["count", 1.55],
	] as const) {
		const long = how === "count" ? 5.0 : GESTURES[how].long;
		const out = act(
			{ ...baseNow, gesture: { how, to: "it", since: t, long } } as never,
			4 + t,
			{ ...around, seen: () => target } as never,
		);
		const side =
			how === "point"
				? handFor({ how: "point" }, undefined, built.seed, target)
				: handFor({ how }, undefined, built.seed);
		const restCoord = thumbInwardDist(stands, side);
		const foldedCoord = thumbInwardDist(out.bones, side);
		expect([how, foldedCoord < restCoord, foldedCoord, restCoord]).toEqual([
			how,
			true,
			foldedCoord,
			restCoord,
		]);
	}
});
