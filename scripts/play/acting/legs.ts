/** Legs that reach from the hips to where the feet are, and the hems that hang over them. */
import { Vector3 } from "three";
import type { Built } from "./built";
import { hems, type Side, sides } from "./people";
import type { FootNow } from "./steps";
import {
	about,
	type Bones,
	clamp,
	eased,
	frame,
	inverse,
	mix,
	most,
	within,
	X,
	Y,
} from "./turns";

const DOWN = new Vector3(0, -1, 0);
/** How far a leg stretches, of its whole length: quite straight, a knee would snap. */
const STRETCH = 0.9965;

/** Degrees that an apron comes up towards the breast at the most, from where it hangs. */
const LAP = 128;

/** How much the leg that is behind holds back cloth that is wound round both, while they stand and walk. */
const TAUT = 0.3;

/** How near the ankle may come to the hip, of the same. */
const FOLDED = 0.29;

/** How much too high the hips are for each foot to be reached. */
const short = (bones: Bones, { leg }: Built, feet: Record<Side, FootNow>) =>
	sides.map(({ side }) => {
		const from = bones.at(`${side}_leg`);
		const to = feet[side].ankle;
		const flat = Math.hypot(to.x - from.x, to.z - from.z);
		const high = Math.sqrt(Math.max(0, (leg * STRETCH) ** 2 - flat ** 2));
		return from.y - to.y - high;
	}) as [number, number];
/** How far the hips have to come down for both feet. */
export const sinking = (...of: Parameters<typeof short>) =>
	most(0, most(...short(...of), 0.004), 0.004) - 0.002;

/**
 * Sets the hips down as far as both feet are reached, and turns both legs to them. The feet are in the person's own
 * frame. `deep` is how far they crouch, 0 to 1: a hem that hangs straight otherwise then lies along the legs. `open` is
 * how many degrees the knees go apart for it, and `pitch` how many the hips are bent forward.
 */
export function stood(
	bones: Bones,
	built: Built,
	feet: Record<Side, FootNow>,
	{ deep, open, pitch }: { deep: number; open: number; pitch: number },
) {
	bones.hips.y -= sinking(bones, built, feet);
	// A thigh on its shin leaves the hips no lower: from there on it is the back that bends.
	const folded = sides.map(({ side }) => {
		const from = bones.at(`${side}_leg`);
		const to = feet[side].ankle;
		const flat = Math.hypot(to.x - from.x, to.z - from.z);
		const least = Math.sqrt(Math.max(0, (built.leg * FOLDED) ** 2 - flat ** 2));
		return least - (from.y - to.y);
	}) as [number, number];
	bones.hips.y += most(0, most(...folded, 0.02), 0.02) - 0.002;
	const gone = sides.map(({ side, g }) =>
		reached(bones, feet[side], side, g, open),
	);

	const back = inverse(bones.turn("hips")).multiply(bones.turn("spine_3"));
	const round = (2 * Math.atan2(back.x, back.w) * 180) / Math.PI;
	// A hem hangs over both legs: before the one that is ahead, behind the one that is not.
	for (const { hem, way } of hems) {
		const furthest = (of: "thigh" | "shin") =>
			way * most(...(gone.map((it) => way * it[of]) as [number, number]), 0.5);
		// (Before them it hangs a little way off, and stays as it hangs until they have come so far.)
		const held = built.wound ? TAUT * (1 - deep) : 0;
		const other = way * Math.min(...gone.map(({ thigh }) => way * thigh));
		const pushed = mix(furthest("thigh"), other, held);
		const slack = hem === "front" ? built.slack : 0;
		// (Both legs may go from under it. Then it hangs; but somebody who crouches or sits has it with them, or it would end in the ground.)
		const lifted =
			way *
			(most(way * pushed - slack, 0, 6) - deep * most(-way * pushed, 0, 6));
		const shin = furthest("shin");
		// What lies in a lap stays there: it goes no nearer to a breast that is bent over it, or it would come out behind.
		const thigh =
			hem === "front" && built.apron
				? within(lifted + pitch + round, LAP, 0.75) - pitch - round
				: lifted;
		// Cloth is heavy: it does not fly up behind a heel as far as the shin goes.
		// (Wound round both, it is pulled in under the knee that is ahead.)
		const low = clamp(
			shin,
			mix(built.wound && hem === "front" ? -30 : -16, -80, deep),
			mix(16, 30, deep),
		);
		bones.turns.set(`hem_${hem}`, about(X, -thigh - pitch));
		bones.turns.set(`hem_${hem}_low`, about(X, thigh - low));
	}
}

/** Turns one leg; says how many degrees its two parts go forward. */
function reached(
	bones: Bones,
	{ ankle: to, turn, toes }: FootNow,
	side: Side,
	g: number,
	open: number,
) {
	const [a, b, c] = ["leg", "knee", "foot"].map((name) =>
		bones.rest(`${side}_${name}`),
	) as [Vector3, Vector3, Vector3];
	const [thigh, shin] = [a.distanceTo(b), b.distanceTo(c)];
	const from = bones.at(`${side}_leg`);
	const way = to.clone().sub(from);
	const far = clamp(
		way.length(),
		(thigh + shin) * 0.2,
		(thigh + shin) * 0.9995,
	);
	way.normalize();
	// The knee goes the way that the foot points.
	const ahead = new Vector3(0, 0, 1)
		.applyQuaternion(turn)
		.setY(0)
		.normalize()
		.applyQuaternion(about(Y, g * (5 + open)));
	// (A leg that goes straight ahead, as of whoever sits on the ground, has its knee over it: it would turn over to either side for nothing.)
	const across = new Vector3()
		.crossVectors(ahead, way)
		.normalize()
		.lerp(
			new Vector3().crossVectors(ahead, DOWN),
			eased(ahead.dot(way), 0.6, 0.85),
		);
	const front = new Vector3().crossVectors(way, across).normalize();
	const cos = (thigh ** 2 + far ** 2 - shin ** 2) / (2 * thigh * far);
	const angle = Math.acos(clamp(cos, -1, 1));
	const knee = from
		.clone()
		.addScaledVector(way, Math.cos(angle) * thigh)
		.addScaledVector(front, Math.sin(angle) * thigh);
	const along = (down: Vector3, aside: Vector3) => {
		const y = down.clone().negate().normalize();
		const x = aside.clone().addScaledVector(y, -aside.dot(y)).normalize();
		return frame(x, y, new Vector3().crossVectors(x, y));
	};
	const rest = X.clone().applyQuaternion(about(Y, g * 6));
	const [upper, lower] = [
		[knee.clone().sub(from), b.clone().sub(a)],
		[to.clone().sub(knee), c.clone().sub(b)],
	].map(([now, was]) =>
		// (By what it bends about: by where ahead is, a thigh would turn half round once the knee is over the hip, and a skirt with it.)
		along(now!, across).multiply(inverse(along(was!, rest))),
	) as [ReturnType<typeof frame>, ReturnType<typeof frame>];
	bones.face(`${side}_leg`, upper);
	bones.face(`${side}_knee`, lower);
	bones.face(`${side}_foot`, turn);
	bones.turns.set(`${side}_toe_base`, about(X, -toes));
	// (Against how the leg hangs in the shape's own stance, whose hem the bones were put into.)
	const fore = (now: Vector3, was: Vector3) =>
		((Math.atan2(now.z, -now.y) - Math.atan2(was.z, -was.y)) * 180) / Math.PI;
	return {
		thigh: fore(knee.clone().sub(from), b.clone().sub(a)),
		shin: fore(to.clone().sub(knee), c.clone().sub(b)),
	};
}
