/** Turns, eases, and where a person's bones are while a stance is being put together. */
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Rig, Side, Stance } from "./people";

export const X = new Vector3(1, 0, 0);
export const Y = new Vector3(0, 1, 0);
export const Z = new Vector3(0, 0, 1);
const DEG = Math.PI / 180;

/** A turn about an axis, in degrees. */
export const about = (axis: Vector3, degrees: number) =>
	new Quaternion().setFromAxisAngle(axis, degrees * DEG);
export const all = (...turns: readonly Quaternion[]) =>
	turns.reduce((sum, turn) => sum.multiply(turn), new Quaternion());
export const inverse = (turn: Quaternion) => turn.clone().invert();
/** The turn that takes x, y and z to these three. */
export const frame = (x: Vector3, y: Vector3, z: Vector3) =>
	new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, low = 0, high = 1) =>
	Math.min(high, Math.max(low, x));
/** From 0 at `a` to 1 at `b`, beginning and ending at rest, as a limb does that is moved on purpose. */
export function eased(x: number, a = 0, b = 1) {
	const t = clamp((x - a) / (b - a));
	return t * t * t * (t * (6 * t - 15) + 10);
}
/**
 * From 0 at `a` to 1 at `b`, up to speed in the first `ramp` of the way and down from it in the last: what goes a long
 * way so is nowhere as quick as what goes `eased`.
 */
export function span(how: number, a: number, b: number, ramp = 0.25) {
	const t = clamp((how - a) / (b - a));
	const off = Math.min(t, 1 - t);
	if (off >= ramp) return (t - ramp / 2) / (1 - ramp);
	const near = (off * off) / (2 * ramp * (1 - ramp));
	return t < ramp ? near : 1 - near;
}

/** The greater of two, without a corner where they change places: at the most `soft / 2` more. */
export const most = (a: number, b: number, soft: number) =>
	(a + b + Math.hypot(a - b, soft)) / 2;
/** Goes on as it is for the first `free` part of the way to `end`, then ever more slowly, and never gets there. */
export function within(x: number, end: number, free = 0.8) {
	const [from, rest] = [Math.abs(x) - free * end, (1 - free) * end];
	if (from <= 0) return x;
	return Math.sign(x) * (free * end + rest * (1 - Math.exp(-from / rest)));
}

/** A stance in the making: bones are turned one after the other, and it can be asked where that has taken them. */
export class Bones {
	readonly turns: Map<string, Quaternion>;
	readonly hips: Vector3;
	constructor(
		private readonly built: { rig: Rig; joints: Float32Array },
		{ turns, hips }: Stance,
	) {
		this.turns = new Map(
			[...turns].map(([name, turn]) => [name, turn.clone()]),
		);
		this.hips = hips.clone();
	}
	get names(): readonly string[] {
		return this.built.rig.names;
	}
	index(name: string) {
		return this.built.rig.names.indexOf(name);
	}
	/** Where a joint is in the shape's own stance. */
	rest(name: string) {
		const { joints } = this.built;
		return new Vector3().fromArray(joints, this.index(name) * 3);
	}
	own(name: string) {
		return this.turns.get(name) ?? new Quaternion();
	}
	private above(name: string) {
		const { names, parents } = this.built.rig;
		const up = parents[this.index(name)]!;
		return up < 0 ? undefined : names[up]!;
	}
	/** How a bone is turned in the person's own frame. */
	turn(name: string): Quaternion {
		const up = this.above(name);
		return up === undefined
			? this.own(name).clone()
			: this.turn(up).multiply(this.own(name));
	}
	/** Where a joint is in the person's own frame. */
	at(name: string): Vector3 {
		const up = this.above(name);
		return up === undefined
			? this.rest(name).add(this.hips)
			: this.carried(up, this.rest(name));
	}
	/** Where a place of the shape's own stance is that goes along with a bone. */
	carried(name: string, place: Vector3) {
		return place
			.clone()
			.sub(this.rest(name))
			.applyQuaternion(this.turn(name))
			.add(this.at(name));
	}
	/** Turns a bone so that it is turned like this in the person's frame. */
	face(name: string, turn: Quaternion) {
		const up = this.above(name);
		this.turns.set(
			name,
			up === undefined ? turn.clone() : inverse(this.turn(up)).multiply(turn),
		);
	}
	/** Turns a bone further, about axes of the bone that it hangs on. */
	add(name: string, turn: Quaternion) {
		this.turns.set(name, turn.clone().multiply(this.own(name)));
	}
	stance(): Stance {
		return { turns: this.turns, hips: this.hips };
	}
}
/** The same for the left and the right. */
export const both = <T>(
	make: (side: Side, g: 1 | -1) => T,
): Record<Side, T> => ({
	left: make("left", 1),
	right: make("right", -1),
});
