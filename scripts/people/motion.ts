/** What people do while they are looked at: stand and breathe, walk or run on the spot, wave, talk, nod. */
import type { Vector3 } from "three";
import { type Pose, poses, stood } from "./pose";
import { type Rig, type Side, sides, type Stance } from "./rig";

/** A motion that ends where it began. */
export interface Motion {
	name: string;
	seconds: number;
	/** Metres a second the ground goes by. */
	speed: number;
	at: (second: number) => Stance;
}
interface Who {
	rig: Rig;
	joints: Float32Array;
	sight: [Vector3, Vector3];
	age: number;
}
const turn = 2 * Math.PI;

/** Breathing, a little sway, a look to either side. `pose` is one whose arms are clear of the body. */
export function idle(who: Who, pose: Pose): Motion {
	const seconds = 8;
	return {
		name: "idle",
		seconds,
		speed: 0,
		at(second) {
			const t = (second / seconds) * turn;
			const breath = Math.sin(t * 2);
			const now = structuredClone(pose);
			now.chest[2] -= 0.7 * breath;
			now.head[2] += 0.5 * breath;
			now.hips[0] += 0.006 * Math.sin(t);
			now.pelvis[0] += 0.5 * Math.sin(t);
			now.chest[0] -= 0.6 * Math.sin(t);
			now.head[1] += 7 * Math.sin(t - 0.6) ** 3;
			for (const { side, g } of sides) {
				const arm = now.arms[side];
				arm.fore += 0.7 * Math.sin(t * 2 + g);
				arm.bend += 0.8 * breath;
			}
			return stood(who.rig, who.joints, now, who.age, who);
		},
	};
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
/** From 0 to 1 between two moments, and back between two others. */
const during = (t: number, [from, there, back, gone]: number[]) =>
	ease(Math.min(1, Math.max(0, (t - from!) / (there! - from!)))) *
	(1 - ease(Math.min(1, Math.max(0, (t - back!) / (gone! - back!)))));
type Arm = Pose["arms"][Side];
/** An arm on its way from where it hangs to somewhere else. */
const lifted = (from: Arm, to: Partial<Arm>, much: number): Arm => {
	const out: Arm = { ...from };
	for (const [name, n] of Object.entries(to) as [keyof Arm, number][])
		(out[name] as number) = mix(from[name] as number, n, much);
	return out;
};

/** What somebody does standing: `act` changes the stance of one moment, given how far through it is. */
function standing(
	name: string,
	seconds: number,
	who: Who,
	pose: Pose,
	act: (now: Pose, second: number, free: (side: Side) => boolean) => void,
): Motion {
	// A hand that has its place, in a pocket or on a stick, stays there.
	const free = (side: Side) => !pose.arms[side].goal && !pose.arms[side].to;
	return {
		name,
		seconds,
		speed: 0,
		at(second) {
			const now = structuredClone(pose);
			const breath = Math.sin((second / seconds) * turn * 2);
			now.chest[2] -= 0.6 * breath;
			act(now, second, free);
			return stood(who.rig, who.joints, now, who.age, who);
		},
	};
}

/** A hand goes up beside the head and waves four times. */
function wave(who: Who, pose: Pose): Motion {
	return standing("wave", 3.6, who, pose, (now, second, free) => {
		const up = during(second, [0.1, 0.8, 2.8, 3.5]);
		const side: Side = free("left") || !free("right") ? "left" : "right";
		const g = side === "left" ? 1 : -1;
		const sway = Math.sin((second - 0.8) * turn * 2) * up;
		// With both hands in their pockets one comes out for it.
		if (!free(side)) now.arms[side].there = 1 - up;
		now.arms[side] = lifted(
			now.arms[side],
			{
				out: 62,
				fore: 22,
				bend: 122 + 13 * sway,
				turn: 88,
				twist: 74,
				wrist: -6 + 10 * sway,
				grip: 0.04,
			},
			up,
		);
		now.chest[0] -= g * 2.5 * up;
		now.head[0] += g * 5 * up;
		now.head[2] += 2 * Math.sin(second * turn) * up;
	});
}

/** Both hands go along with what is said, now one and now the other, and the head with them. */
function talk(who: Who, pose: Pose): Motion {
	const beats: Record<Side, number[][]> = {
		left: [
			[0.2, 0.7, 1.9, 2.5],
			[4.2, 4.7, 6.4, 7.0],
		],
		right: [[2.0, 2.5, 5.4, 6.1]],
	};
	return standing("talk", 8, who, pose, (now, second, free) => {
		for (const { side, g } of sides) {
			const up = Math.max(...beats[side].map((beat) => during(second, beat)));
			const beat = Math.sin(second * turn * 1.25 + g) * up;
			if (free(side))
				now.arms[side] = lifted(
					now.arms[side],
					{
						out: 17,
						fore: 16 + 4 * beat,
						bend: 82 + 9 * beat,
						turn: -6 + 6 * beat,
						twist: -38,
						wrist: -10 + 8 * beat,
						grip: 0.12,
					},
					up,
				);
			now.chest[1] += g * 3 * up;
		}
		const t = (second / 8) * turn;
		now.head[0] += 3 * Math.sin(t * 2);
		now.head[1] += 5 * Math.sin(t);
		now.head[2] += 3.2 * Math.sin(t * 5) * Math.sin(t / 2) ** 2;
	});
}

/** Listens, and nods twice. */
function nod(who: Who, pose: Pose): Motion {
	return standing("nod", 3, who, pose, (now, second) => {
		const much = during(second, [0.4, 0.7, 1.9, 2.4]);
		const dip = Math.sin((second - 0.5) * turn * 1.35) ** 2 * much;
		now.head[2] += 15 * dip;
		now.chest[2] += 1.6 * dip;
		now.head[0] += 2.5 * much;
	});
}

/** How feet go round. */
interface Gait {
	/** For how much of its round a foot is on the ground, from its heel to its toes. */
	down: number;
	/** Degrees the toes point down as the foot comes to the ground, and as it leaves it. */
	strike: number;
	off: number;
	/** Metres it is lifted on its way forward, and how evenly: 1 is off the ground at once. */
	lift: number;
	even: number;
	/** Metres further back than under the hips it stands, on the whole. */
	behind: number;
}
const walking: Gait = {
	down: 0.62,
	strike: -17,
	off: 44,
	lift: 0.028,
	even: 2,
	behind: 0,
};
const running: Gait = {
	down: 0.36,
	strike: -7,
	off: 48,
	lift: 0.2,
	even: 1,
	behind: 0.09,
};
/** Where an ankle is, forward and up of where it stands flat below the hip, and how far the toes point down. */
function footfall(
	round: number,
	stride: number,
	foot: { heel: number; ball: number; high: number },
	{ down, strike, off, lift, even, behind }: Gait,
) {
	const u = ((round % 1) + 1) % 1;
	/** The ground goes back under the foot at an even speed. */
	const ground = (at: number) => stride * (down / 2 - at) - behind;
	/** The ankle when the foot is turned about a point of its sole, so far before the ankle. */
	const about = (from: number, tip: number) => {
		const a = (tip * Math.PI) / 180;
		return {
			fore: from - from * Math.cos(a) + foot.high * Math.sin(a),
			up: from * Math.sin(a) + foot.high * (Math.cos(a) - 1),
			tip,
			toes: Math.max(0, tip),
		};
	};
	const flat = down * 0.16;
	const heel = down * 0.58;
	if (u < flat) {
		const it = about(-foot.heel, strike * (1 - ease(u / flat)));
		return { ...it, fore: it.fore + ground(u) };
	}
	if (u < down) {
		const it = about(
			foot.ball,
			off * Math.max(0, (u - heel) / (down - heel)) ** 1.6,
		);
		return { ...it, fore: it.fore + ground(u) };
	}
	const t = (u - down) / (1 - down);
	const from = about(foot.ball, off);
	const to = about(-foot.heel, strike);
	return {
		fore: mix(from.fore + ground(down), to.fore + ground(0), ease(t)),
		up: mix(from.up, to.up, ease(t)) + lift * Math.sin(Math.PI * t) ** even,
		tip:
			t < 0.35
				? mix(off, 14, ease(t / 0.35))
				: mix(14, strike, ease((t - 0.35) / 0.65)),
		toes: off * (1 - ease(Math.min(1, t / 0.3))),
	};
}

/** A walk whose feet do not slide when the ground goes by at its `speed`. */
export function walk(who: Who, { arms, stick }: Pose): Motion {
	const { rig, joints, age } = who;
	const y = (name: string) => joints[rig.names.indexOf(name) * 3 + 1]!;
	const z = (name: string) => joints[rig.names.indexOf(name) * 3 + 2]!;
	const old = Math.min(1, Math.max(0, (age - 60) / 25));
	const leg = y("left_leg") - y("left_foot");
	const stride = 2 * leg * mix(0.74, 0.55, old);
	const seconds = 2 / mix(1.9, 1.7, old);
	const foot = {
		high: y("left_foot"),
		ball: z("left_toe_base") - z("left_foot"),
		heel: 0.045,
	};
	/** The hips ride over the leg that stands: down when both feet are on the ground. */
	const pose = (round: number): Pose => {
		const c = Math.cos(round * turn);
		const s = Math.sin(round * turn);
		const feet = (side: Side) =>
			footfall(round + (side === "left" ? 0 : 0.5), stride, foot, walking);
		const own = poses.plain!.make();
		return {
			...own,
			// Highest a little after a leg has come under them, where that leg is all but straight.
			hips: [
				0.014 * s,
				-0.02 - 0.02 * Math.cos(2 * (round - 0.04) * turn),
				0.024,
			],
			// Set so that the back is upright: the base leans of itself (./pose.ts).
			pelvis: [2.4 * s, -5 * c, 0],
			chest: [-2.6 * s, 10 * c, 4],
			head: [0, -5 * c, -3],
			arms: Object.fromEntries(
				sides.map(({ side, g }) => {
					const swing = Math.max(-g * c, -(arms[side].back ?? 1));
					// A stick goes with the other foot, and comes off the ground on its way forward.
					const { goal } = arms[side];
					if (stick && side === "right" && goal) {
						const [x, y, z] = goal;
						const lifted = 0.035 * Math.max(0, s);
						return [
							side,
							{ ...arms[side], goal: [x, y - 0.02 + lifted, z + 0.13 * swing] },
						];
					}
					return [
						side,
						{
							...arms[side],
							fore: -1 + 20 * swing,
							bend: 19 + 10 * swing,
							turn: -14,
							twist: 16,
							wrist: 4,
							grip: 0.32,
							to: undefined,
							goal: undefined,
							out: Math.min(arms[side].out, 16),
						},
					];
				}),
			) as Pose["arms"],
			legs: Object.fromEntries(
				sides.map(({ side }) => [
					side,
					{ ...feet(side), out: -0.028, turn: 3 },
				]),
			) as Pose["legs"],
		};
	};
	return {
		name: "walk",
		seconds,
		speed: stride / seconds,
		at: (second) => stood(rig, joints, pose(second / seconds), age, who),
	};
}

/** A run on the spot: both feet are off the ground between two steps. The old take it slowly. */
export function run(who: Who, { arms, stick }: Pose): Motion {
	const { rig, joints, age } = who;
	const place = (name: string, k: number) =>
		joints[rig.names.indexOf(name) * 3 + k]!;
	const old = Math.min(1, Math.max(0, (age - 50) / 30));
	const leg = place("left_leg", 1) - place("left_foot", 1);
	const seconds = mix(0.7, 0.78, old);
	const stride = 2 * leg * mix(1.0, 0.7, old);
	const foot = {
		high: place("left_foot", 1),
		ball: place("left_toe_base", 2) - place("left_foot", 2),
		heel: 0.045,
	};
	const pose = (round: number): Pose => {
		const c = Math.cos((round - 0.06) * turn);
		const s = Math.sin((round - 0.06) * turn);
		return {
			...poses.plain!.make(),
			// Lowest over the foot that stands, highest while none does.
			hips: [
				0.008 * s,
				-0.018 - 0.024 * Math.cos(2 * (round - running.down / 2) * turn),
				0.05,
			],
			pelvis: [2 * s, -8 * c, 7],
			chest: [-2 * s, 15 * c, 7],
			head: [0, -7 * c, -10],
			arms: Object.fromEntries(
				sides.map(({ side, g }) => {
					const swing = -g * c;
					// Nobody runs leaning on a stick: it is carried.
					const held = stick && side === "right";
					return [
						side,
						{
							...arms[side],
							fore: -6 + (held ? 12 : 36) * swing,
							bend: held ? 48 : 84 + 16 * swing,
							turn: -16,
							twist: 20,
							wrist: 2,
							grip: held ? 0.85 : 0.62,
							to: undefined,
							goal: undefined,
							out: Math.max(12, Math.min(arms[side].out, 18)),
						},
					];
				}),
			) as Pose["arms"],
			legs: Object.fromEntries(
				sides.map(({ side }) => [
					side,
					{
						...footfall(
							round + (side === "left" ? 0 : 0.5),
							stride,
							foot,
							running,
						),
						out: -0.03,
						turn: 2,
					},
				]),
			) as Pose["legs"],
		};
	};
	return {
		name: "run",
		seconds,
		speed: stride / seconds,
		at: (second) => stood(rig, joints, pose(second / seconds), age, who),
	};
}

/** All there is, the one to begin with first. */
export const motions = (who: Who, pose: Pose): Motion[] =>
	[idle, walk, run, wave, talk, nod].map((make) => make(who, pose));

/** When lids shut in the round of `seconds`, and how far they are at a time: 1 is shut. */
export function blinking(seconds: number) {
	const at = [1.3, 4.1, 6.9].filter((s) => s < seconds - 0.3);
	return (second: number) =>
		Math.max(
			0,
			...at.map((s) => 1 - Math.abs(((second % seconds) - s) / 0.09)),
		);
}
