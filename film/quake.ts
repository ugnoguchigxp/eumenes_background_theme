/** Shakes a camera as an earthquake does: a fine rattle up and down, then large swings that die away.
 * The second alone decides how it stands, so any frame can be drawn by itself; the camera that is given stays as it is. */
import { Euler, PerspectiveCamera, Quaternion, Vector3 } from "three";
import { randomOf } from "../src/algorithms/random";
import { mix, smooth } from "../src/algorithms/vector";
import type { Seen } from "../src/player";

export type QuakeValues = {
	/** Another seed, other swings. */
	seed: number;
	/** Seconds: when it begins, and how long it is until all is still again. */
	from?: number;
	lasts: number;
	/** Seconds of that: the rattle before the large swings, how long those take to grow, and to die away at the end. */
	rattles?: number;
	grows?: number;
	fades?: number;
	/** All of it at once: at 0 nothing moves, at 1 it goes as far as is said below. */
	strength?: number;
	/** About how many large swings there are in a second. The finest are four times as fast: have that below half the fps. */
	hz?: number;
	/** How much of the large swings is rattle, 0 to 1. */
	rough?: number;
	/** The farthest it is moved, in metres: to the side, and up and down. Less for what is seen from close by. */
	sway?: number;
	heave?: number;
	/** The farthest it is turned, in degrees: up, down and to the sides; and over onto its side. */
	turn?: number;
	roll?: number;
};
/** How far the camera is from where it would be: metres to its right and up, and radians. */
export type Jolt = {
	right: number;
	up: number;
	pitch: number;
	yaw: number;
	roll: number;
};

const STILL: Jolt = { right: 0, up: 0, pitch: 0, yaw: 0, roll: 0 };
/** How strong the rattle is that comes first, beside the large swings. */
const FIRST = 0.3;
/** So many times as fast as the large swings the rattle is. */
const FINE = 2.5;
const RADIANS = Math.PI / 180;

/** From 0 to 1 within so many seconds, or at once. */
const risen = (seconds: number, t: number) =>
	seconds > 0 ? smooth(0, seconds, t) : t < 0 ? 0 : 1;

/** Swings to and fro that never come round again, from -1 to 1. */
function swings(random: () => number, hz: number) {
	const waves = Array.from({ length: 4 }, (_, i) => ({
		speed: 2 * Math.PI * hz * (0.6 + 0.25 * i + 0.2 * random()),
		phase: 2 * Math.PI * random(),
	}));
	return (t: number) =>
		waves.reduce((sum, it) => sum + Math.sin(it.speed * t + it.phase), 0) /
		waves.length;
}

export function quake(values: QuakeValues) {
	const { seed, lasts } = values;
	const all = {
		from: 0,
		rattles: lasts * 0.15,
		grows: lasts * 0.1,
		fades: lasts * 0.4,
		strength: 1,
		hz: 2.5,
		rough: 0.3,
		sway: 0.1,
		heave: 0.05,
		turn: 1.6,
		roll: 1.2,
		...values,
	};
	const { from, rattles, grows, fades, strength, hz, rough } = all;
	for (const [name, value] of Object.entries(all))
		if (!Number.isFinite(value) || (value < 0 && !/^(from|seed)$/.test(name)))
			throw new RangeError(`揺れの ${name} は0以上の数です。${value}`);
	if (!(lasts > 0 && hz > 0))
		throw new RangeError("揺れの lasts と hz は0より大きい数です。");
	if (rough > 1) throw new RangeError("揺れの rough は0から1までです。");
	if (rattles + grows + fades > lasts + 1e-9)
		throw new RangeError(
			"揺れの rattles、grows、fades の合計は lasts までです。",
		);

	/** Each way that it goes has swings of its own, so that none depends on another. */
	const way = (which: number) => {
		const random = randomOf(seed, which);
		const [large, fine] = [swings(random, hz), swings(random, hz * FINE)];
		return (t: number, much: number) => mix(large(t), fine(t), much);
	};
	const [right, up] = [way(0), way(1)];
	const [pitch, yaw, roll] = [way(2), way(3), way(4)];

	function at(time: number): Jolt {
		if (!Number.isFinite(time)) throw new RangeError("時刻は有限の秒数です。");
		const t = time - from;
		if (t <= 0 || t >= lasts || !strength) return STILL;
		const left = strength * (1 - risen(fades, t - (lasts - fades)));
		const large = risen(grows, t - rattles);
		const first = rattles ? FIRST * risen(rattles * 0.3, t) : 0;
		// The rattle goes up and down alone, and the large swings grow out of it.
		const over = left * mix(first, 1, large);
		const finer = mix(1, rough, large);
		const aside = left * large;
		return {
			right: aside * all.sway * right(t, rough),
			up: over * all.heave * up(t, finer),
			pitch: over * all.turn * RADIANS * pitch(t, finer),
			yaw: aside * all.turn * RADIANS * yaw(t, rough),
			roll: aside * all.roll * RADIANS * roll(t, rough),
		};
	}

	const lens = new PerspectiveCamera();
	const [euler, turned] = [new Euler(), new Quaternion()];
	function jolt({ right, up, pitch, yaw, roll }: Jolt) {
		lens.translateX(right).translateY(up);
		lens.quaternion.multiply(
			turned.setFromEuler(euler.set(pitch, yaw, roll, "YXZ")),
		);
	}
	return {
		at,
		/** The camera to draw with: always the same one, set anew from yours. */
		camera(yours: PerspectiveCamera, time: number) {
			lens.copy(yours, false);
			if (yours.parent) {
				yours.updateWorldMatrix(true, false);
				yours.matrixWorld.decompose(lens.position, lens.quaternion, lens.scale);
			}
			jolt(at(time));
			return lens;
		},
		/** The same for the picture of a stage. That is always upright: it has no `roll`. */
		seen(yours: Seen, time: number): Seen {
			const now = at(time);
			if (now === STILL) return yours;
			const { eye, to, fov } = yours;
			lens.up.set(0, 1, 0);
			lens.position.set(...eye);
			lens.lookAt(...to);
			jolt(now);
			const far = Math.hypot(to[0] - eye[0], to[1] - eye[1], to[2] - eye[2]);
			const ahead = new Vector3(0, 0, -far).applyQuaternion(lens.quaternion);
			return {
				eye: lens.position.toArray(),
				to: ahead.add(lens.position).toArray(),
				fov,
			};
		},
	};
}
