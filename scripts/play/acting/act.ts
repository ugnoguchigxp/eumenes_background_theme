/**
 * How somebody stands at a time, in turns of their bones: all from what the scene says of that time alone. Nothing of
 * the picture before is remembered; what is kept is what follows from a way or a lift as a whole.
 */
import { Matrix4, Quaternion, Vector3 } from "three";
import type { PersonNow } from "../../../src/play";
import type { Around, PropDrawn } from "../../../src/player";
import { arm, laid } from "./arms";
import { type Built, rootAt } from "./built";
import { feeling } from "./feeling";
import { chestTurned, type Gaze, looked } from "./gaze";
import { type Footing, going, within } from "./going";
import {
	handed,
	type Handing,
	leant,
	meeting,
	mirrored,
	offering,
	ROUND,
	taking,
	KNEES,
} from "./handing";
import { kept } from "./kept";
import { stood } from "./legs";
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
import { fallen, slid, startled, thrown } from "./startling";
import { gesture, nodding, talking } from "./talking";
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
export function acting(built: Built) {
	const { footing, posture } = going(built);
	const lifts = new WeakMap<object, Map<string, Lifting>>();
	const carries = new WeakMap<object, Carrying>();
	const leans = new WeakMap<object, Map<string, number>>();

	return (now: PersonNow, second: number, around: Around): Acted => {
		const on = footing(now, second, around);
		const [x, z] = now.at;
		const root = rootAt(new Vector3(x, on.ground + built.lift, z), on.yaw);
		const back = root.clone().invert();

		const what = now.hands?.what ?? now.lift?.what ?? now.holds;
		// What is the wrong way round for them is held in numbers as if it were not, and turned at the end.
		const wrong = now.hands
			? now.hands.turned
			: now.turned || now.lift?.lies.turned;
		const grips = what === undefined ? undefined : gripsOf(what, now, around);
		const holdable = grips && (wrong ? mirrored(grips.at) : grips.at);
		const act = now.lift && doing(now.lift);
		const hand = now.hands && handed(now.hands);
		/** How much of the way they carry it, as against reaching for it. */
		const full = act ? act.up : hand ? hand.full : now.holds ? 1 : 0;
		const busy = act?.busy ?? hand?.busy ?? full;
		const bones = posture(second, on.walks, full);
		const level = bones.turn("head");
		const says = talking(now.says, built.seed, busy);
		if (says) {
			const [left, round, fore] = says.chest;
			bones.add(
				"spine_2",
				about(Y, round).multiply(about(Z, -left)).multiply(about(X, fore)),
			);
		}
		const felt = feeling(now.feels, second, busy);
		if (felt) {
			bones.add("spine_2", felt.chest);
			for (const { side, g } of sides)
				bones.add(`${side}_shoulder`, felt.shoulder(g));
		}
		const arms = sides.map(
			({ side }) => [side, bones.turn(`${side}_arm`)] as const,
		);
		// Free arms hang down, however far the back is bent.
		const hang = () => {
			for (const [side, turn] of arms) bones.face(`${side}_arm`, turn);
		};
		if (full) leaning(bones, full);

		const start = now.startle && startled(now.startle);
		const groundBy = (z: number) => {
			const at = new Vector3(0, 0, z).applyMatrix4(root);
			return around.groundAt(at.x, at.z) - root.elements[13]!;
		};
		const lies =
			now.lift && around.lying(now.lift.what, now.lift.lies).premultiply(back);
		if (lies && wrong) lies.multiply(ROUND);
		/** Where the two have it when it changes hands, as it is held, and as they would stand without reaching. */
		let meet: Matrix4 | undefined;
		let standing: Bones | undefined;
		let bent = { deep: 0, pitch: 0, open: 0 };
		let { feet } = on;
		if (act && lies && holdable && now.lift) {
			const plan = planOf(now, grips!.further, holdable, wrong, root, around);
			feet = plan.feet(act);
			bent = crouched(
				bones,
				built,
				act,
				plan.much(new Vector3().setFromMatrixPosition(lies).y),
				plan.ahead(act.when),
			);
			hang();
		} else {
			feet = both((side) => within(on.feet[side], root));
			if (start) {
				bent = fallen(bones, built, start, groundBy);
				feet = slid(feet, built, start);
				hang();
			}
			if (hand && holdable) {
				const middle = meeting(built, now, around).applyMatrix4(back);
				meet = new Matrix4().setPosition(middle);
				const taken =
					now.hands!.act === "take" ? taking(holdable, 0) : holdable;
				// (By its grips: a thing of the same name may be of another size by now.)
				const own = kept(leans, holdable, () => new Map<string, number>());
				const key = `${now.hands!.act} ${middle
					.toArray()
					.map((it) => it.toFixed(4))}`;
				const much = own.get(key) ?? leant(built, taken, middle, feet);
				if (own.size > 32) own.clear();
				own.set(key, much);
				standing = new Bones(built, bones.stance());
				standing.hips.y -= on.sunk ?? 0;
				stood(standing, built, feet, bent);
				const part = { knees: KNEES * hand.lean, back: hand.lean };
				bent = crouched(bones, built, part, much, 0);
				hang();
			}
		}
		bones.hips.y -= on.sunk ?? 0;
		stood(bones, built, feet, bent);

		const gaze = gazeOf(now, act, hand, lies ?? meet, on, around, back);
		// (Only somebody with free hands may turn their breast to look: what they hold goes with it.)
		chestTurned(
			bones,
			gaze,
			act ? 1 - act.reach : hand ? 1 - hand.busy : 1 - full,
		);

		let holds: Matrix4 | undefined;
		if (holdable && what !== undefined) {
			const carry = grips!.carried
				? kept(carries, holdable, () => carrying(built, holdable))
				: undefined;
			const reach = act ? act.reach : hand ? hand.reach : 1;
			const goes = { act, lies, hand, meet, standing, walks: on.walks };
			const place = placed(bones, holdable, carry, goes);
			const at =
				now.hands?.act === "take" ? taking(holdable, hand!.slid) : holdable;
			// (Whoever has given it lets go of it where the two had it, wherever the other takes it.)
			const touching = now.hands?.act === "give" && !now.holds ? meet! : place;
			const manner = hand
				? offering(carry!.aside, hand.lean)
				: mannerOf(carry?.aside, full);
			for (const { side } of sides) {
				const to = touched(at[side], touching, hand?.off ?? act?.off);
				const { turns } = arm(bones, built, side, to, manner);
				laid(bones, turns, reach);
			}
			if (now.holds || hand || (act && act.up > 0)) gaze.held?.(place);
			holds = root.clone().multiply(place);
			if (wrong) holds.multiply(ROUND);
		}
		// (Whoever has let go of the thing, or not yet gone for it, may speak with their hands meanwhile.)
		if (says && says.much > 0)
			laid(
				bones,
				gesture(bones, built, says),
				says.much * mix(1, 0.6, on.walks?.goes ?? 0),
			);

		// (What they hold they hold on to.)
		if (start && !full) thrown(bones, built, start, groundBy);

		const nod = says?.nod.clone() ?? new Quaternion();
		if (now.nods !== undefined) nod.multiply(nodding(now.nods));
		if (felt) nod.multiply(felt.nod);
		looked(bones, built, gaze, level, nod);
		return {
			stance: bones.stance(),
			root,
			...(holds && { holds }),
			down: { left: feet.left.down, right: feet.right.down },
		};
	};

	/**
	 * Where hands go on the thing that they are about. `carried`: it may be in their hands; what is opened stays where
	 * it is, and its grips go with it, to `further` when they let go of it.
	 */
	function gripsOf(what: string, { lift }: PersonNow, around: Around) {
		const { grips, opens } = around.prop(what);
		if (lift?.act !== "open" && lift?.act !== "reach")
			return { at: grips, carried: true };
		if (!opens) throw new RangeError(`${what} does not open`);
		// (Hands that are never on it do not go with it.)
		if (lift.act === "reach") return { at: opens.grips(0), carried: false };
		return {
			at: opens.grips(lift.open ?? 0),
			further: { from: opens.grips(0), to: opens.grips(MOSTLY) },
			carried: false,
		};
	}

	/** What one lift is planned as, once for all of it. */
	function planOf(
		now: PersonNow,
		further: ReturnType<typeof gripsOf>["further"],
		grips: PropDrawn["grips"],
		wrong: boolean | undefined,
		root: Matrix4,
		around: Around,
	) {
		const { lies } = now.lift!;
		const all = kept(lifts, lies, () => new Map<string, Lifting>());
		const key = `${now.at.join()} ${now.yaw}`;
		const made = all.get(key);
		if (made) return made;
		const [x, z] = now.at;
		const [from, to] = further
			? [further.from, further.to].map((it) => (wrong ? mirrored(it) : it))
			: [grips];
		const plan = lifting(
			built,
			Math.hypot(lies.at[0] - x, lies.at[1] - z),
			new Quaternion().setFromAxisAngle(
				Y,
				lies.yaw - now.yaw + (wrong ? Math.PI : 0),
			),
			from!,
			(a, b) => {
				const at = new Vector3(a, 0, b).applyMatrix4(root);
				return around.groundAt(at.x, at.z) - root.elements[13]!;
			},
			{
				further: to,
				raised:
					lies.high !== undefined ||
					!!around.prop(lies.in ?? now.lift!.what).raised,
			},
		);
		all.set(key, plan);
		return plan;
	}

	/** Where the thing is, in their own frame. */
	function placed(
		bones: Bones,
		grips: PropDrawn["grips"],
		carry: Carrying | undefined,
		goes: {
			act: Doing | undefined;
			lies: Matrix4 | undefined;
			hand: Handing | undefined;
			meet: Matrix4 | undefined;
			standing: Bones | undefined;
			walks: Footing["walks"];
		},
	): Matrix4 {
		const { act, lies, hand, meet, walks } = goes;
		if (act && lies && !act.up) return lies;
		if (hand && meet) {
			// It goes from the breast of whoever gives it, and comes to that of whoever takes it.
			// (As they would carry it upright: were it to sink with their breast, it would dip on the way.)
			const own = placed(goes.standing!, grips, carry, {
				...goes,
				act: undefined,
				lies: undefined,
				hand: undefined,
			});
			return hand.gives
				? between(own, meet, hand.way)
				: between(meet, own, hand.way);
		}
		const { middle, turn } = carried(bones, built, carry!, act ? act.up : 1);
		// Up a slope their knees come higher, and what they carry goes over them.
		if (walks) middle.y += 0.09 * (walks.quick - 1);
		return upright(bones, grips, carry!, middle, turn, act, lies);
	}

	/** Where the thing is that they carry, or are coming up or going down with. */
	function upright(
		bones: Bones,
		grips: PropDrawn["grips"],
		carry: Carrying,
		middle: Vector3,
		turn: Quaternion,
		act: Doing | undefined,
		lies: Matrix4 | undefined,
	) {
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
			grips,
			carry.thick,
			at,
			was.slerp(turn, up),
			mannerOf(carry.aside, up),
			eased(up, 0, 0.45),
		);
	}

	/** From how arms go down to a thing to how they carry it. */
	function mannerOf(aside: number | undefined, up: number) {
		return {
			aside: mix(REACHING.aside, aside ?? REACHING.aside, up),
			curl: 1,
			along: REACHING.along.clone().lerp(HOLDING.along, up).normalize(),
		};
	}

	function gazeOf(
		{ looks, holds, lift, hands }: PersonNow,
		act: Doing | undefined,
		hand: Handing | undefined,
		about_: Matrix4 | undefined,
		{ walks, yaw }: Footing,
		around: Around,
		back: Matrix4,
	): Gaze & { held?: (place: Matrix4) => void } {
		const own = hands?.what ?? lift?.what ?? holds;
		const middle = new Vector3();
		const there = (name: string) =>
			around.seen(name).clone().applyMatrix4(back);
		const at = (place: Matrix4) => {
			middle.setFromMatrixPosition(place);
			// (Before and after they have to do with it each sees it where the others do, and goes over softly.)
			if (hand) middle.lerp(there(own!), hand.away);
		};
		if (about_) at(about_);
		// What is in their own hands is where their hands are, and that is known only when they are there.
		const seen = (name: string | undefined) =>
			name === undefined ? undefined : name === own ? middle : there(name);
		// Who walks looks where they go, a little before they turn there, and at the ground some way ahead.
		const soon = walks ? (walks.goes * (walks.soon - yaw) * 180) / Math.PI : 0;
		const work = act
			? { at: middle, much: act.looks * 0.94 }
			: hand && { at: middle, much: hand.looks };
		return {
			ahead: {
				left: clamp(soon * 1.1, -50, 50),
				down: walks ? 1 + 6 * walks.pace : 1,
				far: 3,
			},
			...(looks?.before !== undefined && { before: seen(looks.before)! }),
			...(looks && { at: seen(looks.at)! }),
			how: looks?.how ?? 0,
			...(work && { work }),
			held: at,
		};
	}
}
/** How far open it is that the arms are to be able to follow: they let go a little before. */
const MOSTLY = 0.6;
/** So much of the way from where one thing is, and how it is turned, to where another is. */
function between(a: Matrix4, b: Matrix4, t: number) {
	const [from, to] = [new Vector3(), new Vector3()];
	const [was, will] = [new Quaternion(), new Quaternion()];
	const one = new Vector3();
	a.decompose(from, was, one);
	b.decompose(to, will, one);
	return new Matrix4().compose(
		from.lerp(to, t),
		was.slerp(will, t),
		new Vector3(1, 1, 1),
	);
}
