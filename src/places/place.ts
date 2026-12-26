/**
 * What a place is to whoever stays in it, and does not go through it as a theme does: people and things can be put into
 * its scene, and it is seen from anywhere.
 */
import type { Atmosphere } from "../parts/climate/atmosphere";
import type { PostGrade } from "../parts/stage-light";
import type { Shone } from "../parts/sun-shadows";
import type { Pose } from "../parts/walking/walker";

export type Place = {
	/** For whoever is put into it; none where nobody can be. */
	people?: Shone | undefined;
	/**
	 * Has the scene's places count from there in the world, for whoever stays: rain and snow go by the clock alone from
	 * then on.
	 */
	settle(x: number, z: number): void;
	/** Degrees from the top of the picture to its bottom. */
	lens(degrees: number): void;
	resize(width: number, height: number, pixels: number): void;
	/** Whether all is made that it needs. */
	readonly ready: boolean;
	/** Has that made, while the page goes on, for a picture from `first`. */
	raise(
		done: () => void,
		failed: (reason?: unknown) => void,
		light: Atmosphere,
		first: Pose,
	): void;
	/** One picture; with `still` all that it shows is made at once. */
	draw(
		pose: Pose,
		clock: number,
		light: Atmosphere,
		still: boolean,
		dt?: number,
		grade?: PostGrade,
	): void;
	/** The light on one who is there, by that of the open country. */
	on?(light: Atmosphere): Atmosphere;
	dispose(): void;
};

/** Seen from `eye` towards `to`, both in the world, by one who stands `along` the way there. */
export function poseFrom(
	eye: readonly [number, number, number],
	to: readonly [number, number, number],
	along: number,
): Pose {
	const [x, y, z] = [to[0] - eye[0], to[1] - eye[1], to[2] - eye[2]];
	return {
		eye: [...eye],
		yaw: Math.atan2(z, x),
		pitch: Math.atan2(y, Math.hypot(x, z)),
		roll: 0,
		roadYaw: 0,
		phase: 0,
		bob: 0,
		sway: 0,
		walked: along,
		velocity: [0, 0, 0],
		speed: 0,
	};
}
