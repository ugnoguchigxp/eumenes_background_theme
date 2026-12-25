/** Things that are held out at somebody: a pistol that is aimed, with both hands, and a shield that one stands behind. */
import { type Quaternion, Vector3 } from "three";
import type { Grip } from "../../../src/player";
import { arm, laid } from "./arms";
import type { Built } from "./built";
import type { Side } from "./people";
import { sideOf } from "./poses";
import { turnedBy } from "./single";
import { type Bones, clamp } from "./turns";

/** How far before the shoulders hands have a pistol, and a shield, of an arm's length. */
const AIMS = 0.76;
const GUARDS = 0.66;
/** Metres that whom it is aimed at is hit under the eyes, and radians that arms go up or down for it at the most. */
const BREAST = 0.32;
const STEEP = 0.6;

const shoulders = (bones: Bones) =>
	bones.at("left_arm").lerp(bones.at("right_arm"), 0.5);
/** From between the shoulders, a little up toward the eyes, to the breast of whoever it is aimed at. */
function line(bones: Bones, built: Built, to: Vector3 | undefined) {
	const from = shoulders(bones);
	from.y += 0.45 * (bones.carried("head", built.lips).y - from.y);
	const way = (to ?? from.clone().add(new Vector3(0, BREAST, 4)))
		.clone()
		.sub(from);
	way.y -= BREAST;
	const far = Math.hypot(way.x, way.z);
	way.y = far * Math.tan(clamp(Math.atan2(way.y, far), -STEEP, STEEP));
	return { from, way: way.normalize() };
}

/** Where the palm is that has a thing aimed or held before them, and how the thing is turned there. */
export function armed(
	bones: Bones,
	built: Built,
	side: Side,
	grip: Grip,
	how: "aim" | "guard",
	to: Vector3 | undefined,
): { turn: Quaternion; palm: Vector3 } {
	const g = sideOf(side);
	if (how === "guard")
		return {
			// (Their own palm looks at them: the back of the hand is to the board.)
			turn: turnedBy(
				grip,
				new Vector3(0, 0, -1),
				new Vector3(-g, 0.3, 0).normalize(),
			),
			palm: shoulders(bones).add(
				new Vector3(g * 0.02, -0.24 * built.arm, GUARDS * built.arm),
			),
		};
	const { from, way } = line(bones, built, to);
	const looks = new Vector3(-g, 0, 0);
	looks.addScaledVector(way, -looks.dot(way)).normalize();
	return {
		turn: turnedBy(grip, looks, way),
		palm: from
			.addScaledVector(way, AIMS * built.arm)
			.add(new Vector3(g * (grip.about ?? 0) * 0.5, 0, 0)),
	};
}

/** The other hand comes round the one that has a pistol, once that is before them. */
export function supported(
	bones: Bones,
	built: Built,
	side: Side,
	much: number,
	to: Vector3 | undefined,
) {
	const g = sideOf(side);
	const { from, way } = line(bones, built, to);
	const palm = from
		.addScaledVector(way, AIMS * built.arm + 0.012)
		.add(new Vector3(g * 0.034, -0.028, 0));
	const into = new Vector3(-g, 0.12, -0.25).normalize();
	const along = way
		.clone()
		.add(new Vector3(-g * 0.35, 0.1, 0))
		.normalize();
	const { turns } = arm(
		bones,
		built,
		side,
		{ palm, into, along },
		{ aside: 42, curl: 1.9, along, firm: 1, low: 0.9 },
	);
	// (It is eased already: eased once more, the hand would leap.)
	laid(bones, turns, much);
}
