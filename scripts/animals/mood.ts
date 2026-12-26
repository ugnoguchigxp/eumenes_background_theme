import type { MadeAnimal } from "./animal";
import { buildMotion, type MotionFrame } from "./motion";
import { BONE_INDEX as B } from "./rig";
import { walkPose } from "./support";

export const moods = ["joy", "anger", "sadness", "play"] as const;
export type Mood = (typeof moods)[number];
export const moodLabels: Record<Mood, string> = {
	joy: "喜・うきうき",
	anger: "怒・むすっ",
	sadness: "哀・しょんぼり",
	play: "楽・遊ぼう",
};

const tau = Math.PI * 2;
const unit = (x: number) => Math.min(1, Math.max(0, x));

/** Reusable loops. The optional stop is measured in cycles, as in
 * walkDistance. The film can still direct the eyes and head separately. */
export function buildMoodMotion(dog: MadeAnimal, name: Mood, strength = 1) {
	const amount = unit(strength);
	const { rest, family, shoulderHeight: h } = dog;
	const basic = buildMotion("walk", rest, family, h);
	const play = name === "play";
	const joy = name === "joy" ? amount : 0;
	const sad = name === "sadness" ? amount : 0;
	const angry = name === "anger" ? amount : 0;
	const playful = play ? amount : 0;
	const stride =
		basic.seconds * basic.speed * (1 - 0.116 * joy - 0.34 * angry - 0.39 * sad);
	const seconds = play
		? 2.32
		: basic.seconds * (1 - 0.155 * joy + 0.06 * angry + 0.49 * sad);
	const curl = dog.settled.tail.curl;
	const flap = dog.settled.ears.droop;
	// A shorter lower limb needs room between the folded paw and elbow.
	const clearance =
		rest.head[3 * B.upper_arm_l + 1]! - rest.head[3 * B.front_foot_l + 1]!;
	const room = unit(clearance / (h * 0.61));
	const bowDepth = unit((clearance / h - 0.29) / 0.33);

	function pose(cycle: number, stop = Infinity, breath = 0): MotionFrame {
		const t = cycle * tau;
		const beat = Math.sin(2 * t - 0.84);
		const slow = Math.cos(t);
		// An invitation held low, with a smaller second dip before rising.
		const bend =
			playful * (0.5 - 0.5 * slow) * (0.885 + 0.115 * Math.cos(3 * t + 0.45));
		const bow = bend * bowDepth;
		const frame = walkPose(
			rest,
			h,
			stride,
			play ? 2 : cycle,
			play ? 0 : stop,
			breath,
			{
				prance: joy * room,
				swingScale: 1 - 0.28 * angry - 0.4 * sad,
				swayScale: 1 + 0.18 * joy - 0.75 * angry - 0.4 * sad,
				lower: 0.032 * sad + 0.025 * angry + 0.014 * playful,
				bow,
				extension: 0.215 * playful * room,
			},
		);
		const r = frame.rotations;
		const moving = frame.walking;
		const eager = joy * (0.64 + 0.36 * moving);
		// The muzzle stays directed at the playmate as the chest dips.
		const snap = angry * Math.max(0, Math.cos(t - 0.66)) ** 8;
		r[B.neck1]![0] +=
			-0.216 * eager + 0.49 * sad + 0.375 * angry + 0.058 * snap + 0.385 * bow;
		r[B.neck2]![0] += -0.09 * eager + 0.18 * sad + 0.134 * angry - 0.33 * bow;
		r[B.head]![0] +=
			0.164 * eager +
			0.06 * joy * beat * moving -
			0.334 * angry -
			0.128 * snap -
			0.122 * sad +
			0.072 * sad * slow -
			0.59 * bow;
		r[B.head]![1] +=
			0.086 * sad * Math.sin(t - 0.9) +
			0.068 * joy * Math.sin(t + 0.46) * moving +
			0.16 * playful * Math.sin(t);
		r[B.head]![2] +=
			0.044 * joy * slow * moving +
			0.13 * playful * Math.sin(2 * t + 0.7) +
			0.063 * sad;
		for (const [j, sign] of [
			[B.ear_l_1, 1],
			[B.ear_r_1, -1],
		] as const) {
			const flick =
				joy * moving * Math.sin(2 * t - 1.84 + sign * 0.25) +
				playful * Math.sin(3 * t);
			const back = sad * 0.26 + angry * 0.14;
			r[j] = [
				back * (1 - flap) - 0.15 * angry - 0.11 * joy,
				sign * back,
				sign * (0.102 * flick + 0.075 * eager - back),
			];
			r[j + 1] = [
				flap * (-0.14 * flick + 0.154 * sad),
				0,
				sign * flap * (0.152 * flick - 0.044 * sad),
			];
			r[j + 2] = [
				flap * 0.095 * (joy * moving + playful) * Math.cos(2 * t),
				0,
				0,
			];
		}
		const wag = joy * 0.24 + playful * 0.266;
		const lift = joy * 0.235 + angry * 0.47 - sad * 0.91 + playful * 0.285;
		for (let i = 0; i < 5; i++) {
			const j = B.tail1 + i;
			const prev = r[j] ?? [0, 0, 0];
			const wave = t * (play ? 4 : 1) - i * 0.49;
			const wagAngle =
				wag * (1 - i * 0.132) * Math.sin(wave) +
				0.015 * angry * Math.sin(wave * 2) +
				0.042 * sad * Math.sin(wave);
			const up =
				i === 0
					? lift + 0.059 * wag * Math.cos(2 * wave)
					: i === 1
						? -0.193 * sad - 0.098 * angry
						: 0;
			r[j] = [
				prev[0] * (1 - amount) +
					up * (1 - curl * 0.85) +
					(i === 0 ? -r[B.pelvis]![0] * amount : 0),
				prev[1] * (1 - amount) + wagAngle * (1 - curl),
				-curl * wagAngle * (i === 0 ? 1.4 : 0.12),
			];
		}
		return {
			...frame,
			bow,
			expression: {
				squint: 0.22 * angry + 0.25 * sad + 0.048 * joy,
				slant: 0.56 * angry - 0.42 * sad,
				smile: 0.79 * joy + 0.65 * playful - 0.9 * angry - sad,
			},
		};
	}
	return {
		name,
		seconds,
		speed: play ? 0 : stride / seconds,
		stride: play ? 0 : stride,
		pose,
		at: (time: number) => pose(time / seconds),
	};
}
