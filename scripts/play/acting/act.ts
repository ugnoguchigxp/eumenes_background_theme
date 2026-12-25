/**
 * How somebody stands at a time, in turns of their bones: all from what the scene says of that time alone. Nothing of
 * the picture before is remembered; what is kept is what follows from a way or a lift as a whole.
 */
import { Matrix4, Quaternion, Vector3 } from "three";
import type { PersonNow } from "../../../src/play";
import type { Around, Hold } from "../../../src/player";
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
	thereOf,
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
	gripped,
	held,
	HOLDING,
	leaning,
	type Lifting,
	lifting,
	wideOf,
	REACHING,
	touched,
} from "./lifting";
import { type Side, sides, type Stance } from "./people";
import { reaching } from "./reaching";
import { handOf, leftHand, rolled } from "./single";
import { fallen, slid, startled, thrown } from "./startling";
import { gesture, nodding, talking } from "./talking";
import { about, Bones, both, clamp, eased, mix, X, Y, Z } from "./turns";
import {
	shownBy,
	sipping,
	type Tool,
	topOf,
	usedAt,
	type Using,
	using,
	working,
} from "./using";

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
		const grips = what === undefined ? undefined : gripsOf(what, now, around);
		const turned = now.hands
			? now.hands.turned
			: now.turned || now.lift?.lies.turned;
		/** They have it in one hand: the left one, if it has been handed over. */
		const lone = !!grips && handOf(grips.at) !== undefined;
		// What is the wrong way round for them is held in numbers as if it were not, and turned at the end.
		const wrong = !lone && turned;
		const holdable =
			grips && (turned ? (lone ? leftHand : mirrored)(grips.at) : grips.at);
		const one = lone ? handOf(holdable!) : undefined;
		const act = now.lift && doing(now.lift);
		const hand = now.hands && handed(now.hands);
		/** With the hand that is free, if it is something that stands there that they do something with. */
		const work =
			now.use?.much === undefined ? undefined : workOf(now, one, root, around);
		const use = work ? undefined : now.use && using(now.use);
		/** How much of the way they carry it, as against reaching for it. */
		const full = act ? act.up : hand ? hand.full : now.holds ? 1 : 0;
		/** How much of it they feel: what one hand has is no weight. */
		const load = lone ? 0 : full;
		const busy =
			act?.busy ?? hand?.busy ?? work?.use.looks ?? (use && !one ? 1 : load);
		const bones = posture(second, on.walks, load);
		const level = bones.turn("head");
		const free = one && (one === "left" ? "right" : "left");
		const says = talking(
			now.says,
			built.seed,
			// (Bent to a thing, they do not speak with the hand that is free either.)
			use && now.use!.lies ? Math.max(busy, use.looks) : busy,
			free,
		);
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
		if (load) leaning(bones, load);

		const start = now.startle && startled(now.startle);
		const groundBy = (z: number) => {
			const at = new Vector3(0, 0, z).applyMatrix4(root);
			return around.groundAt(at.x, at.z) - root.elements[13]!;
		};
		const lies =
			now.lift && around.lying(now.lift.what, now.lift.lies).premultiply(back);
		if (lies && wrong) lies.multiply(ROUND);
		const hangs = !!holdable?.hangs;
		/** How far what has a handle is turned in their hand: all of the way where it lies for the other hand, or is given. */
		const rolls = !hangs
			? 0
			: act
				? turned
					? 1 - eased(act.up, 0.1, 0.8)
					: 0
				: hand?.gives
					? eased(hand.way, 0.1, 0.9)
					: 0;
		// (What they got from somebody face to face is the right way up for others as it is.)
		const rounds = use && !one && !wrong ? use.much : 0;
		if (lies && hangs && turned) lies.multiply(rolled(holdable!, 1).invert());
		/** Where the two have it when it changes hands, as it is held, and as they would stand without reaching. */
		let meet: Matrix4 | undefined;
		let standing: Bones | undefined;
		let bent = { deep: 0, pitch: 0, open: 0 };
		let { feet } = on;
		/** As they are before they lean or bend to anything. */
		const stands = () => {
			const own = new Bones(built, bones.stance());
			own.hips.y -= on.sunk ?? 0;
			stood(own, built, feet, bent);
			return own;
		};
		const tool =
			use && holdable ? toolOf(now, holdable, around, back) : undefined;
		if (act && lies && holdable && now.lift) {
			const plan = planOf(now, grips!.further, holdable, wrong, root, around);
			feet = plan.feet(act);
			const much = plan.much(new Vector3().setFromMatrixPosition(lies).y);
			bent = crouched(
				bones,
				built,
				{ back: act.back * plan.back, knees: act.knees * plan.knees },
				much,
				plan.ahead(act.when, much),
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
				meet = thereOf(holdable, middle);
				const taken =
					now.hands!.act === "take" ? taking(holdable, 0) : holdable;
				// (By its grips: a thing of the same name may be of another size by now.)
				const own = kept(leans, holdable, () => new Map<string, number>());
				const key = `${now.hands!.act} ${middle
					.toArray()
					.map((it) => it.toFixed(4))}`;
				const much = own.get(key) ?? leant(built, taken, meet, feet);
				if (own.size > 32) own.clear();
				own.set(key, much);
				standing = stands();
				const part = { knees: KNEES * hand.lean, back: hand.lean };
				bent = crouched(bones, built, part, much, 0);
				hang();
			}
			const near =
				work ?? (use && tool?.on && strokeOf(now, tool, root, around));
			if (near) {
				const { plan, high } = near;
				const { bends } = (work?.use ?? use)!;
				if (use) standing = stands();
				feet = plan.feet(bends);
				const much = plan.much(high);
				const part = { back: bends.back, knees: bends.knees * plan.knees };
				bent = crouched(bones, built, part, much, plan.ahead(bends.when, much));
				hang();
			}
		}
		bones.hips.y -= on.sunk ?? 0;
		stood(bones, built, feet, bent);

		const gaze = gazeOf(now, act, hand, lies ?? meet, on, around, back);
		if (holdable && !lone && !use && (act || now.holds))
			gaze.thing = { at: gaze.own, wide: wideOf(holdable) };
		// (Only somebody with free hands may turn their breast to look: what they hold goes with it.)
		chestTurned(
			bones,
			gaze,
			act
				? 1 - act.reach
				: hand
					? 1 - hand.busy
					: 1 - Math.max(load, (use ?? work?.use)?.much ?? 0),
		);
		const nod = says?.nod.clone() ?? new Quaternion();
		if (now.nods !== undefined) nod.multiply(nodding(now.nods));
		if (felt) nod.multiply(felt.nod);
		if (use) nod.multiply(sipping(now.use, use));

		let holds: Matrix4 | undefined;
		if (holdable && what !== undefined) {
			const carry = grips!.carried
				? kept(carries, holdable, () => carrying(built, holdable))
				: undefined;
			const reach = act ? act.reach : hand ? hand.reach : 1;
			const goes = { act, lies, hand, meet, standing, walks: on.walks };
			const manner = hand
				? offering(carry!.aside, hand.lean)
				: use
					? mannerIn(now.use!.how, carry!.aside, use.much)
					: mannerOf(carry?.aside, full);
			// (Bent to what is to be cut or struck, they have it at the end of the same arm as when they stand.)
			const from = (use && standing) || bones;
			let place = placed(from, holdable, carry, goes);
			if (use && tool) {
				if (standing && one) {
					const arm = `${one}_arm`;
					const down = bones.at(arm).sub(standing.at(arm));
					place.premultiply(new Matrix4().setPosition(down));
				}
				// (What comes to their head comes to where that is: so they turn it first.)
				gaze.held?.(place);
				looked(bones, built, gaze, level, nod);
				place = usedAt(bones, tool, now.use!.how, use, place, level, manner);
			}
			const at =
				now.hands?.act === "take"
					? taking(holdable, hand!.slid)
					: use && !one
						? shownBy(holdable, use.much, rounds)
						: holdable;
			// (Whoever has given it lets go of it where the two had it, wherever the other takes it.)
			const touching = now.hands?.act === "give" && !now.holds ? meet! : place;
			for (const { side, grip } of gripped(at)) {
				const to = touched(grip, touching, hand?.off ?? act?.off);
				const { turns } = arm(bones, built, side, to, manner);
				laid(bones, turns, reach);
			}
			if (now.use?.how === "cut" && free)
				steadied(bones, now, use!, free, around, back);
			if (now.holds || hand || (act && act.up > 0)) gaze.held?.(place);
			holds = root.clone().multiply(place);
			if (wrong) holds.multiply(ROUND);
			if (rolls) holds.multiply(rolled(holdable, rolls));
			if (rounds) holds.multiply(new Matrix4().makeRotationY(Math.PI * rounds));
		}
		work?.lay(bones);
		// (Whoever has let go of the thing, or not yet gone for it, may speak with their hands meanwhile.)
		if (says && says.much > 0)
			laid(
				bones,
				gesture(bones, built, says),
				says.much * mix(1, 0.6, on.walks?.goes ?? 0),
			);

		// (What they hold they hold on to.)
		if (start && !load)
			thrown(bones, built, start, groundBy, full && free ? [free] : undefined);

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
	function gripsOf(
		what: string,
		{ lift }: PersonNow,
		around: Around,
	): { at: Hold; carried: boolean; further?: { from: Hold; to: Hold } } {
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

	/** What they use as it is now, and the top of what lies there for it. */
	function toolOf(
		{ use }: PersonNow,
		grips: Hold,
		around: Around,
		back: Matrix4,
	): Tool | undefined {
		const { what, how, on, lies } = use!;
		const used = around.prop(what).uses?.[how];
		if (!used) throw new RangeError(`${what} is not there to ${how}`);
		const own = { built, grips, used };
		if (on === undefined || !lies) return own;
		const there = around.lying(on, lies).premultiply(back);
		const { fills } = around.prop(on);
		const top = how === "pour" ? fills!.brim : topOf(around.prop(on));
		return { ...own, on: new Vector3(0, top, 0).applyMatrix4(there) };
	}
	/** The hand that works something where it stands. */
	function workOf(
		{ use, at, yaw }: PersonNow,
		holding: Side | undefined,
		root: Matrix4,
		around: Around,
	) {
		const { what, lies } = use!;
		const there = around.lying(what, lies!).premultiply(root.clone().invert());
		const all = kept(lifts, lies!, () => new Map<string, Lifting>());
		return reaching(built, use!, there, around, {
			holding,
			groundAt: groundOn(root, around),
			planned(name, make) {
				const key = `${name} ${at.join()} ${yaw}`;
				const plan = all.get(key) ?? make();
				all.set(key, plan);
				return plan;
			},
		});
	}
	/** How they get down to what they cut or strike, once for all of it: as to something that they lift where the tool is. */
	function strokeOf(now: PersonNow, tool: Tool, root: Matrix4, around: Around) {
		const { lies, on, how } = now.use!;
		const all = kept(lifts, lies!, () => new Map<string, Lifting>());
		const at = new Vector3();
		const turn = new Quaternion();
		working(tool, how, tool.on!).decompose(at, turn, new Vector3());
		const key = `use ${now.at.join()} ${now.yaw} ${handOf(tool.grips)} ${at
			.toArray()
			.map((it) => it.toFixed(3))}`;
		const { thick = 0 } = around.prop(on!).grips;
		const plan =
			all.get(key) ??
			lifting(
				built,
				at.z,
				turn,
				// (Their feet stay before what lies there.)
				{ ...tool.grips, thick: Math.max(0.05, at.z - tool.on!.z + thick) },
				groundOn(root, around),
				{
					raised: lies!.high !== undefined,
					over: true,
					closed: !!lies!.closed,
					aside: at.x,
					...(how === "pour" && { leans: true }),
				},
			);
		all.set(key, plan);
		return { plan, high: at.y };
	}
	/** The hand that has no knife holds what is cut, if it gets there. */
	function steadied(
		bones: Bones,
		{ use: { on, lies } = {} as never }: PersonNow,
		{ much }: Using,
		side: Side,
		around: Around,
		back: Matrix4,
	) {
		const grips = around.prop(on!).grips;
		const grip = (lies!.turned ? mirrored(grips) : grips)[side];
		if (!grip || handOf(grips)) return;
		const there = around.lying(on!, lies!).premultiply(back);
		if (lies!.turned) there.multiply(ROUND);
		const to = touched(grip, there, 0.1 * (1 - eased(much, 0.6, 1)));
		const { turns, far } = arm(bones, built, side, to, REACHING);
		laid(bones, turns, eased(much, 0.4, 1) * (1 - eased(far, 0.94, 1.12)));
	}

	/** How high the ground is somewhere in their own frame. */
	function groundOn(root: Matrix4, around: Around) {
		return (a: number, b: number) => {
			const at = new Vector3(a, 0, b).applyMatrix4(root);
			return around.groundAt(at.x, at.z) - root.elements[13]!;
		};
	}

	/** What one lift is planned as, once for all of it. */
	function planOf(
		now: PersonNow,
		further: ReturnType<typeof gripsOf>["further"],
		grips: Hold,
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
		const raised =
			lies.high !== undefined ||
			!!around.prop(lies.in ?? now.lift!.what).raised;
		const there = around.lying(now.lift!.what, lies);
		const low = there.elements[13]! - root.elements[13]!;
		const plan = lifting(
			built,
			Math.hypot(lies.at[0] - x, lies.at[1] - z),
			new Quaternion().setFromAxisAngle(
				Y,
				lies.yaw - now.yaw + (wrong ? Math.PI : 0),
			),
			from!,
			groundOn(root, around),
			{
				further: to,
				closed: !!lies.closed,
				raised,
				...(!raised && !lies.closed && from!.left && from!.right && { low }),
			},
		);
		all.set(key, plan);
		return plan;
	}

	/** Where the thing is, in their own frame. */
	function placed(
		bones: Bones,
		grips: Hold,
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
		grips: Hold,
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
			firm: up,
		};
	}
	/** From how they carry a thing to how the arm is that uses it: a wrist gives, where the hand would have to go far round. */
	function mannerIn(
		how: NonNullable<PersonNow["use"]>["how"],
		aside: number,
		much: number,
	) {
		const [to, gives, low] = {
			drink: [40, 0.3, 1.3],
			call: [30, 0.4, 1.6],
			show: [34, 0, 0.25],
			cut: [34, 0.5, 0.25],
			swing: [44, 0.4, 0.25],
			pour: [58, 0.35, -0.2],
		}[how as "drink"] as [number, number, number];
		const shows = how === "show";
		return {
			...mannerOf(mix(aside, to, much), 1),
			// (Flat behind a sheet, or their tips would go through it.)
			curl: shows ? mix(1, 0.2, much) : 1,
			firm: shows ? eased(much, 0, 0.35) : 1 - gives * much,
			low: mix(0.25, low, much),
		};
	}

	function gazeOf(
		{ looks, holds, lift, hands, use }: PersonNow,
		act: Doing | undefined,
		hand: Handing | undefined,
		about_: Matrix4 | undefined,
		{ walks, yaw }: Footing,
		around: Around,
		back: Matrix4,
	): Gaze & { own: Vector3; held?: (place: Matrix4) => void } {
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
			: hand
				? { at: middle, much: hand.looks }
				: use && {
						// (Straight before them, if it is done to nothing that lies there.)
						at:
							use.lies && use.on !== undefined
								? there(use.on)
								: use.lies
									? there(use.what)
									: new Vector3(0, 0.9 * built.eyes, 3),
						much: using(use).looks * 0.94,
					};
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
			own: middle,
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
