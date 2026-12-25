import {
	AnimationMixer,
	type AnimationClip,
	type Object3D,
	Quaternion,
} from "three";
import { smooth } from "../src/algorithms/vector";

/** A sampled track, in local seconds. Keys are strictly increasing. */
type Key<T> = readonly [number, T];
function curve<T>(
	keys: readonly Key<T>[],
	interpolate: (a: T, b: T, t: number, span: number) => T,
) {
	if (
		!keys.length ||
		keys.some(
			([s], i) => !Number.isFinite(s) || (i > 0 && keys[i - 1]![0] >= s),
		)
	)
		throw new RangeError("キーの時刻は昇順で指定してください。");
	return (time: number) => {
		if (!Number.isFinite(time)) throw new RangeError("時刻は有限の秒数です。");
		const i = keys.findIndex(([t]) => t > time);
		if (i <= 0) return keys[i === 0 ? 0 : keys.length - 1]![1];
		const [a, x] = keys[i - 1]!,
			[b, y] = keys[i]!;
		return interpolate(x, y, (time - a) / (b - a), b - a);
	};
}
/** Cubic Hermite interpolation. The third field is velocity in units per second. */
export function trajectory(
	keys: readonly (readonly [number, number, number])[],
) {
	const sample = curve(
		keys.map(([time, value, slope]) => [time, { value, slope }] as const),
		(a, b, t, dt) => ({
			value:
				a.value +
				(b.value - a.value) * t * t * (3 - 2 * t) +
				dt * t * (1 - t) * (a.slope * (1 - t) - b.slope * t),
			slope: 0,
		}),
	);
	return (time: number) => sample(time).value;
}
export function keyframes(
	keys: readonly Key<number>[],
	mode: "smooth" | "linear" | "hold" = "smooth",
) {
	return curve(
		keys,
		(a, b, x) =>
			a +
			(b - a) * (mode === "hold" ? 0 : mode === "smooth" ? smooth(0, 1, x) : x),
	);
}
export function rotations(keys: readonly Key<Quaternion>[]) {
	const sample = curve(keys, (a, b, x) =>
		new Quaternion().slerpQuaternions(a, b, x),
	);
	return (time: number) => sample(time).clone();
}
/** Local bone rotations, from base to top layer. Missing joints retain their previous pose. */
type Pose = ReadonlyMap<string, Quaternion>;
export function blendPose(
	base: Pose,
	layers: readonly { turns: Pose; weight: number; mode: "replace" | "add" }[],
) {
	const result = new Map([...base].map(([name, q]) => [name, q.clone()]));
	for (const { turns, weight, mode } of layers) {
		if (!(weight >= 0 && weight <= 1))
			throw new RangeError("動きの重みは0から1までです。");
		if (!weight) continue;
		for (const [joint, rotation] of turns) {
			const q = result.get(joint) ?? new Quaternion();
			if (mode === "replace") q.slerp(rotation, weight);
			else q.multiply(new Quaternion().slerp(rotation, weight));
			result.set(joint, q);
		}
	}
	return result;
}
/** Seek an imported clip without integrating deltas. Repeat explicitly with loop(). */
export function clipAt(root: Object3D, clip: AnimationClip) {
	const mixer = new AnimationMixer(root);
	const action = mixer.clipAction(clip).play();
	action.paused = true;
	return {
		set(second: number) {
			if (!Number.isFinite(second))
				throw new RangeError("時刻は有限の秒数です。");
			action.time = Math.min(clip.duration, Math.max(0, second));
			mixer.update(0);
		},
		dispose() {
			mixer.stopAllAction();
			mixer.uncacheRoot(root);
		},
	};
}
/** Repeat a section in either direction, also before the start. */
export function loop(time: number, period: number) {
	if (!(period > 0 && Number.isFinite(period)))
		throw new RangeError("周期は正の秒数です。");
	return time - Math.floor(time / period) * period;
}
/** Seekable fixed-step integrator. State snapshots also contain velocities and random state. */
export function simulation<T>(
	initial: T,
	hz: number,
	step: (state: T, dt: number, tick: number) => void,
) {
	if (!Number.isSafeInteger(hz) || hz < 1)
		throw new RangeError("刻みは正の整数で指定してください。");
	const saved = [structuredClone(initial)];
	return (second: number) => {
		if (!Number.isFinite(second) || second < 0)
			throw new RangeError("時刻が不正です。");
		const last = Math.floor(second * hz);
		let n = Math.min(Math.floor(last / hz), saved.length - 1) * hz;
		const state = structuredClone(saved[n / hz]!);
		while (n < last) {
			step(state, 1 / hz, n++);
			if (n % hz === 0) saved[n / hz] = structuredClone(state);
		}
		return state;
	};
}
