/** A walking stick, from the hand that leans on it to the floor. */
import { Matrix4, Vector3 } from "three";
import { swatch } from "./extras-art";
import { builder } from "./extras-mesh";
import { type Pose, stood } from "./pose";
import { moved, type Rig } from "./rig";

/** `fit` is how the person stands; `lift` how high the soles raise them. It goes with the right hand. */
export function cane(
	rig: Rig,
	joints: Float32Array,
	fit: Pose,
	age: number,
	lift: number,
) {
	const hand = rig.names.indexOf("right_hand");
	const bones = moved(rig, joints, stood(rig, joints, fit, age));
	const place = (name: string) => {
		const j = rig.names.indexOf(name);
		return new Vector3().fromArray(joints, j * 3).applyMatrix4(bones[j]!);
	};
	// Its handle runs through the fist, forward and back.
	const grip = place("right_hand_middle_1").lerp(
		place("right_hand_middle_2"),
		0.6,
	);
	const foot = new Vector3(grip.x - 0.012, -lift, grip.z + 0.03);
	const path = [
		new Vector3(0, -0.004, 0.062),
		new Vector3(0, 0.004, 0.045),
		new Vector3(0, 0.006, 0.01),
		new Vector3(0, 0.003, -0.022),
		new Vector3(0, -0.012, -0.042),
		new Vector3(0, -0.04, -0.047),
	].map((p) => new Vector3(p.x, p.y, -p.z).add(grip));
	path.push(path.at(-1)!.clone().lerp(foot, 0.5), foot);
	// Drawn where it stands, it has to be told as it is while the arms are held out.
	const back = new Matrix4().copy(bones[hand]!).invert();
	for (const p of path) p.applyMatrix4(back);
	const wood = swatch(["#6a4630"]);
	const all = builder();
	all.tube(path, (i) => (i < 5 ? 0.0105 : 0.0092 - 0.0006 * (i - 5)), 8, {
		bind: () => [[hand, 1]],
		uv: () => wood.at(0),
	});
	return all.piece("cane", wood.art);
}
