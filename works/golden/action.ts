import { MathUtils } from "three";
import { trajectory } from "../../film/animation";
import type { MadeAnimal } from "../../scripts/animals/animal";
import { buildMoodMotion } from "../../scripts/animals/mood";
import { buildMotion } from "../../scripts/animals/motion";
import { BONE_INDEX as B } from "../../scripts/animals/rig";
import { walkDistance, walkPose } from "../../scripts/animals/support";

const tau = Math.PI * 2;
const ease = MathUtils.smoothstep;

// The nose follows a scent. On hearing the call the near ear and eyes
// pick it up first. The dog finishes the step it is already making.
const nose = trajectory([
	[0, 0.025, 0.05],
	[0.62, 0.096, 0.15],
	[1.12, 0.33, 0],
	[1.38, 0.286, -0.14],
	[1.95, 0.07, 0],
	[2.36, 0.1, 0],
	[2.76, -0.122, 0],
	[3.14, -0.046, 0.06],
	[3.72, 0.034, 0],
	[4.19, -0.081, 0],
	[4.67, -0.065, 0.02],
	[5.03, -0.023, 0],
	[5.87, -0.042, -0.018],
	[6.21, -0.132, 0],
	[6.65, -0.074, 0.025],
	[7, -0.086, 0],
]);
const turn = trajectory([
	[0, 0.034, 0],
	[1.36, -0.078, 0],
	[2.28, 0.046, 0],
	[2.48, 0.039, -0.15],
	[2.86, -0.346, -0.29],
	[3.04, -0.369, 0],
	[3.26, -0.334, 0],
	[3.81, -0.517, -0.12],
	[4.17, -0.534, 0],
	[4.68, -0.465, 0],
	[5.2, -0.422, 0],
	[5.91, -0.434, -0.015],
	[6.42, -0.483, 0],
	[7, -0.463, 0],
]);
const tilt = trajectory([
	[0, 0, 0],
	[2.54, 0, 0],
	[2.83, 0.068, 0],
	[3.65, -0.018, 0],
	[4.34, 0.025, 0],
	[4.66, -0.025, -0.49],
	[4.94, -0.294, 0],
	[5.16, -0.234, 0.05],
	[5.56, -0.248, 0],
	[5.91, -0.196, 0.42],
	[6.23, 0.056, 0],
	[6.51, 0.014, -0.045],
	[7, 0.004, 0],
]);
const wag = trajectory([
	[0, 0, 0.86],
	[1.35, 1.01, 0.65],
	[2.45, 1.96, 0.7],
	[2.94, 2.56, 1.65],
	[3.83, 4.05, 1.31],
	[4.83, 5.26, 0.82],
	[5.86, 6.08, 0.84],
	[7, 7.71, 1.49],
]);
const pulse = (t: number, start: number, peak: number, end: number) =>
	ease(t, start, peak) - ease(t, peak, end);

const skip = trajectory([
	[0, 0.155, 1.335],
	[0.81, 1.298, 1.55],
	[1.49, 2.34, 1.4],
	[2.24, 3.29, 1.29],
	[2.89, 4.245, 1.64],
	[3.77, 5.63, 1.41],
	[7, 10.14, 1.41],
]);

export function called(dog: MadeAnimal, prancing = false) {
	const { rest, family, shoulderHeight: h } = dog;
	const walk = buildMotion("walk", rest, family, h);
	const happy = prancing ? buildMoodMotion(dog, "joy") : undefined;
	const stride = happy?.stride ?? walk.speed * walk.seconds;
	const stop = happy ? 5.63 : 4.63;
	const sniff = (t: number) =>
		happy ? 0.32 * nose(t) - 0.049 * pulse(t, 0.11, 0.62, 1.18) : nose(t);
	return (time: number) => {
		const cycle = happy ? skip(time) : time / walk.seconds + 0.135;
		const z = stride * (walkDistance(cycle, stop) - walkDistance(stop, stop));
		const breathing = Math.sin((time - 3.85) * 2.98) * ease(time, 3.12, 4.06);
		const frame =
			happy?.pose(cycle, stop, breathing) ??
			walkPose(rest, h, stride, cycle, stop, breathing);
		const r = frame.rotations;
		const pace = frame.walking ?? 0;
		// The skull begins the turn. The neck catches up and takes some
		// of its weight. Head pitch is relative to the moving neck.
		const pitch = sniff(time),
			yaw = turn(time),
			roll = tilt(time);
		const nod = 0.012 * breathing;
		const lower = 0.59 * sniff(time - 0.102) + nod;
		const neckYaw = 0.52 * turn(time - 0.106);
		r[B.neck1]![0] += lower;
		r[B.neck1]![1] += neckYaw * 0.64;
		r[B.neck2]![0] += lower * 0.32;
		r[B.neck2]![1] += neckYaw * 0.36;
		r[B.head]![0] += pitch - 1.32 * lower + 0.48 * nod;
		r[B.head]![1] += yaw - neckYaw;
		r[B.head]![2] += roll;
		// Follow-through of the two hanging flaps after a change in
		// direction. Absolute samples keep this seekable in either direction.
		for (const [j, sign] of [
			[B.ear_l_1, 1],
			[B.ear_r_1, -1],
		] as const) {
			const s = time - (sign > 0 ? 0.089 : 0);
			const perk =
				pulse(s, 2.32, 2.49, 2.97) +
				0.62 * pulse(s, 4.39, 4.6, 5.28) +
				0.33 * pulse(s, 6.03, 6.14, 6.34);
			const bounce =
				(happy ? 1.86 : 1) *
				pace *
				Math.sin(cycle * tau * 2 - 1.41 + 0.3 * sign);
			const drag =
				sniff(time - 0.083) - pitch + 0.64 * sign * (yaw - turn(time - 0.096));
			r[j] = [
				-0.104 * perk,
				sign * 0.12 * perk,
				sign * (0.115 * perk + 0.044 * bounce + (happy ? 0.109 : 0)),
			];
			r[j + 1] = [
				drag * 0.93 - 0.082 * bounce,
				0,
				tilt(time - 0.09) - roll - 0.6 * roll + sign * 0.022 * bounce,
			];
			r[j + 2] = [
				0.45 * drag - 0.041 * pace * Math.sin(cycle * tau * 2 - 2.34),
				0,
				0.48 * (tilt(time - 0.135) - roll),
			];
		}
		// One wag propagates down the five tail links. A low, easy swing
		// gives way to a higher, faster one after the dog recognises us.
		for (let i = 0; i < 5; i++) {
			const t = time - i * 0.048;
			const joy =
				ease(t, 2.47, 3.04) -
				0.72 * ease(t, 3.84, 4.92) +
				0.66 * ease(t, 5.81, 6.47);
			const wave = (wag(t) + (happy ? t * 0.79 : 0)) * tau;
			const amp =
				(happy ? 0.229 + 0.051 * joy : 0.089 + 0.117 * joy) * (1 - i * 0.127);
			const lift =
				i === 0
					? happy
						? 0.19 + 0.092 * joy
						: -0.236 + 0.403 * joy - 0.096 * pulse(t, 0.61, 1.39, 2.27)
					: i === 1
						? -0.086 + 0.062 * joy
						: 0;
			r[B.tail1 + i] = [
				lift +
					0.028 * Math.cos(2 * wave - i * 0.14) +
					(i === 0 ? -r[B.pelvis]![0] : 0),
				amp * Math.sin(wave) + 0.036 * pace * Math.sin(tau * cycle - i * 0.73),
				0,
			];
		}
		const blinkAt = (t: number) =>
			ease(time, t - 0.046, t) - ease(time, t + 0.019, t + 0.13);
		const blink =
			blinkAt(1.66) + 0.86 * blinkAt(2.69) + blinkAt(4.18) + blinkAt(6.05);
		const gaze = [
			-0.93 * pulse(time, 2.335, 2.473, 2.975) -
				0.37 * pulse(time, 3.19, 3.42, 4.08) +
				0.31 * pulse(time, 4.315, 4.49, 4.88) -
				0.23 * pulse(time, 5.75, 5.9, 6.33),
			-0.51 * pulse(time, 0.36, 0.76, 1.39) +
				0.69 * pulse(time, 2.31, 2.51, 2.89) +
				0.32 * pulse(time, 5.82, 5.94, 6.32),
		] as const;
		return {
			frame,
			blink: happy ? blink + 0.115 * (1 - blink) : blink,
			gaze,
			z,
		};
	};
}
