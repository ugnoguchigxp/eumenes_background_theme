/** What of somebody keeps light from the ground, and where their head is, as their bones are turned. */
import { type Color, type Object3D, Vector3 } from "three";
import type { Bulk, Head } from "../../../src/player";
import { type Dressed, type Rig, sides } from "./people";
import { clamp } from "./turns";

/** Metres round the bones: of a shoe, of a shin, and of all that is about the hips. */
const ROUND = { shoe: 0.05, shin: 0.085, hips: 0.2 };
/** All of a body is over the ground of whoever stands: it is seen there from as high as this on, wide and faint. */
const BODY = 1.6;
/** It is under all of a back whose neck is less than so much of its length above the hips: nobody but who lies has it so low. */
const LOW = 0.3;
/** A shoe goes so far beyond its joints: behind the ankle, and before the ball of the foot. */
const HEEL = 0.03;
const TOES = 0.06;

/** The middle of what hangs on the head's bone, from its joint, and half of how high and deep that is. */
function headOf(rig: Rig, { skin, made: { joints } }: Dressed) {
	const bone = rig.names.indexOf("head");
	const [low, high] = [
		new Vector3().setScalar(Infinity),
		new Vector3().setScalar(-Infinity),
	];
	const at = new Vector3();
	for (let v = 0; v < skin.length / 3; v++) {
		if (rig.of[v * 4] !== bone || rig.hold[v * 4]! < 200) continue;
		at.fromArray(skin, v * 3);
		low.min(at);
		high.max(at);
	}
	const middle = low.clone().add(high).divideScalar(2);
	const round = Math.max(high.y - low.y, high.z - low.z) / 2;
	return { off: middle.sub(at.fromArray(joints, bone * 3)), round };
}

/** To be asked once they stand. `tone`: the colour of their skin. */
export function bulkOf(
	group: Object3D,
	rig: Rig,
	dressed: Dressed,
	tone: Color,
) {
	const bone = (name: string) => {
		const found = group.getObjectByName(name);
		if (!found) throw new RangeError(`no such bone: ${name}`);
		return found;
	};
	const [hips, neck, head] = ["hips", "neck", "head"].map(bone) as [
		Object3D,
		Object3D,
		Object3D,
	];
	const legs = sides.map(({ side }) => ({
		knee: bone(`${side}_knee`),
		foot: bone(`${side}_foot`),
		toes: bone(`${side}_toe_base`),
	}));
	/** How far each joint of a foot is above the sole. */
	const { joints } = dressed.made;
	const soles = legs.map(({ foot, toes }) =>
		[foot, toes].map(
			({ name }) => joints[rig.names.indexOf(name) * 3 + 1]! + dressed.lift,
		),
	);
	const { off, round } = headOf(rig, dressed);
	const { r, g, b } = tone.clone().convertLinearToSRGB();
	const skin = 0.21 * r + 0.72 * g + 0.07 * b;
	const at = (from: Object3D, [x, y, z] = [0, 0, 0]) =>
		new Vector3(x, y, z).applyMatrix4(from.matrixWorld);
	return {
		bulks(): Bulk[] {
			const [middle, top] = [at(hips), at(neck)];
			const up = (top.y - middle.y) / top.distanceTo(middle);
			const end = middle.clone().lerp(top, clamp(1 - up / LOW));
			return [
				...legs.flatMap(({ knee, foot, toes }, k) => {
					const [ankle, ball] = soles[k]!;
					const heel = at(foot, [0, ROUND.shoe - ankle!, -HEEL]).toArray();
					const tip = at(toes, [0, ROUND.shoe - ball!, TOES]).toArray();
					return [
						{ from: heel, to: tip, round: ROUND.shoe },
						{
							from: at(foot).toArray(),
							to: at(knee).toArray(),
							round: ROUND.shin,
						},
					];
				}),
				{
					from: middle.toArray(),
					to: end.toArray(),
					round: ROUND.hips,
					high: BODY,
				},
			];
		},
		head: (): Head => ({ at: at(head, off.toArray()).toArray(), round, skin }),
	};
}
