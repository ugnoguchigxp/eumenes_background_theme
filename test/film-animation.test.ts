import { test, expect } from "bun:test";
import {
	AnimationClip,
	NumberKeyframeTrack,
	Object3D,
	Quaternion,
	Vector3,
} from "three";
import { trajectory, blendPose, clipAt } from "../film/animation";
import { at, duration } from "../examples/film/orrery/motion";
import { onStage, heldOf } from "../src/props/made";
import { chest } from "../src/things/chest";

test("film motion respects tangent units, joint masks and local additive order", () => {
	const travel = trajectory([
		[1, 0, 1],
		[3, 2, 0],
	]);
	expect(travel(0)).toBe(0);
	expect(travel(2)).toBe(1.25);
	expect(travel(1.00001) / 0.00001).toBeCloseTo(1, 4);
	expect(travel(3)).toBe(2);
	const yaw = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.7);
	const arm = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.6);
	const step = new Map([
		["leg", arm],
		["shoulder", yaw],
	]);
	const wave = new Map([["shoulder", arm]]);
	const result = blendPose(step, [{ turns: wave, weight: 0.5, mode: "add" }]);
	expect(result.get("leg")).toEqual(arm);
	expect(
		result
			.get("shoulder")!
			.angleTo(yaw.clone().multiply(new Quaternion().slerp(arm, 0.5))),
	).toBeCloseTo(0);
	expect(
		blendPose(step, [{ turns: wave, weight: 1, mode: "replace" }]).get(
			"shoulder",
		),
	).toEqual(arm);
	expect(yaw.x).toBe(0);
});
test("a clip is seekable through its final key and releases the original pose", () => {
	const root = new Object3D();
	root.position.x = -1;
	const animation = clipAt(
		root,
		new AnimationClip("slide", 1, [
			new NumberKeyframeTrack(".position[x]", [0, 1], [0, 2]),
		]),
	);
	for (const t of [0.5, 1, 0.2, 0.8, 0, 1]) {
		animation.set(t);
		expect(root.position.x).toBeCloseTo(2 * t);
	}
	animation.dispose();
	expect(root.position.x).toBe(-1);
});
test("key poses and the seam", () => {
	expect(at(0)).toEqual({ lid: 0, lift: 0, angle: 0 });
	expect(at(1.2)).toEqual({ lid: 1, lift: 0, angle: 0 });
	expect(at(1.65).lift).toBeCloseTo(0.5, 10);
	expect(at(3).angle).toBeCloseTo(Math.PI, 10);
	expect(at(3).lift).toEqual(1);
	expect(at(4.8).lift).toBe(0);
	expect(at(5.8).lid).toBe(0);
	expect(at(duration).angle).toBeCloseTo(2 * Math.PI, 10);
});
test("the mechanism fits, its mast is connected and the lid clears it", () => {
	const [w, h, d] = heldOf(onStage(chest), {
		lid: "round",
		bands: "iron",
		stuff: "walnut",
	}).opens!.room;
	expect(Math.min(w, d) / 2).toBeGreaterThan(0.141);
	expect(h).toBeGreaterThan(0.18 + 0.039);
	for (let i = 0; i <= duration * 120; i++) {
		const m = at(i / 120);
		expect(m.lid).toBeWithin(0, 1.000001);
		expect(m.lift).toBeWithin(0, 1.000001);
		if (m.lift > 0) expect(m.lid).toBe(1);
		expect(0.119 - m.lift * 0.098).toBeGreaterThan(0.02);
	}
});
test("order, time and sampling rate", () => {
	const frames = Array.from({ length: 180 }, (_, i) => at(i / 30));
	for (const i of [111, 0, 89, 89, 1, 179, 91, 21, 53])
		expect(at(i / 30)).toEqual(frames[i]!);
	for (let i = 0; i < 36; i++)
		expect(at((i * 4) / 24)).toEqual(at((i * 5) / 30));
	for (let i = 1; i < frames.length; i++) {
		expect(Math.abs(frames[i]!.lid - frames[i - 1]!.lid)).toBeLessThanOrEqual(
			0.051,
		);
		expect(Math.abs(frames[i]!.lift - frames[i - 1]!.lift)).toBeLessThanOrEqual(
			0.056,
		);
		expect(Math.abs(frames[i]!.angle - frames[i - 1]!.angle)).toBeLessThan(
			0.122,
		);
	}
});
