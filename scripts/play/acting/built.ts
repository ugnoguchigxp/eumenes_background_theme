/** What acting has to know of somebody once they are dressed: how long, how thick, how fast, and how they stand. */
import { Matrix4, Vector3 } from "three";
import type { Body } from "../../../src/play";
import type { Stature } from "../../../src/player";
import {
	aproned,
	bent,
	breasted,
	type Dressed,
	idle,
	type Motion,
	moved,
	type Rig,
	type Side,
	type Stance,
	run,
	walk,
	wound,
} from "./people";
import { bearingsOf, type Borne } from "./manners";
import { furthestOf, type Trunk, trunksOf } from "./trunk";
import { Bones, both, clamp, mix } from "./turns";

export type Foot = {
	/** From the sole up to the ankle. */
	high: number;
	/** From the ankle: where the heel rolls on the ground, the joint of the toes, and how far the toes and the heel go. */
	heel: Vector3;
	ball: Vector3;
	tip: number;
	back: number;
	/** The sole's own corners: those that go with the foot from the ankle, those that go with the toes from their joint. */
	sole: { foot: Vector3[]; toes: Vector3[] };
	/** Where it is when they stand: the ankle beside and before the middle of the body, and degrees outward. */
	stands: { x: number; z: number; out: number };
	/** How far to the side the leg hangs. */
	hip: number;
};
export type Hand = {
	/** From the wrist to the middle of the palm's skin, the way of the fingers, and the way that the palm looks. */
	palm: Vector3;
	fingers: Vector3;
	faces: Vector3;
	/** Across the hand: the fingers bend about it. */
	across: Vector3;
};
export type Built = {
	rig: Rig;
	joints: Float32Array;
	sight: readonly [Vector3, Vector3];
	seed: number;
	/** 0 until they are fifty-five, 1 when they are eighty. */
	old: number;
	/** How high the soles raise them. */
	lift: number;
	idle: Motion;
	walk: Motion;
	run: Motion;
	feet: Record<Side, Foot>;
	hands: Record<Side, Hand>;
	/** Effective radii (with outer garment sleeves when worn) of upper arm and forearm. */
	arms: Record<Side, { upper: number; fore: number }>;
	/** The leg from the hip to the ankle, the arm from the shoulder to the wrist. */
	leg: number;
	arm: number;
	/** And from the shoulder to the middle of the palm, the arm quite straight. */
	reach: number;
	/** The front of the belly, the breast and the thighs, clothes and all, as a few hundred corners. */
	front: Held;
	/** What of them is on the ground when they lie on their back: their skin, as cloth gives. */
	back: Held;
	/** Corners all over their skin, but for their hands and feet: what may not go into the ground, however they lie. And those of each hand. */
	skin: Held;
	fists: Record<Side, Held>;
	/** An apron hangs over their lap. */
	apron: boolean;
	/** Cloth is wound round both their legs: they take short steps in it, and either leg holds it back from the other. */
	wound: boolean;
	/** What they wear is open or crossed over at the breast. */
	breasted: boolean;
	/** Degrees that a thigh goes forward before it touches the cloth that hangs over it. */
	slack: number;
	/** And how many more the shin does then, before it touches that. */
	drop: number;
	/** Half as wide as they are at each height, every few centimetres from the ground, as they stand. */
	wide: readonly number[];
	/** How far their trunk goes each way, as they stand. */
	trunk: Trunk;
	/** What another has to know of them. */
	stature: Stature;
	/** Where their hands lie in each way in which they bear their arms. */
	borne: Borne;
	body: Body;
	eyes: number;
	/** In the shape's own stance: between the lips, and the ears' own holes. */
	lips: Vector3;
	ears: Record<Side, Vector3>;
	/** Down the middle of the face from the brow to the chin. */
	profile: readonly Vector3[];
};
/** Corners, and the bones that hold them. */
type Held = { at: Float32Array; of: Uint8Array; hold: Uint8Array };

export function builtOf(rig: Rig, dressed: Dressed): Built {
	const { made, person, fit, lift, pieces } = dressed;
	const { joints, sight } = made;
	const who = { rig, joints, sight, age: person.age };
	const old = clamp((person.age - 55) / 25);
	const own = {
		idle: idle(who, fit),
		walk: walk(who, fit),
		run: run(who, fit),
	};
	const stands = new Bones({ rig, joints }, own.idle.at(0));
	const worn: Held[] = [made, ...pieces];
	const between = (a: string, b: string) =>
		stands.rest(a).distanceTo(stands.rest(b));
	const nose = stands
		.at("left_eye")
		.add(stands.at("right_eye"))
		.multiplyScalar(0.5);
	const hands = both((side, g) => handOf(stands, made, side, g));
	const arm =
		between("left_arm", "left_elbow") + between("left_elbow", "left_hand");
	const { trunk, whole } = trunksOf(rig, joints, stands, worn);
	const front = frontOf(rig, stands, worn);
	const reach = arm + hands.left.palm.length();
	const hips = stands.at("hips");
	const built = {
		rig,
		joints,
		sight,
		seed: person.seed,
		old,
		lift,
		...own,
		feet: both((side) => footOf(stands, worn, lift, side)),
		hands,
		arms: armRadiiOf(rig, stands, made, pieces),
		leg: between("left_leg", "left_knee") + between("left_knee", "left_foot"),
		arm,
		reach,
		front,
		back: backOf(rig, made),
		skin: skinOver(rig, made, /^(?!.*(hem_|hand|foot|toe))/, 0.035),
		fists: both((side) =>
			skinOver(rig, made, new RegExp(`^${side}_hand`), 0.014),
		),
		apron: aproned(person.wear),
		wound: wound(person.wear),
		breasted: breasted(person.wear),
		...slackOf(rig, joints, made, pieces),
		wide: wideOf(rig, joints, own.idle.at(0), worn),
		trunk,
		stature: {
			eyes: nose.y + lift,
			face: nose.z + 0.05,
			shoulders: stands.at("left_arm").y + lift,
			hips: [hips.x, hips.y + lift, hips.z] as const,
			trunk: { ...whole, low: whole.low + lift },
		},
		body: {
			speed: own.walk.speed,
			quickening: mix(1.2, 0.85, old),
			turning: mix(1.75, 1.25, old),
			lifting: mix(4.1, 5.2, old),
			grasp: 0.45,
			handing: mix(3.7, 4.3, old),
			reach,
			front: Math.max(furthestOf(trunk), nose.z + 0.05),
			tall: nose.y + lift,
		},
		eyes: nose.y + lift,
		...faceOf(rig, made.at),
		profile: profileOf(joints[rig.names.indexOf("left_eye") * 3 + 1]!, made.at),
	};
	const { borne, bears } = bearingsOf(built, handsOf(rig, made));
	return { ...built, borne, body: { ...built.body, bears } };
}

/** Some corners of the skin of their hands and of the half of the forearm that is next to these. */
const handsOf = (rig: Rig, made: Held) =>
	both((side) => {
		const own = new Set(
			rig.names.flatMap((name, j) =>
				name.startsWith(side) && /_hand|forearm_(twist|wrist)/.test(name)
					? [j]
					: [],
			),
		);
		const all: { piece: Held; v: number }[] = [];
		for (let v = 0; v < made.at.length / 3; v += 5)
			if (share(made, v, own) > 0.98) all.push({ piece: made, v });
		return pickedOf(all);
	});

function faceOf(
	{ marks }: Rig,
	at: Float32Array,
): Pick<Built, "lips" | "ears"> {
	const mark = (name: string) => new Vector3().fromArray(at, marks[name]! * 3);
	return {
		lips: mark("lip2").lerp(mark("lip3"), 0.5),
		// (Between where it grows from the head and its rim.)
		ears: both((side) =>
			mark(`earroot_${side[0]}`).lerp(mark(`ear_${side[0]}`), 0.6),
		),
	};
}

/** The foremost corner of the skin at every centimetre, from a little over the height of the eyes. */
function profileOf(eyes: number, at: Float32Array) {
	const all = new Map<number, Vector3>();
	for (let v = 0; v < at.length; v += 3) {
		const place = new Vector3().fromArray(at, v);
		const row = Math.round((eyes - place.y) * 100);
		if (row < -3 || row > 12 || Math.abs(place.x) > 0.02) continue;
		if (place.z > (all.get(row)?.z ?? 0)) all.set(row, place);
	}
	return [...all.values()];
}

/** How near cloth lies to the skin before it goes with the leg. */
const TOUCH = 0.025;
/** Metres over the ground at which it is looked for how loosely a hem hangs before the shins. */
const SHIN = 0.2;
/** How loosely a hem hangs before the knees and before the shins, and before the trousers that are under it. */
function slackOf(
	rig: Rig,
	joints: Float32Array,
	skin: Held,
	pieces: readonly Held[],
): Pick<Built, "slack" | "drop"> {
	const at = (name: string) =>
		new Vector3().fromArray(joints, rig.names.indexOf(name) * 3);
	const [hip, knee] = [at("left_leg"), at("left_knee")];
	/** The corners so high before the legs, a strip two centimetres wide each: how far the furthest of each goes. */
	const furthest = (
		some: readonly Held[],
		high: number,
		better: typeof Math.max,
	) => {
		const strips = new Map<number, number>();
		for (const { at } of some)
			for (let v = 0; v < at.length; v += 3) {
				const [x, y, z] = [at[v]!, at[v + 1]!, at[v + 2]!];
				if (Math.abs(y - high) > 0.04 || Math.abs(x) > 0.13) continue;
				if (z < knee.z) continue;
				const key = Math.round(x / 0.02);
				strips.set(key, better(strips.get(key) ?? z, z));
			}
		return strips;
	};
	const bones = ["", "_low"].map((low) => rig.names.indexOf(`hem_front${low}`));
	const hangs = (piece: Held) =>
		piece.of.some((j, i) => bones.includes(j) && piece.hold[i]);
	const under = [skin, ...pieces.filter((it) => !hangs(it))];
	const gapAt = (high: number) => {
		const legs = furthest(under, high, Math.max);
		const gaps = pieces
			.filter(hangs)
			.flatMap((piece) =>
				[...furthest([piece], high, Math.min)].flatMap(([key, z]) =>
					legs.has(key) ? [z - legs.get(key)!] : [],
				),
			);
		return gaps.length ? Math.min(...gaps) - TOUCH : 0;
	};
	const degrees = (gap: number, long: number) =>
		(Math.asin(clamp(gap / long, 0, 0.5)) * 180) / Math.PI;
	const long = hip.distanceTo(knee);
	const gap = Math.max(0, gapAt(knee.y));
	// (Turned about the hips so far that it is at the knees, it has come nearer to the shins as well.)
	const low = knee.y - SHIN;
	const left = gapAt(SHIN) - gap * (1 + low / long);
	return { slack: degrees(gap, long), drop: degrees(left, low) };
}

/** How much of a corner goes with some bones, 0 to 1. */
function share({ of, hold }: Held, v: number, bones: ReadonlySet<number>) {
	let sum = 0;
	for (let k = 0; k < 4; k++)
		if (bones.has(of[v * 4 + k]!)) sum += hold[v * 4 + k]!;
	return sum / 255;
}

function footOf(
	stands: Bones,
	worn: readonly Held[],
	lift: number,
	side: Side,
): Foot {
	const [ankle, ball, toes] = [
		stands.rest(`${side}_foot`),
		stands.rest(`${side}_toe_base`),
		stands.index(`${side}_toe_base`),
	];
	const both = new Set([stands.index(`${side}_foot`), toes]);
	// The lowest corner in each square centimetre or so: the sole, whatever shoe it is of.
	const low = new Map<string, { at: Vector3; toes: boolean }>();
	for (const piece of worn)
		for (let v = 0; v < piece.at.length / 3; v++) {
			const y = piece.at[v * 3 + 1]!;
			if (y > 0.03 - lift || share(piece, v, both) < 0.98) continue;
			const at = new Vector3().fromArray(piece.at, v * 3);
			const key = `${Math.round(at.x / 0.025)} ${Math.round(at.z / 0.02)}`;
			if ((low.get(key)?.at.y ?? 1) > y)
				low.set(key, {
					at,
					toes: share(piece, v, new Set([toes])) > 0.5,
				});
		}
	const sole = [...low.values()].filter(({ at }) => at.y < 0.022 - lift);
	const far = sole.map(({ at }) => at.z - ankle.z);
	const [back, tip] = [Math.min(...far), Math.max(...far)];
	const at = stands.at(`${side}_foot`);
	const ahead = new Vector3(0, 0, 1).applyQuaternion(
		stands.turn(`${side}_foot`),
	);
	return {
		high: ankle.y + lift,
		heel: heelOf(sole.map(({ at }) => at.clone().sub(ankle))),
		ball: ball.clone().sub(ankle),
		tip,
		back,
		sole: {
			foot: sole.filter((it) => !it.toes).map((it) => it.at.clone().sub(ankle)),
			toes: sole.filter((it) => it.toes).map((it) => it.at.clone().sub(ball)),
		},
		stands: {
			x: at.x,
			z: at.z,
			out: (Math.atan2(ahead.x, ahead.z) * 180) / Math.PI,
		},
		hip: Math.abs(stands.rest(`${side}_leg`).x),
	};
}

/** The corner of a sole that comes down first when the toes are up. */
function heelOf(sole: readonly Vector3[]) {
	const low = ({ y, z }: Vector3) => y * 0.96 + z * 0.29;
	const { y, z } = sole.reduce((a, b) => (low(b) < low(a) ? b : a));
	return new Vector3(0, y, z);
}

function handOf(
	stands: Bones,
	made: Held & { normal: Float32Array },
	side: Side,
	g: 1 | -1,
): Hand {
	const rest = (name: string) => stands.rest(`${side}_hand${name}`);
	const wrist = rest("");
	const middle = rest("_middle_1");
	const fingers = middle.clone().sub(wrist).normalize();
	const faces = new Vector3()
		.crossVectors(rest("_index_1").sub(rest("_pinky_1")), fingers)
		.normalize()
		.multiplyScalar(-g);
	// From between the bones out to the skin of the palm.
	const heart = wrist.clone().lerp(middle, 0.68);
	const own = new Set(
		stands.names.flatMap((name, j) =>
			name.startsWith(`${side}_hand`) ? [j] : [],
		),
	);
	const skin: number[] = [];
	for (let v = 0; v < made.at.length / 3; v++) {
		if (share(made, v, own) < 0.6) continue;
		if (new Vector3().fromArray(made.normal, v * 3).dot(faces) < 0.7) continue;
		const off = new Vector3().fromArray(made.at, v * 3).sub(heart);
		const out = off.dot(faces);
		if (off.addScaledVector(faces, -out).length() < 0.014) skin.push(out);
	}
	// (Skin gives: the thing lies a little deeper than the ball of the thumb is high.)
	const thick = skin.length
		? skin.reduce((sum, out) => sum + out, 0) / skin.length + 0.002
		: 0.014;
	return {
		palm: heart.addScaledVector(faces, thick).sub(wrist),
		fingers,
		faces,
		across: new Vector3().crossVectors(fingers, faces).normalize(),
	};
}

/** Measures effective upper-arm and forearm radii from outer sleeves (falling back to bare skin when sleeveless). */
function armRadiiOf(
	rig: Rig,
	stands: Bones,
	made: Held,
	pieces: readonly Held[],
): Record<Side, { upper: number; fore: number }> {
	const quantile = (values: number[], p: number, fallback: number) => {
		if (!values.length) return fallback;
		values.sort((a, b) => a - b);
		return values[Math.min(values.length - 1, Math.floor(values.length * p))]!;
	};
	return both((side) => {
		const a = stands.rest(`${side}_arm`);
		const b = stands.rest(`${side}_elbow`);
		const c = stands.rest(`${side}_hand`);
		const uVec = b.clone().sub(a);
		const uLen = uVec.length();
		const uDir = uVec.clone().divideScalar(uLen);
		const fVec = c.clone().sub(b);
		const fLen = fVec.length();
		const fDir = fVec.clone().divideScalar(fLen);
		const uSet = new Set(
			[`${side}_arm`, `${side}_arm_twist`].map((n) => rig.names.indexOf(n)),
		);
		const fSet = new Set(
			[
				`${side}_elbow`,
				`${side}_forearm_twist`,
				`${side}_forearm_wrist`,
			].map((n) => rig.names.indexOf(n)),
		);
		const scan = (sources: readonly Held[], uOut: number[], fOut: number[]) => {
			const pt = new Vector3();
			const off = new Vector3();
			for (const p of sources) {
				for (let v = 0; v < p.at.length / 3; v++) {
					let uw = 0;
					let fw = 0;
					for (let k = 0; k < 4; k++) {
						const j = p.of[v * 4 + k]!;
						const w = p.hold[v * 4 + k]! / 255;
						if (uSet.has(j)) uw += w;
						if (fSet.has(j)) fw += w;
					}
					if (uw < 0.7 && fw < 0.7) continue;
					pt.fromArray(p.at, v * 3);
					if (uw >= 0.7) {
						off.copy(pt).sub(a);
						const s = off.dot(uDir);
						if (s >= 0.25 * uLen && s <= 0.85 * uLen)
							uOut.push(off.addScaledVector(uDir, -s).length());
					}
					if (fw >= 0.7) {
						off.copy(pt).sub(b);
						const s = off.dot(fDir);
						if (s >= 0.15 * fLen && s <= 0.85 * fLen)
							fOut.push(off.addScaledVector(fDir, -s).length());
					}
				}
			}
		};
		const uR: number[] = [];
		const fR: number[] = [];
		scan(pieces, uR, fR);
		if (uR.length < 20) scan([made], uR, []);
		if (fR.length < 20) scan([made], [], fR);
		return {
			upper: clamp(quantile(uR, 0.75, 0.055), 0.038, 0.105),
			fore: clamp(quantile(fR, 0.75, 0.042), 0.028, 0.085),
		};
	});
}

/** The corners that stand out the furthest to the front, one in every few centimetres. */
function frontOf(rig: Rig, stands: Bones, worn: readonly Held[]) {
	const cell = 0.022;
	const trunk = new Set(
		rig.names.flatMap((name, j) => (/hips|spine|_leg/.test(name) ? [j] : [])),
	);
	const low = new Set(
		rig.names.flatMap((name, j) => (/hips|spine_1|_leg/.test(name) ? [j] : [])),
	);
	const [knee, neck] = [stands.rest("left_knee").y, stands.rest("neck").y];
	const best = new Map<string, { piece: Held; v: number; z: number }>();
	for (const piece of worn) {
		// (Hair, what hangs from the neck and the hem of a skirt give way to what is carried.)
		let clothes = false;
		for (let v = 0; v < piece.at.length / 3 && !clothes; v++)
			clothes = share(piece, v, low) > 0.5;
		if (!clothes) continue;
		for (let v = 0; v < piece.at.length / 3; v++) {
			const [x, y, z] = [0, 1, 2].map((k) => piece.at[v * 3 + k]!) as [
				number,
				number,
				number,
			];
			if (y < knee || y > neck - 0.05 || Math.abs(x) > 0.24 || z < 0) continue;
			if (share(piece, v, trunk) < 0.97) continue;
			const key = `${Math.round(x / cell)} ${Math.round(y / cell)}`;
			if ((best.get(key)?.z ?? -1) < z) best.set(key, { piece, v, z });
		}
	}
	return pickedOf([...best.values()]);
}
/** Metres by which a seat gives as somebody lies on it: so much of it is taken off what lies on the ground. */
const GIVES = 0.04;
/** The same of their back, from their heels to the back of their head. */
function backOf(rig: Rig, piece: Held): Held {
	const cell = 0.03;
	const seat = rig.names.indexOf("hips");
	const others = new Set(
		rig.names.flatMap((name, j) =>
			/hem_|arm|elbow|hand/.test(name) ? [j] : [],
		),
	);
	const best = new Map<string, { piece: Held; v: number; z: number }>();
	for (let v = 0; v < piece.at.length / 3; v++) {
		const [x, y, z] = [0, 1, 2].map((k) => piece.at[v * 3 + k]!) as [
			number,
			number,
			number,
		];
		if (share(piece, v, others) > 0.02) continue;
		const key = `${Math.round(x / cell)} ${Math.round(y / cell)}`;
		if ((best.get(key)?.z ?? Infinity) > z) best.set(key, { piece, v, z });
	}
	const back = pickedOf([...best.values()]);
	for (let v = 0; v < back.at.length / 3; v++)
		back.at[v * 3 + 2]! += GIVES * share(back, v, new Set([seat]));
	return back;
}
/** Of the skin that goes with those bones, one corner in every so many metres each way. */
function skinOver(rig: Rig, piece: Held, bones: RegExp, cell: number): Held {
	const own = new Set(
		rig.names.flatMap((name, j) => (bones.test(name) ? [j] : [])),
	);
	const all = new Map<string, { piece: Held; v: number }>();
	for (let v = 0; v < piece.at.length / 3; v++) {
		if (share(piece, v, own) < 0.98) continue;
		const at = piece.at.subarray(v * 3, v * 3 + 3);
		const key = Array.from(at, (it) => Math.round(it / cell)).join(" ");
		if (!all.has(key)) all.set(key, { piece, v });
	}
	return pickedOf([...all.values()]);
}
/** Some corners of several pieces as one. */
function pickedOf(all: readonly { piece: Held; v: number }[]): Held {
	const picked = <T extends Float32Array | Uint8Array>(
		of: (piece: Held) => T,
		size: number,
	) =>
		all.flatMap(({ piece, v }) => [
			...of(piece).subarray(v * size, v * size + size),
		]);
	return {
		at: Float32Array.from(picked((it) => it.at, 3)),
		of: Uint8Array.from(picked((it) => it.of, 4)),
		hold: Uint8Array.from(picked((it) => it.hold, 4)),
	};
}

/** Metres from one height of `Built.wide` to the next. */
export const LAYER = 0.03;
function wideOf(
	rig: Rig,
	joints: Float32Array,
	stance: Stance,
	worn: readonly Held[],
) {
	const trunk = new Set(
		rig.names.flatMap((name, j) => (/hips|spine/.test(name) ? [j] : [])),
	);
	const bones = moved(rig, joints, stance);
	const out: number[] = [];
	for (const piece of worn) {
		const at = bent(piece.at, piece, bones);
		for (let v = 0; v < at.length / 3; v++) {
			const [x, y, z] = [at[v * 3]!, at[v * 3 + 1]!, at[v * 3 + 2]!];
			if (y < 0 || Math.abs(z) > 0.13 || share(piece, v, trunk) < 0.97)
				continue;
			const layer = Math.floor(y / LAYER);
			out[layer] = Math.max(out[layer] ?? 0, Math.abs(x));
		}
	}
	return Array.from(out, (it) => it ?? 0);
}

/** Where on the stage the person's own frame is. */
export const rootAt = (at: Vector3, yaw: number) =>
	new Matrix4().makeRotationY(yaw).setPosition(at);
