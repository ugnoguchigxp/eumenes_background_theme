/**
 * A comb in somebody's hair: over the brow, on the side that has more of it, where those who watch see it. It is bent
 * round the head, and its teeth are in the hair, however far that stands off.
 */
import { Matrix4, Vector3 } from "three";
import type { Dressed } from "./dress";
import { dirOf, headReader } from "./hair-head";
import type { Model } from "./model";
import type { Rig } from "./rig";
import type { Laid } from "./worn-neck";

/** Degrees from the top of the head down to it, and round from the face to a side. */
const DOWN = 44;
const ROUND = 46;
/** Degrees round that place within which the hair is looked for, and how much of it may stick out further. */
const NEAR = 9;
const STRAY = 0.15;
/** Of its height, how much is in the hair. */
const SINKS = 0.5;
/** Degrees that it leans back from standing upright on the hair, to lying flat on it at 90. */
const LEANS = 38;
/** How large it is there: whoever holds one up for others to see holds a larger one. */
const SMALL = 0.72;

type Side = { out: Vector3; round: number; thick: number };

export function pins(model: Model, rig: Rig) {
	const reader = headReader(model, rig);
	const bone = rig.names.indexOf("head");
	/**
	 * `flat`: corners of it from its middle, x to the left of whoever has it on, y up and z forward. `all`: those of the
	 * whole of it, of which `flat` may be but a flower.
	 */
	return (
		{ made, clothes, pieces }: Dressed,
		flat: Float32Array,
		all: readonly Float32Array[] = [flat],
	): Laid => {
		const skull = reader(made, clothes);
		const middle = new Vector3(...skull.c);
		const sewn = new Set(clothes.map(({ name }) => name));
		const hair = pieces.filter(({ name }) => !sewn.has(name));
		const at = new Vector3();
		/** How far off the middle of the head the hair is on one side of the brow, and how much of that is hair. */
		const [left, right] = [1, -1].map((side) => {
			const way = dirOf(DOWN, side * ROUND);
			const out = new Vector3(...way);
			const far = hair.flatMap(({ at: strands }) => {
				const near: number[] = [];
				for (let v = 0; v < strands.length; v += 3) {
					at.fromArray(strands, v).sub(middle);
					if (at.angleTo(out) < (NEAR * Math.PI) / 180) near.push(at.length());
				}
				return near;
			});
			far.sort((a, b) => a - b);
			const skin = skull.radius(way);
			const round = Math.max(
				skin,
				far[Math.floor(far.length * (1 - STRAY))] ?? 0,
			);
			return { out, round, thick: round - skin };
		}) as [Side, Side];
		// (Where hair is parted, one side of a brow may have none.)
		const { out, round } = right.thick > left.thick + 0.004 ? right : left;
		let [low, high] = [Infinity, -Infinity];
		for (const part of all)
			for (let i = 1; i < part.length; i += 3)
				[low, high] = [Math.min(low, part[i]!), Math.max(high, part[i]!)];
		// Its back stands off the hair, and its front looks where those who watch are.
		const aside = new Vector3(0, 1, 0).cross(out).normalize();
		const up = out
			.clone()
			.applyAxisAngle(aside, (-LEANS * Math.PI) / 180)
			.normalize();
		const front = aside.clone().cross(up);
		const foot = middle.clone().addScaledVector(out, round);
		const lifts = SMALL * (-low - SINKS * (high - low));
		const place = new Matrix4()
			.makeBasis(aside, up, front)
			.setPosition(foot.addScaledVector(up, lifts));
		const laid = new Float32Array(flat.length);
		const many = flat.length / 3;
		for (let v = 0; v < many; v++) {
			at.fromArray(flat, v * 3).multiplyScalar(SMALL);
			const turn = at.x / round;
			// (The middle keeps its place, and the ends go back round the head.)
			at.set(
				Math.sin(turn) * (round + at.z),
				at.y,
				Math.cos(turn) * (round + at.z) - round,
			);
			at.applyMatrix4(place).toArray(laid, v * 3);
		}
		const [of, hold] = [new Uint8Array(many * 4), new Uint8Array(many * 4)];
		for (let v = 0; v < many; v++) [of[v * 4], hold[v * 4]] = [bone, 255];
		return { at: laid, of, hold, comes: { bone: "head", at: place } };
	};
}
