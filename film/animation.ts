import { Quaternion } from "three";
import { smooth } from "../src/algorithms/vector";

/** A sampled track, in local seconds. Keys are strictly increasing. */
type Key<T> = readonly [number, T];
function curve<T>(
	keys: readonly Key<T>[],
	interpolate: (a: T, b: T, t: number) => T,
) {
	if (
		!keys.length ||
		keys.some(
			([s], i) => !Number.isFinite(s) || (i > 0 && keys[i - 1]![0] >= s),
		)
	)
		throw new RangeError("キーの時刻は昇順で指定してください。");
	return (time: number) => {
		const i = keys.findIndex(([t]) => t > time);
		if (i <= 0) return keys[i === 0 ? 0 : keys.length - 1]![1];
		const [a, x] = keys[i - 1]!,
			[b, y] = keys[i]!;
		return interpolate(x, y, (time - a) / (b - a));
	};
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
