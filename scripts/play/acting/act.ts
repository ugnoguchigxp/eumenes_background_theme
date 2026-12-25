/**
 * How somebody stands at a time, in turns of their bones: all from what the scene says of that time alone. Nothing of
 * the picture before is remembered; what is kept is what follows from a way or a lift as a whole.
 */
import { Matrix4, Quaternion, Vector3 } from "three";
import { type PersonNow, stepAt, type Step } from "../../../src/play";
import type { Around } from "../../../src/player";
import { arm, laid } from "./arms";
import { type Built, rootAt } from "./built";
import { chestTurned, type Gaze, looked } from "./gaze";
import { sinking, stood } from "./legs";
import {
	carried,
	type Carrying,
	carrying,
	crouched,
	type Doing,
	doing,
	held,
	HOLDING,
	leaning,
	type Lifting,
	lifting,
	REACHING,
	touched,
} from "./lifting";
import { type Side, sides, type Stance } from "./people";
import {
	footAt,
	type FootNow,
	planned,
	smoothed,
	printed,
	type Walk,
} from "./steps";
import { gesture, talking } from "./talking";
import { about, Bones, both, clamp, eased, mix, X, Y, Z } from "./turns";

export type Acted = {
	stance: Stance;
	/** Where their own frame is on the stage. */
	root: Matrix4;
	/** Where on the stage what they hold is, if they hold anything. */
	holds?: Matrix4;
	/** Which feet are on the ground. */
	down: Record<Side, boolean>;
};
type Footing = {
	yaw: number;
	/** The height of the ground that carries them. */
	ground: number;
	/** On the stage. */
	feet: Record<Side, FootNow>;
	walks?: ReturnType<Walk["at"]>;
	/** How far the hips come down for the feet to be reached. */
	sunk?: number;
};
/** Moments in one step at which it is seen how far the hips have to come down. */
const FINE = 10;
/** A foot of the stage in somebody's own frame, which is at `root`. */
function within({ ankle, turn, ...rest }: FootNow, root: Matrix4): FootNow {
	const back = root.clone().invert();
	return {
		...rest,
		ankle: ankle.clone().applyMatrix4(back),
		turn: new Quaternion().setFromRotationMatrix(back).multiply(turn),
	};
}

export function acting(built: Built) {
	const walks = new WeakMap<readonly Step[], Walk & { sunk: number[] }>();
	const lifts = new WeakMap<object, Map<string, Lifting>>();
	const carries = new WeakMap<object, Carrying>();
	const kept = <K extends object, T>(
		all: WeakMap<K, T>,
		key: K,
		make: () => T,
	) => {
		const old = all.get(key) ?? make();
		all.set(key, old);
		return old;
	};

	/** Where their feet are when they neither walk nor bend. */
	function standing({ at, yaw }: PersonNow, { groundAt }: Around): Footing {
		const prints = both((side) => {
			const foot = built.feet[side];
			return printed(foot, at, yaw, foot.stands, groundAt);
		});
		return {
			yaw,
			ground: (prints.left.ground + prints.right.ground) / 2,
			feet: both((side) => {
				const { ankle, turn } = prints[side];
				return { ankle, turn, toes: 0, down: true };
			}),
		};
	}
	function footing(now: PersonNow, second: number, around: Around): Footing {
		if (!now.walk) return standing(now, around);
		const { way } = now.walk;
		const walk = kept(walks, way, () => {
			const plan = planned(way, built, around.groundAt);
			return { ...plan, sunk: sunkIn(plan, way) };
		});
		const at = walk.at(second);
		const i = clamp(at.steps * FINE, 0, walk.sunk.length - 1.001);
		return {
			sunk:
				at.goes *
				mix(walk.sunk[Math.floor(i)]!, walk.sunk[Math.floor(i) + 1]!, i % 1),
			yaw: at.yaw,
			ground: at.ground,
			feet: both((side) =>
				footAt(walk.falls[side], built.feet[side], at.steps),
			),
			walks: at,
		};
	}

	/** How far the hips are to come down all along a way for the feet to be reached: seen ahead, so that it goes softly. */
	function sunkIn(walk: Walk, way: readonly Step[]) {
		const count = Math.round(walk.at(way.at(-1)!.when).steps) * FINE;
		const need = Array.from({ length: count + 1 }, (_, i) => {
			const second = walk.when(i / FINE);
			const { yaw, ground, steps, ...rest } = walk.at(second);
			const [x, z] = stepAt(way, second).at;
			const root = rootAt(new Vector3(x, ground + built.lift, z), yaw);
			const bones = posture(0, { ...rest, yaw, ground, steps }, 0);
			const feet = both((side) =>
				within(footAt(walk.falls[side], built.feet[side], steps), root),
			);
			return sinking(bones, built, feet);
		});
		const wide = Math.round(0.36 * FINE);
		const highest = need.map((_, i) =>
			Math.max(...need.slice(Math.max(0, i - wide), i + wide + 1)),
		);
		return smoothed(highest, wide);
	}

	/** How they hold themselves before anything else is asked of them: at rest, or somewhere on the way to a full walk. */
	function posture(second: number, walks: Footing["walks"], full: number) {
		const rest = built.idle.at(second + (built.seed % 23) * 1.7);
		if (!walks) return new Bones(built, rest);
		const { round, pace, goes, quick } = walks;
		const goer = built.walk.at((((round % 1) + 1) % 1) * built.walk.seconds);
		const bones = new Bones(built, rest);
		for (const [name, turn] of goer.turns) {
			// Whoever carries something keeps the breast still over it.
			const still = /spine|neck|head/.test(name) ? 0.65 * full : 0;
			// Arms swing less the shorter the steps are.
			const much = /arm|elbow|hand/.test(name) ? 1 / quick : 1 - still;
			bones.turns.set(name, bones.own(name).slerp(turn, pace * much));
		}
		bones.hips.lerp(goer.hips, pace);
		// At a slow step the weight has to go right over each foot.
		bones.hips.x += 0.03 * goes * (1 - pace) * Math.sin(2 * Math.PI * round);
		bones.hips.y -= 0.004 * goes * (1 - pace);
		return bones;
	}

	return (now: PersonNow, second: number, around: Around): Acted => {
		const on = footing(now, second, around);
		const [x, z] = now.at;
		const root = rootAt(new Vector3(x, on.ground + built.lift, z), on.yaw);
		const back = root.clone().invert();

		const what = now.lift?.what ?? now.holds;
		const grips = what === undefined ? undefined : around.prop(what).grips;
		const act = now.lift && doing(now.lift);
		/** How much of the way they carry it, as against reaching for it. */
		const full = act ? act.up : now.holds ? 1 : 0;
		const bones = posture(second, on.walks, full);
		const level = bones.turn("head");
		const says = talking(now.says, built.seed, act ? act.busy : full);
		if (says) {
			const [left, round, fore] = says.chest;
			bones.add(
				"spine_2",
				about(Y, round).multiply(about(Z, -left)).multiply(about(X, fore)),
			);
		}
		const arms = sides.map(
			({ side }) => [side, bones.turn(`${side}_arm`)] as const,
		);
		if (full) leaning(bones, full);

		const lies =
			now.lift && around.lying(now.lift.what, now.lift.lies).premultiply(back);
		let bent = { deep: 0, pitch: 0, open: 0 };
		let { feet } = on;
		if (act && lies && grips && now.lift) {
			const all = kept(lifts, now.lift.lies, () => new Map<string, Lifting>());
			const { at: spot, yaw } = now.lift.lies;
			const key = `${now.at.join()} ${now.yaw}`;
			const far = Math.hypot(spot[0] - x, spot[1] - z);
			const plan =
				all.get(key) ??
				lifting(
					built,
					far,
					new Quaternion().setFromAxisAngle(Y, yaw - now.yaw),
					grips,
					(a, b) => {
						const at = new Vector3(a, 0, b).applyMatrix4(root);
						return around.groundAt(at.x, at.z) - root.elements[13]!;
					},
				);
			all.set(key, plan);
			feet = plan.feet(act);
			bent = crouched(
				bones,
				built,
				act,
				plan.much(new Vector3().setFromMatrixPosition(lies).y),
				plan.ahead(act.when),
			);
			// Free arms hang down, however far the back is bent.
			for (const [side, turn] of arms) bones.face(`${side}_arm`, turn);
		} else feet = both((side) => within(on.feet[side], root));
		bones.hips.y -= on.sunk ?? 0;
		stood(bones, built, feet, bent);

		const gaze = gazeOf(now, act, lies, on, around, back);
		// (Only somebody with free hands may turn their breast to look: what they hold goes with it.)
		chestTurned(bones, gaze, act ? 1 - act.reach : 1 - full);

		let holds: Matrix4 | undefined;
		if (grips && what !== undefined) {
			const carry = kept(carries, grips, () => carrying(built, grips));
			const reach = act ? act.reach : 1;
			const place = placed(bones, carry, act, lies);
			for (const { side } of sides) {
				const to = touched(grips[side], place, act?.off);
				const { turns } = arm(bones, built, side, to, manner(carry, full));
				laid(bones, turns, reach);
			}
			if (now.holds || (act && act.up > 0)) gaze.held?.(place);
			holds = root.clone().multiply(place);
		}
		// (Whoever has let go of the thing, or not yet gone for it, may speak with their hands meanwhile.)
		if (says && says.much > 0)
			laid(
				bones,
				gesture(bones, built, says),
				says.much * mix(1, 0.6, on.walks?.goes ?? 0),
			);

		looked(bones, built, gaze, level, says?.nod ?? new Quaternion());
		return {
			stance: bones.stance(),
			root,
			...(holds && { holds }),
			down: { left: feet.left.down, right: feet.right.down },
		};

		/** Where the thing is, in their own frame. */
		function placed(
			bones: Bones,
			carry: Carrying,
			act: Doing | undefined,
			lies: Matrix4 | undefined,
		) {
			if (act && lies && !act.up) return lies;
			const { middle, turn } = carried(bones, built, carry, act ? act.up : 1);
			// Up a slope their knees come higher, and what they carry goes over them.
			if (on.walks) middle.y += 0.09 * (on.walks.quick - 1);
			const { up } = act ?? { up: 1 };
			const [from, was] = [middle.clone(), turn.clone()];
			lies?.decompose(from, was, new Vector3());
			// It hangs from their arms at first, and comes to the body as the back straightens.
			const at = new Vector3(
				mix(from.x, middle.x, up),
				mix(from.y, middle.y, up),
				mix(from.z, middle.z, up ** 1.25),
			);
			return held(
				bones,
				built,
				grips!,
				carry.thick,
				at,
				was.slerp(turn, up),
				manner(carry, up),
				eased(up, 0, 0.45),
			);
		}
	};

	/** From how arms go down to a thing to how they carry it. */
	function manner({ aside }: Carrying, up: number) {
		return {
			aside: mix(REACHING.aside, aside, up),
			curl: 1,
			along: REACHING.along.clone().lerp(HOLDING.along, up).normalize(),
		};
	}

	function gazeOf(
		{ looks, holds, lift }: PersonNow,
		act: Doing | undefined,
		lies: Matrix4 | undefined,
		{ walks, yaw }: Footing,
		around: Around,
		back: Matrix4,
	): Gaze & { held?: (place: Matrix4) => void } {
		const own = lift?.what ?? holds;
		const middle = new Vector3();
		if (lies) middle.setFromMatrixPosition(lies);
		// What is in their own hands is where their hands are, and that is known only when they are there.
		const seen = (name: string | undefined) =>
			name === undefined
				? undefined
				: name === own
					? middle
					: around.seen(name).clone().applyMatrix4(back);
		// Who walks looks where they go, a little before they turn there, and at the ground some way ahead.
		const soon = walks ? (walks.goes * (walks.soon - yaw) * 180) / Math.PI : 0;
		return {
			ahead: {
				left: clamp(soon * 1.1, -50, 50),
				down: walks ? 1 + 6 * walks.pace : 1,
				far: 3,
			},
			...(looks?.before !== undefined && { before: seen(looks.before)! }),
			...(looks && { at: seen(looks.at)! }),
			how: looks?.how ?? 0,
			...(act && { work: { at: middle, much: act.looks * 0.94 } }),
			held: (place) => middle.setFromMatrixPosition(place),
		};
	}
}
