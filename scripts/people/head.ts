/** What the light and the drawn line have to know of a head. Needs no screen. */
import { Box3, Vector3 } from "three";
import type { Model } from "./model";
import type { Made } from "./person";

const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};
/** For each corner: millimetres outside the lips' edge, how much it is ear, how much inside of the mouth. */
export function zones(model: Model) {
	const out = new Float32Array(model.corners * 3);
	for (let v = 0; v < model.corners; v++) {
		out[v * 3] = v < model.head ? (model.zones[v * 3]! - 128) / 20 : -9;
		if (v >= model.head) continue;
		out[v * 3 + 1] = model.zones[v * 3 + 1]! / 255;
		out[v * 3 + 2] = model.zones[v * 3 + 2]! / 255;
	}
	return out;
}
/** Where in the iris each corner lies: only eyes have it, but a shape is as long as all its corners. */
export function gazes(model: Model) {
	const out = new Float32Array(model.corners * 3);
	out.set(model.gaze);
	// A drawn iris stands in the middle of its opening, which reaches further out than the ball's middle.
	for (let v = 0; v < model.head; v++)
		if (model.gaze[v * 3 + 2])
			out[v * 3]! -= Math.sign(model.at[v * 3]!) * 0.26;
	return out;
}
/** How thick the line is at each corner: none round the eyes, on the lips, in the nose and the mouth. */
export function lined(model: Model) {
	const { head, at } = model;
	const out = new Float32Array(model.corners).fill(1);
	const zone = zones(model);
	const balls = [1, -1].map((g) => {
		const box = new Box3();
		for (let v = 0; v < head; v++)
			if (model.gaze[v * 3 + 2] && at[v * 3]! * g > 0)
				box.expandByPoint(new Vector3().fromArray(at, v * 3));
		return {
			at: box.getCenter(new Vector3()),
			r: box.getSize(new Vector3()).x / 2,
		};
	});
	const here = new Vector3();
	for (let v = 0; v < head; v++) {
		here.fromArray(at, v * 3);
		const lid = Math.min(...balls.map((b) => here.distanceTo(b.at) - b.r));
		const nostril = Math.hypot(
			Math.abs(here.x) - 0.008,
			here.y - 1.558,
			(here.z - 0.138) * 0.5,
		);
		// Along the ridge of the nose the line is thin: a drawn nose is little more than its tip.
		const ridge =
			smooth(0.016, 0.01, Math.abs(here.x)) *
			smooth(1.566, 1.576, here.y) *
			smooth(1.63, 1.61, here.y) *
			smooth(0.118, 0.128, here.z);
		// The hollow of the temple is no edge from the front.
		const temple = Math.hypot(
			Math.abs(here.x) - 0.056,
			(here.y - 1.615) * 0.6,
			here.z - 0.1,
		);
		// Nor are the wings of the nose and the corners of the mouth: what is seen of them is painted.
		const wing = Math.hypot(
			Math.abs(here.x) - 0.017,
			here.y - 1.565,
			(here.z - 0.125) * 0.6,
		);
		const corner = Math.hypot(
			Math.abs(here.x) - 0.027,
			here.y - 1.5335,
			(here.z - 0.115) * 0.5,
		);
		const edge =
			here.y - 1.492 - 14.5 * Math.max(0, Math.abs(here.x) - 0.02) ** 2;
		// What lies under the jaw makes no line; its edge does, one stroke that swells a little under the chin.
		const under =
			smooth(-0.01, -0.02, edge) *
			smooth(1.43, 1.445, here.y) *
			smooth(0.03, 0.044, here.z);
		const jaw =
			smooth(-0.022, -0.008, edge) *
			smooth(0.014, 0.004, edge) *
			smooth(0.05, 0.062, here.z) *
			(1 + 0.2 * smooth(0.042, 0.006, Math.abs(here.x)));
		const all =
			(1 - under) *
			smooth(0.002, 0.007, lid) *
			smooth(-0.4, -3, zone[v * 3]!) *
			smooth(0.002, 0.006, nostril) *
			(1 - zone[v * 3 + 2]!);
		/** Edges of the face within its outline: seen from before they are none. */
		const within =
			(1 - 0.62 * ridge) *
			(1 - smooth(0.05, 0.03, temple)) *
			smooth(0.005, 0.011, wing) *
			smooth(0.007, 0.015, corner);
		// The whole front of the face lies inside its outline: only the ears, the crown and the jaw make that.
		const before =
			here.z > 0.074 &&
			Math.abs(here.x) < 0.062 &&
			here.y > 1.45 &&
			here.y < 1.67;
		out[v] =
			jaw > 0.01
				? jaw
				: within < 0.75 || before
					? -all * (1 - 0.5 * ridge)
					: all;
	}
	return out;
}
/** Which way a person's skin faces the light: on the head as on a ball, so that its shade is one clean shape. */
export function softened(model: Model, made: Made) {
	const out = made.normal.slice();
	const middle = new Vector3(0, made.eyes[1] - 0.012, made.eyes[2] - 0.088);
	const from = new Vector3();
	const to = new Vector3();
	for (let v = 0; v < model.head; v++) {
		const ear = model.zones[v * 3 + 1]! / 255;
		const much = 0.9 * smooth(1.45, 1.51, model.at[v * 3 + 1]!) * (1 - ear);
		if (!much) continue;
		from
			.fromArray(made.at, v * 3)
			.sub(middle)
			.normalize();
		to.fromArray(made.normal, v * 3)
			.lerp(from, much)
			.normalize()
			.toArray(out, v * 3);
	}
	return out;
}
