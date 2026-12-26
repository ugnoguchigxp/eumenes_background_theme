/**
 * Anatomical joint-range (ROM), swivel singularity, dressing (veil/necklace),
 * and cross-acting guard tests for the arm IK solver.
 */
import { expect, test } from "bun:test";
import { Matrix4, Quaternion, Vector3 } from "three";
import { settled } from "../scripts/people/asked";
import { dresser } from "../scripts/people/dress";
import { bent, moved } from "../scripts/people/rig";
import { understood } from "../scripts/people/understood";
import { acting } from "../scripts/play/acting/act";
import { arm } from "../scripts/play/acting/arms";
import { builtOf } from "../scripts/play/acting/built";
import { castOf } from "../scripts/play/acting/index";
import { REACHING } from "../scripts/play/acting/lifting";
import { Bones, clamp, eased, inverse, X } from "../scripts/play/acting/turns";
import { wardrobe } from "../scripts/play/acting/wearing";
import { DRESSES, PARTS, type Dress } from "../src/play/dressing";
import { GESTURES, gestures } from "../src/play/gestures";
import { made } from "../scripts/play/made";
import { drawnBy } from "../src/props/made-drawn";
import { createVeil } from "../src/props/veil";
import { model } from "./people.fixture";

const d = dresser(model);
const DEG = 180 / Math.PI;
const FRAME = 1 / 24;

type JointMetrics = {
	finite: boolean;
	uTw: number;
	fTw: number;
	pron: number;
	elBend: number;
	wrSwing: number;
	dOut: number;
	dUp: number;
	dFwd: number;
	dy: number;
	dz: number;
};

function measureArm(
	bones: Bones,
	turns: ReadonlyMap<string, Quaternion>,
	side: "left" | "right",
	joints: Float32Array,
	mats: Matrix4[],
): JointMetrics {
	const g = side === "left" ? 1 : -1;
	const jpos = (name: string) => {
		const i = d.rig.names.indexOf(name);
		return new Vector3().fromArray(joints, i * 3).applyMatrix4(mats[i]!);
	};
	const sh = jpos(`${side}_arm`);
	const el = jpos(`${side}_elbow`);
	const wr = jpos(`${side}_hand`);
	const elQ = turns.get(`${side}_elbow`) ?? new Quaternion();
	const fWrQ = turns.get(`${side}_forearm_wrist`) ?? new Quaternion();
	const wrQ = turns.get(`${side}_hand`) ?? new Quaternion();
	const armQ = turns.get(`${side}_arm`) ?? new Quaternion();

	const finite =
		[sh.x, sh.y, sh.z, el.x, el.y, el.z, wr.x, wr.y, wr.z].every(
			Number.isFinite,
		) &&
		[armQ.x, armQ.y, armQ.z, armQ.w, wrQ.x, wrQ.y, wrQ.z, wrQ.w].every(
			Number.isFinite,
		);

	const down = bones
		.rest(`${side}_elbow`)
		.sub(bones.rest(`${side}_arm`))
		.normalize();
	const lower = bones
		.rest(`${side}_hand`)
		.sub(bones.rest(`${side}_elbow`))
		.normalize();

	// Measure forearm pronation/supination from the forearm twist bone applied to skin/sleeves.
	const fBoneSp =
		2 *
		Math.atan2(fWrQ.x * lower.x + fWrQ.y * lower.y + fWrQ.z * lower.z, fWrQ.w);
	const fBoneRd = Math.atan2(Math.sin(fBoneSp), Math.cos(fBoneSp));
	const fTw = fBoneRd * DEG;
	const pron = g * fTw;

	const fSp =
		2 * Math.atan2(wrQ.x * lower.x + wrQ.y * lower.y + wrQ.z * lower.z, wrQ.w);
	const fRd = Math.atan2(Math.sin(fSp), Math.cos(fSp));
	const elBend = 2 * Math.acos(clamp(Math.abs(elQ.w), 0, 1)) * DEG;
	const qTwist = new Quaternion().setFromAxisAngle(lower, fRd);
	const qSwing = inverse(qTwist).multiply(wrQ);
	const wrSwing = 2 * Math.acos(clamp(Math.abs(qSwing.w), 0, 1)) * DEG;

	const chestIdx = d.rig.names.indexOf("spine_3");
	const chestInv = new Quaternion()
		.setFromRotationMatrix(mats[chestIdx]!.clone())
		.invert();
	const elbowDir = el.clone().sub(sh).normalize().applyQuaternion(chestInv);

	// Holonomy-free humeral twist comparing elbow hinge axis to neutral lateral hinge in chest frame.
	const armIdx = d.rig.names.indexOf(`${side}_arm`);
	const armWorld = new Quaternion().setFromRotationMatrix(
		mats[armIdx]!.clone(),
	);
	const hang = new Quaternion().setFromUnitVectors(down, new Vector3(0, -1, 0));
	const hingeChest = X.clone()
		.applyQuaternion(inverse(hang))
		.applyQuaternion(armWorld)
		.applyQuaternion(chestInv);
	const refH = new Vector3(1, 0, 0).addScaledVector(elbowDir, -elbowDir.x);
	if (refH.lengthSq() < 0.04)
		refH.set(0, 0, -g).addScaledVector(elbowDir, g * elbowDir.z);
	refH.normalize();
	const crossH = new Vector3().crossVectors(refH, hingeChest);
	const uTw = Math.atan2(crossH.dot(elbowDir), refH.dot(hingeChest)) * DEG;

	return {
		finite,
		uTw,
		fTw,
		pron,
		elBend,
		wrSwing,
		dOut: g * elbowDir.x,
		dUp: elbowDir.y,
		dFwd: elbowDir.z,
		dy: el.y - sh.y,
		dz: el.z - sh.z,
	};
}

function wrungPct(
	pieces: readonly { at: Float32Array; of: Uint8Array; hold: Uint8Array }[],
	mats: Matrix4[],
	side: "left" | "right",
) {
	const bone = (name: string) => d.rig.names.indexOf(name);
	const near = new Set(
		[`${side}_shoulder`, `${side}_arm`, `${side}_arm_twist`, "spine_3"].map(
			bone,
		),
	);
	let all = 0;
	let bad = 0;
	for (const { at, of, hold } of pieces) {
		for (let v = 0; v < at.length / 3; v += 2) {
			let own = 0;
			let most = 0;
			for (let k = v * 4; k < v * 4 + 4; k++) {
				if (near.has(of[k]!)) {
					own += hold[k]!;
					most = Math.max(most, hold[k]!);
				}
			}
			if (own < 200) continue;
			all++;
			if (most > 235) continue;
			const axes = [0, 1, 2].map((axis) => {
				const sum = new Vector3();
				for (let k = v * 4; k < v * 4 + 4; k++) {
					if (hold[k])
						sum.addScaledVector(
							new Vector3().setFromMatrixColumn(mats[of[k]!]!, axis),
							hold[k]! / 255,
						);
				}
				return sum;
			}) as [Vector3, Vector3, Vector3];
			if (axes[0].dot(axes[1].cross(axes[2])) < 0.35) bad++;
		}
	}
	return (100 * bad) / Math.max(1, all);
}

function sleeveCollapsePct(
	pieces: readonly { at: Float32Array; of: Uint8Array; hold: Uint8Array }[],
	joints: Float32Array,
	mats: Matrix4[],
) {
	let uBadMax = 0;
	let fBadMax = 0;
	const tmp = new Vector3();
	const jpos = (name: string) => {
		const i = d.rig.names.indexOf(name);
		return new Vector3().fromArray(joints, i * 3).applyMatrix4(mats[i]!);
	};
	for (const garment of pieces) {
		const pos = bent(garment.at, garment, mats);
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
						if (p1.addScaledVector(uAxis, -p1.dot(uAxis)).length() < 0.022)
							uBad++;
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
						if (p1.addScaledVector(fAxis, -p1.dot(fAxis)).length() < 0.018)
							fBad++;
					}
				}
			}
			if (uTot) uBadMax = Math.max(uBadMax, (uBad / uTot) * 100);
			if (fTot) fBadMax = Math.max(fBadMax, (fBad / fTot) * 100);
		}
	}
	return { uBad: uBadMax, fBad: fBadMax };
}

test("adversarial arm() inputs stay finite, respect ROM limits, avoid posterior-superior inversion, and sweep smoothly", () => {
	const person = settled(understood({ seed: 9, sex: 1, age: 40 }));
	const dr = d.dress(person);
	const built = builtOf(d.rig, dr);
	const bones = new Bones(built, built.idle.at(0));

	const cases = [
		{
			label: "pole-collinear-front-up",
			palm: new Vector3(0.18, 1.55, 0.25),
			into: new Vector3(0, -1, 0),
			along: new Vector3(0, 0, 1),
			aside: 0,
			low: 0.7,
		},
		{
			label: "above-behind-head",
			palm: new Vector3(0.05, 1.72, -0.05),
			into: new Vector3(0, 0, -1),
			along: new Vector3(0, 1, 0),
			aside: 40,
			low: 0.25,
		},
		{
			label: "backwards-180-twist",
			palm: new Vector3(0.22, 1.28, 0.3),
			into: new Vector3(0.95, 0.2, 0.2).normalize(),
			along: new Vector3(-0.2, 0.95, -0.2).normalize(),
			aside: 20,
			low: 0.25,
		},
		{
			label: "hyper-close-wrist",
			palm: bones.at("left_arm").add(new Vector3(0.02, 0.01, 0.06)),
			into: new Vector3(0, 0, -1),
			along: new Vector3(0, 1, 0),
			aside: 45,
			low: 0.3,
		},
	];

	for (const c of cases) {
		const res = arm(
			bones,
			built,
			"left",
			{ palm: c.palm, into: c.into, along: c.along },
			{ ...REACHING, aside: c.aside, low: c.low, firm: 1 },
		);
		const b = new Bones(built, built.idle.at(0));
		for (const [k, q] of res.turns) b.turns.set(k, q.clone());
		const mats = moved(d.rig, dr.made.joints, b.stance());
		const m = measureArm(bones, res.turns, "left", dr.made.joints, mats);
		expect([c.label, m.finite]).toEqual([c.label, true]);
		expect([c.label, m.elBend <= 166, m.elBend]).toEqual([
			c.label,
			true,
			m.elBend,
		]);
		expect([c.label, m.pron >= -90 && m.pron <= 130, m.pron]).toEqual([
			c.label,
			true,
			m.pron,
		]);
		expect([c.label, m.wrSwing <= 97, m.wrSwing]).toEqual([
			c.label,
			true,
			m.wrSwing,
		]);
		// Elbow must not invert simultaneously high above and behind the shoulder.
		expect([c.label, !(m.dUp > 0.3 && m.dFwd < -0.2), m.dUp, m.dFwd]).toEqual([
			c.label,
			true,
			m.dUp,
			m.dFwd,
		]);
	}

	// Smooth sweep straight across the old pole singularity (hand rising in front of shoulder).
	const sh = bones.at("left_arm");
	let prevEl: Vector3 | undefined;
	let maxStep = 0;
	for (let i = 0; i <= 40; i++) {
		const f = i / 40;
		const palm = new Vector3(sh.x - 0.12, sh.y - 0.25 + 0.58 * f, sh.z + 0.28);
		const res = arm(
			bones,
			built,
			"left",
			{
				palm,
				into: new Vector3(-0.7, 0.2, -0.68).normalize(),
				along: new Vector3(-0.2, 0.96, -0.18).normalize(),
			},
			{ ...REACHING, aside: 42, low: 0.25, firm: 0.85 },
		);
		if (prevEl) maxStep = Math.max(maxStep, res.elbow.distanceTo(prevEl));
		prevEl = res.elbow.clone();
	}
	expect(maxStep).toBeLessThan(0.08);
});

test("veil and necklace dressing stay within ROM limits and keep sleeves intact across head yaw", () => {
	const bridePerson = settled(
		understood({
			seed: 3010,
			sex: 1,
			age: 36,
			body: { muscle: 2.2, height: 2, weight: 1 },
			look: { hair: "copper", beard: "full" },
			blend: "northEuropean",
			costume: "medieval.noblewoman",
			hair: { kind: "pigtails", hat: "none" },
			wear: {
				blocks: "none",
				overBlocks: "none",
				pattern: "plain",
				overPattern: "plain",
				bottomPattern: "plain",
				glasses: "none",
				watch: "none",
				earrings: "none",
				top: "gown",
				over: "none",
				bottom: "none",
				shoulders: "none",
				topColour: "#ece9e1",
				trimColour: "#cbbd97",
				overColour: "#d9d3c4",
				slung: "none",
				necklace: "none",
			},
		}),
	);
	const slimPerson = castOf({
		seed: 12,
		sex: -1,
		age: 32,
		wear: { top: "shirtTucked", over: "cardigan", bottom: "straight" },
	});
	const veilProp = createVeil({ long: "lips" });
	const neckProp = drawnBy(made.pendant!.make)();
	const failures: string[] = [];

	for (const [label, person] of [
		["bride-gown", bridePerson],
		["slim-cardigan", slimPerson],
	] as const) {
		const dr = d.dress(person);
		const built = builtOf(d.rig, dr);
		const ward = wardrobe(model, d.rig)(dr);
		ward.fits([veilProp, neckProp]);
		const act = acting(built, (thing) => ward.of(thing));
		const wearerWard = wardrobe(model, d.rig)(dr);
		wearerWard.fits([veilProp, neckProp]);
		const dummyBones = new Bones(built, built.idle.at(0));

		const actions: {
			what: "veil" | "necklace";
			how: Dress;
			self: boolean;
		}[] = [
			{ what: "veil", how: "lower", self: true },
			{ what: "veil", how: "lift", self: true },
			{ what: "veil", how: "put-on", self: true },
			{ what: "veil", how: "take-off", self: true },
			{ what: "veil", how: "lower", self: false },
			{ what: "veil", how: "lift", self: false },
			{ what: "necklace", how: "put-on", self: true },
			{ what: "necklace", how: "take-off", self: true },
			{ what: "necklace", how: "put-on", self: false },
		];

		for (const action of actions) {
			const prop = action.what === "veil" ? veilProp : neckProp;
			const long = DRESSES[action.how];
			const [pa, pb] = PARTS[action.how];
			for (const yaw of action.self ? [-70, 0, 70] : [0]) {
				const rad = (yaw * Math.PI) / 180;
				const seen = new Vector3(
					Math.sin(rad) * 3,
					built.eyes,
					Math.cos(rad) * 3,
				);
				const otherRoot = new Matrix4()
					.makeRotationY(Math.PI)
					.setPosition(0, 0, 0.72);
				const around = {
					groundAt: () => 0,
					prop: () => prop,
					seen: () =>
						action.self ? seen.clone() : new Vector3(0, built.eyes, 0.72),
					reach: () => built.arm,
					worn: () => {
						const fit = wearerWard.of(prop);
						return {
							at: fit.at(dummyBones).premultiply(otherRoot),
							...(fit.hem && {
								hem: (much: number, aside: number) => {
									const h = fit.hem!(dummyBones, much, aside);
									return {
										at: h.at.applyMatrix4(otherRoot),
										out: h.out.transformDirection(otherRoot),
									};
								},
							}),
						};
					},
				};
				const prevWr: Partial<Record<"left" | "right", Vector3>> = {};
				const prevEl: Partial<Record<"left" | "right", Vector3>> = {};
				for (let n = 0; n * FRAME <= long; n++) {
					const since = n * FRAME;
					const t = clamp(since / long);
					const much =
						action.how === "lower"
							? 1 - eased(t, pa, pb)
							: action.how === "lift"
								? eased(t, pa, pb)
								: undefined;
					const holds =
						(action.how === "put-on" && t < pa) ||
						(action.how === "take-off" && t >= pb)
							? action.what
							: undefined;
					const wears =
						action.self &&
						(action.how === "lower" ||
							action.how === "lift" ||
							(action.how === "put-on" && t >= pa) ||
							(action.how === "take-off" && t < pb))
							? [
									{
										what: action.what,
										laid: 1,
										...(much !== undefined && { much }),
									},
								]
							: undefined;
					const out = act(
						{
							at: [0, 0],
							yaw: 0,
							...(action.self && { looks: { at: "it", how: 1 } }),
							...(holds && { holds }),
							...(wears && { wears }),
							use: {
								how: action.how,
								what: action.what,
								since,
								long,
								...(much !== undefined && { much }),
								...(!action.self && { on: "other" }),
							},
						} as never,
						10 + since,
						around as never,
					);
					const mats = moved(d.rig, dr.made.joints, out.stance);
					for (const side of ["left", "right"] as const) {
						const m = measureArm(
							out.bones,
							out.stance.turns,
							side,
							dr.made.joints,
							mats,
						);
						const tag = `${label} ${action.what}:${action.how}(${action.self ? "self" : "other"}) yaw=${yaw} t=${t.toFixed(2)} ${side}`;
						if (!m.finite) failures.push(`${tag} non-finite`);
						if (Math.abs(m.uTw) > 110)
							failures.push(`${tag} uTw=${m.uTw.toFixed(1)}°`);
						if (m.pron < -90 || m.pron > 130)
							failures.push(`${tag} pron=${m.pron.toFixed(1)}°`);
						if (m.wrSwing > 97)
							failures.push(`${tag} wrSwing=${m.wrSwing.toFixed(1)}°`);
						if (m.elBend > 166)
							failures.push(`${tag} elBend=${m.elBend.toFixed(1)}°`);
						if (m.dy > 0.18 && m.dz < -0.05)
							failures.push(
								`${tag} elbowHighBack dy=${m.dy.toFixed(3)} dz=${m.dz.toFixed(3)}`,
							);
						const wr = out.bones.at(`${side}_hand`);
						const el = out.bones.at(`${side}_elbow`);
						if (prevWr[side] && wr.distanceTo(prevWr[side]!) > 0.2 * built.arm)
							failures.push(
								`${tag} wristJump=${wr.distanceTo(prevWr[side]!).toFixed(3)}`,
							);
						if (prevEl[side] && el.distanceTo(prevEl[side]!) > 0.36 * built.arm)
							failures.push(
								`${tag} elbowJump=${el.distanceTo(prevEl[side]!).toFixed(3)}`,
							);
						prevWr[side] = wr.clone();
						prevEl[side] = el.clone();
						if (n % 6 === 0) {
							const wrung = wrungPct(dr.pieces, mats, side);
							if (wrung >= 9.5)
								failures.push(`${tag} wrung=${wrung.toFixed(1)}%`);
						}
					}
					if (n % 6 === 0) {
						const sc = sleeveCollapsePct(dr.pieces, dr.made.joints, mats);
						if (sc.uBad >= 8 || sc.fBad >= 8)
							failures.push(
								`${label} ${action.what}:${action.how} yaw=${yaw} t=${t.toFixed(2)} sleeve u=${sc.uBad.toFixed(1)}% f=${sc.fBad.toFixed(1)}%`,
							);
					}
				}
			}
		}
	}
	expect(failures).toEqual([]);
}, 60_000);

test("cross-acting sweep across gestures, bearings, and startles respects ROM limits", () => {
	const person = settled(understood({ seed: 9, sex: 1, age: 40 }));
	const dr = d.dress(person);
	const built = builtOf(d.rig, dr);
	const act = acting(built, () => {
		throw new Error("no wear");
	});
	const around = {
		groundAt: () => 0,
		seen: () => new Vector3(0.3, 1.5, 2.0),
	};
	const failures: string[] = [];
	const inspect = (label: string, now: Record<string, unknown>, t: number) => {
		const out = act(now as never, t, around as never);
		const mats = moved(d.rig, dr.made.joints, out.stance);
		for (const side of ["left", "right"] as const) {
			const m = measureArm(
				out.bones,
				out.stance.turns,
				side,
				dr.made.joints,
				mats,
			);
			if (!m.finite) failures.push(`${label} ${side}: non-finite`);
			if (m.elBend > 166)
				failures.push(`${label} ${side}: elBend=${m.elBend.toFixed(1)}°`);
			if (m.pron < -90 || m.pron > 130)
				failures.push(`${label} ${side}: pron=${m.pron.toFixed(1)}°`);
			if (m.wrSwing > 97)
				failures.push(`${label} ${side}: wrSwing=${m.wrSwing.toFixed(1)}°`);
		}
	};

	for (const how of gestures) {
		if (GESTURES[how].seated) continue;
		const long = GESTURES[how].long;
		for (const f of [0.2, 0.4, 0.5, 0.7])
			inspect(
				`gesture:${how}@${f}`,
				{
					at: [0, 0],
					yaw: 0,
					gesture: { how, to: "it", since: f * long, long },
				},
				4 + f * long,
			);
	}
	for (const b of ["folded", "clasped", "hips", "behind"] as const)
		inspect(
			`bearing:${b}`,
			{
				at: [0, 0],
				yaw: 0,
				manners: { arms: [{ how: b, much: 1 }], stand: [], head: [] },
			},
			1,
		);
	for (const how of ["back", "flinch", "flat"] as const)
		for (const t of [0.25, 0.6, 1.0, 1.4])
			inspect(
				`startle:${how}@${t}`,
				{ at: [0, 0], yaw: 0, startle: { how, since: t, long: 2.0 } },
				t,
			);
	const useProps = {
		drink: drawnBy(made.mug!.make)(),
		call: drawnBy(made.phone!.make)(),
		show: drawnBy(made.letter!.make)(),
		toast: drawnBy(made.mug!.make)(),
	} as const;
	for (const [how, prop] of Object.entries(useProps)) {
		const useAct = acting(built, () => {
			throw new Error("no wear");
		});
		const useAround = {
			groundAt: () => 0,
			prop: () => prop,
			seen: () => new Vector3(0.3, 1.5, 2.0),
		};
		for (const f of [0.2, 0.45, 0.6, 0.8]) {
			const long = 3.2;
			const out = useAct(
				{
					at: [0, 0],
					yaw: 0,
					holds: how,
					use: { how, what: how, since: f * long, long },
				} as never,
				4 + f * long,
				useAround as never,
			);
			const mats = moved(d.rig, dr.made.joints, out.stance);
			for (const side of ["left", "right"] as const) {
				const m = measureArm(
					out.bones,
					out.stance.turns,
					side,
					dr.made.joints,
					mats,
				);
				if (!m.finite) failures.push(`use:${how}@${f} ${side}: non-finite`);
				if (m.elBend > 166)
					failures.push(
						`use:${how}@${f} ${side}: elBend=${m.elBend.toFixed(1)}°`,
					);
				if (m.pron < -90 || m.pron > 130)
					failures.push(`use:${how}@${f} ${side}: pron=${m.pron.toFixed(1)}°`);
				if (m.wrSwing > 97)
					failures.push(
						`use:${how}@${f} ${side}: wrSwing=${m.wrSwing.toFixed(1)}°`,
					);
			}
		}
	}
	expect(failures).toEqual([]);
}, 60_000);
