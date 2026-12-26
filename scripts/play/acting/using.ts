/**
 * Doing with a thing what it is there for: drinking from it, holding it to an ear, up to somebody or over what is cut or
 * struck. How far they are with it, and where the thing is then, so that the one place of it that counts is where it has
 * to be: at their lips, at their ear, on the other thing. All places are in their own frame.
 */
import { Matrix4, type Object3D, Quaternion, Raycaster, Vector3 } from "three";
import {
	archery,
	bendsIn,
	chores,
	LOWERS,
	type PersonNow,
} from "../../../src/play";
import type { Grip, Hold, PropDrawn, Used } from "../../../src/player";
import { arm, type How } from "./arms";
import type { Built } from "./built";
import { armed } from "./arming";
import { archer, bowed } from "./archery";
import { bladed, crossed } from "./blades";
import { choreAt, choreFrom, choreNow } from "./chores";
import { digs } from "./digging";
import type { Opponent } from "./fighting";
import { type Doing, touched } from "./lifting";
import type { Side } from "./people";
import { handOf, middleBy, turnedBy } from "./single";
import {
	about,
	all,
	type Bones,
	clamp,
	eased,
	inverse,
	mix,
	span,
	X,
	Y,
	Z,
} from "./turns";

type Use = NonNullable<PersonNow["use"]>;
export type Using = {
	/** How far the thing has come from where they carry it to where it is used. */
	much: number;
	/** How far what is drunk from is tipped, how far a cut has gone, or how far a blow has come down. */
	goes: number;
	/** How far something is swung back before the blow. */
	back: number;
	/** How much they look at what they do. */
	looks: number;
	/** How far they are bent to what is cut or struck. */
	bends: Pick<Doing, "when" | "knees" | "back">;
};
/** Seconds in which a thing is raised that is then held there. */
const RAISES = 1.1;
/** How often a knife goes there and back. */
const STROKES = 3;

/** From 0 at `a` to 1 at `b`, ever faster: so a blow falls. */
const falling = (t: number, a: number, b: number) =>
	clamp((t - a) / (b - a)) ** 2;

export function using({ how, since, long, lies }: Use): Using {
	const t = clamp(since / long);
	const none = { goes: 0, back: 0, bends: { when: 0, knees: 0, back: 0 } };
	/** Down to it until `a`, and up again from `b` on. */
	const bent = (a: number, b: number) => {
		const [down, up] = [eased(t, 0, a), eased(t, b, 1)];
		return { when: down + up, knees: down * (1 - up), back: down * (1 - up) };
	};
	const down = lies && bendsIn(lies) / long;
	if (chores(how)) return { ...none, ...choreNow(how, t, bent, down) };
	if (archery(how)) return archer({ how, since });
	switch (how) {
		case "toast": {
			const much = span(since, 0, 1) * span(long - since, 0, LOWERS);
			// (Out to the other's once more, as if the two touched.)
			const goes = eased(since, 1.05, 1.4) * (1 - eased(since, 1.45, 2.1));
			return { ...none, much, goes, looks: 0.8 * much };
		}
		case "drink": {
			const much = span(t, 0.02, 0.36) * (1 - span(t, 0.7, 0.98));
			const goes = eased(t, 0.34, 0.5) * (1 - eased(t, 0.58, 0.74));
			return { ...none, much, goes, looks: much };
		}
		case "call":
		case "show": {
			const much = span(since, 0, RAISES) * span(long - since, 0, LOWERS);
			return { ...none, much, looks: how === "call" ? 0.8 * much : 0 };
		}
		case "aim":
		case "guard": {
			const much = span(since, 0, RAISES) * span(long - since, 0, LOWERS);
			// (Behind a shield knees give, and a back is round.)
			const deep = how === "guard" ? much : 0.3 * much;
			return {
				...none,
				much,
				looks: much,
				bends: { when: 0, knees: 0.42 * deep, back: 0.3 * deep },
			};
		}
		case "ready": {
			const much = span(since, 0, RAISES) * span(long - since, 0, LOWERS);
			const bends = { when: 0, knees: 0.3 * much, back: 0.12 * much };
			return { ...none, much, looks: much, bends };
		}
		case "slash":
		case "parry":
			return { ...none, ...crossed({ how, since, long }) };
		// (All else about it: ./digging.ts.)
		case "dig": {
			const much = digs(since, long);
			return { ...none, much, looks: much };
		}
		case "cut":
			return {
				...none,
				much: span(t, 0, 0.34) * (1 - span(t, 0.7, 1)),
				goes: clamp((t - 0.33) / 0.38),
				looks: eased(t, 0, 0.12) * (1 - eased(t, 0.8, 1)),
				bends: bent(0.3, 0.74),
			};
		case "swing":
			return {
				...none,
				much: eased(t, 0, 0.3) * (1 - eased(t, 0.74, 1)),
				back: eased(t, 0.04, 0.42) * (1 - falling(t, 0.44, 0.62)),
				goes: falling(t, 0.44, 0.62),
				looks: eased(t, 0, 0.12) * (1 - eased(t, 0.8, 1)),
				bends: bent(0.5, 0.7),
			};
		case "pour":
			return {
				...none,
				much: span(t, 0, 0.32) * (1 - span(t, 0.76, 1)),
				// (Over at first as far as it takes to run, and then on as there is less in it.)
				goes:
					(0.8 * eased(t, 0.24, 0.4) + 0.2 * clamp((t - 0.4) / 0.3)) *
					(1 - eased(t, 0.69, 0.82)),
				looks: eased(t, 0, 0.12) * (1 - eased(t, 0.84, 1)),
				bends: bent(0.32, 0.76),
			};
		case "turn-on":
		case "turn-off":
			return {
				...none,
				much: span(t, 0.02, 0.42) * (1 - span(t, 0.56, 0.98)),
				looks: eased(t, 0, 0.14) * (1 - eased(t, 0.7, 1)),
				bends: bent(0.4, 0.58),
			};
		case "open":
		case "close": {
			// (The hand leaves the door once it goes on by itself.)
			const [on, off] = how === "open" ? [0.34, 0.6] : [0.28, 0.54];
			return {
				...none,
				much: span(t, 0.02, on) * (1 - span(t, off, 0.98)),
				looks: eased(t, 0, 0.14) * (1 - eased(t, 0.8, 1)),
				bends: bent(on, off),
			};
		}
		// (These are other matters: ./dressing.ts, ./pocketing.ts; and whoever drives does so all the while: ./driving.ts.)
		case "put-on":
		case "take-off":
		case "lower":
		case "lift":
		case "drive":
		case "take-out":
		case "put-away":
			throw new RangeError(`nothing is used by ${how}`);
	}
}

const tops = new WeakMap<Object3D, number>();
/** Metres before and behind the middle of what is cut or struck where it is looked for how high it is. */
const ALONG = [-0.05, -0.025, 0, 0.025, 0.05];
/** How far a thing goes up from its middle, about there; a bow over it is not what is cut. */
export function topOf({ object, grips }: PropDrawn): number {
	const old = tops.get(object);
	if (old !== undefined) return old;
	object.updateMatrixWorld(true);
	const back = object.matrixWorld.clone().invert();
	const down = new Vector3(0, -1, 0).transformDirection(object.matrixWorld);
	const hits = ALONG.flatMap((z) => {
		const from = new Vector3(0, 5, z).applyMatrix4(object.matrixWorld);
		const [hit] = new Raycaster(from, down).intersectObject(object);
		return hit ? [hit.point.applyMatrix4(back).y] : [];
	});
	const middle = hits.sort((a, b) => a - b)[Math.floor(hits.length / 2)] ?? 0;
	// (What is hollow is cut and struck at its brim: there it is carried.)
	const top = middle < -0.01 ? (grips.left?.palm[1] ?? 0) : middle;
	tops.set(object, top);
	return top;
}

/** Degrees that the fingers go round behind a sheet that is raised: from away from them, by way of each other, to upward. */
const FINGERS = 150;
/**
 * The hands on a sheet that has come so far up to be shown. `rounds`: how far it has gone round between them, of half a
 * turn, for what they read is upside down for all others: they stay at its edges, whichever those are.
 */
export function shownBy(grips: Hold, much: number, rounds: number): Hold {
	const { left, right, thick = 0 } = grips;
	const aside = Math.sin(Math.PI * rounds) ** 2;
	const turn = (FINGERS * much * Math.PI) / 180;
	const at = (grip: Grip): Grip => {
		const [x, y, z] = grip.palm;
		return {
			...grip,
			palm: [mix(x, Math.sign(x) * thick, aside), y, z],
			along: [-Math.sign(x) * Math.sin(turn), 0, Math.cos(turn)],
		};
	};
	return { ...grips, left: at(left!), right: at(right!) };
}

/** Degrees that a cup is tipped as it comes to the lips, and when it is empty; the head goes back a little with it. */
const TIPPED = [12, 62] as const;
const NODS: Partial<Record<Use["how"], number>> = { drink: -13, eat: 5 };
export const sipping = (use: PersonNow["use"], { goes }: Using) =>
	about(X, ((use && NODS[use.how]) ?? 0) * goes);

/** A thing with the hand that has it, as it is turned and where the hand is. */
export type Placed = { turn: Quaternion; palm: Vector3 };
const ONE = new Vector3(1, 1, 1);

/** Degrees that a kettle is tipped at the most, and what has no spout; and how far its mouth is over a brim. */
const POURS = [46, 78] as const;
const OVER = 0.05;
/** How a kettle or a carton is turned that is tipped so far, to the side of the thumb. */
const poured = ({ grips }: Tool, goes: number) => {
	const side = handOf(grips)!;
	const g = side === "left" ? 1 : -1;
	const [ahead, looks] = grips.over
		? [new Vector3(-0.12 * g, 0, 1).normalize(), new Vector3(0, -1, 0)]
		: [new Vector3(0, 0, 1), new Vector3(-g, 0, 0)];
	return about(Z, g * POURS[grips.over ? 0 : 1] * goes).multiply(
		turnedBy(grips[side]!, looks, ahead),
	);
};
/** All that is the same for the whole of one use: what they have, in which hand, and with which place of it they use it. */
export type Tool = {
	built: Built;
	grips: Hold;
	used: Used;
	/** The top of what is cut or struck, or the place where something is wiped, stirred or washed. */
	on?: Vector3 | undefined;
	/** The eyes of whoever it is held out at. */
	to?: Vector3;
	/** Whom a blade is to strike, and how far before the middle of them it stops. */
	other?: Opponent | undefined;
	/** What moves on a bow. */
	draws?: PropDrawn["draws"];
	/** Metres to either side that a cloth goes there, if not as far as on a table. */
	wide?: number;
	/** How many times it had been bitten off before. */
	bite?: number;
};
/** Degrees that the far end of any tool is down as its edge or its face comes to what it is to cut or strike. */
const TIP = 6;
/** How a tool is turned then: that edge or face looks down. */
const struck = ({ grips, used }: Tool) => {
	const side = handOf(grips)!;
	const looks = new Vector3(side === "left" ? -1 : 1, 0, 0);
	return about(X, TIP + (used.leans ?? 0)).multiply(
		turnedBy(grips[side]!, looks, new Vector3(0, -1, 0)),
	);
};
/** Where a tool is that is on what lies there, or pours into it. */
export function working(tool: Tool, how: Use["how"], on: Vector3): Matrix4 {
	if (chores(how)) return choreFrom(tool, how);
	const pours = how === "pour";
	const turn = pours ? poured(tool, 1) : struck(tool);
	const at = new Vector3(...tool.used.at).applyQuaternion(turn);
	if (pours) at.y -= OVER;
	return new Matrix4().compose(on.clone().sub(at), turn, ONE);
}

/** Where a thing is while it is used, coming from where they `carry` it. `level`: how they hold their head looking ahead. */
export function usedAt(
	bones: Bones,
	tool: Tool,
	how: Use["how"],
	use: Using,
	carry: Matrix4,
	level: Quaternion,
	manner: How,
): Matrix4 {
	const { built, grips, used } = tool;
	const side = handOf(grips);
	const at = new Vector3(...used.at);
	const middle = new Vector3();
	const turn = new Quaternion();
	carry.decompose(middle, turn, new Vector3());
	if (!side && how === "wash") {
		const own = choreAt(tool, how, use);
		return new Matrix4().compose(
			middle.lerp(own.middle, use.much),
			turn.slerp(own.turn, use.much),
			ONE,
		);
	}
	if (!side) {
		// It goes over, its near edge up, and looks at whoever is before them.
		const shoulder = bones.at("left_arm").lerp(bones.at("right_arm"), 0.5);
		const there = shoulder.add(
			new Vector3(0, -0.14 * built.arm, 0.72 * built.arm),
		);
		const shown = about(X, 82);
		const own = there.sub(at.clone().applyQuaternion(shown));
		return new Matrix4().compose(
			middle.lerp(own, use.much),
			turn.slerp(shown, use.much),
			ONE,
		);
	}
	const g = side === "left" ? 1 : -1;
	const grip = grips[side]!;
	const looks = new Vector3(-g, 0, 0);
	/** The hand on it, for a place of the thing that has to be somewhere. */
	const by = (turn: Quaternion, at: Vector3, there: Vector3): Placed => ({
		turn,
		palm: there
			.clone()
			.sub(at.clone().applyQuaternion(turn))
			.add(new Vector3(...grip.palm).applyQuaternion(turn)),
	});
	const carried: Placed = {
		turn,
		palm: new Vector3(...grip.palm).applyMatrix4(carry),
	};
	const toward = (a: Placed, b: Placed, t: number): Placed => ({
		turn: a.turn.clone().slerp(b.turn, t),
		palm: a.palm.clone().lerp(b.palm, t),
	});
	const shoulder = bones.at(`${side}_arm`);
	/**
	 * The same, but round the shoulder: straight on, the hand would come too near to it. By way of what is before them, for
	 * bent far down they carry it on one side of the shoulder and use it on the other: from there no way round is the next.
	 */
	const round = (a: Placed, b: Placed, t: number): Placed => {
		const [from, to] = [a, b].map(({ palm }) => palm.clone().sub(shoulder)) as [
			Vector3,
			Vector3,
		];
		const long = mix(from.length(), to.length(), t);
		const before = new Vector3(g * 0.35, -0.35, 0.87).normalize();
		const [was, will] = [from.normalize(), to.normalize()];
		const way = new Quaternion()
			.setFromUnitVectors(before, will)
			.multiply(new Quaternion().setFromUnitVectors(was, before));
		// (It may be more than half a turn, so the shorter way is not the one meant.)
		const far = 2 * Math.acos(clamp(way.w, -1, 1));
		const axis = new Vector3(way.x, way.y, way.z).normalize();
		const palm = was
			.applyAxisAngle(axis, far * t)
			.multiplyScalar(long)
			.add(shoulder);
		return { ...toward(a, b, t), palm };
	};
	const goes = (): Placed => {
		const head = bones.turn("head");
		const face = head.clone().multiply(inverse(level));
		switch (how) {
			case "drink": {
				// (The hand comes from the side, and what it has turns with it.)
				const upright = about(Y, -g * 44).multiply(
					turnedBy(grip, looks, new Vector3(0, 0, 1)),
				);
				const brim = at
					.clone()
					.applyQuaternion(upright)
					.add(new Vector3(0, 0, -(used.round ?? 0)));
				const tip = about(X, -mix(...TIPPED, use.goes));
				const lips = bones.carried("head", built.lips);
				return toward(
					carried,
					by(
						tip.clone().multiply(upright),
						brim.applyQuaternion(inverse(upright)),
						lips.add(new Vector3(0, 0, 0.004)),
					),
					use.much,
				);
			}
			case "call": {
				// Its other end comes round to the mouth.
				const lean = all(face, about(Y, g * -14), about(X, -48));
				const held = turnedBy(
					grip,
					looks.clone().applyQuaternion(lean),
					new Vector3(0, 0, 1).applyQuaternion(lean),
				);
				const ear = bones.carried("head", built.ears[side]);
				return toward(carried, by(held, at, ear), use.much);
			}
			case "bend":
			case "string":
			case "shoot": {
				const at = { built, grip, side, use, draws: tool.draws! };
				return bowed(bones, how, carried, at, { round, toward });
			}
			case "toast": {
				// (Upright, as high as their mouth, and the hand under its rim.)
				const upright = turnedBy(grip, looks, new Vector3(0, 0, 1));
				const palm = shoulder.clone();
				palm.x -= g * 0.24 * built.arm;
				palm.y += 0.2 * built.arm;
				palm.z += (0.72 + 0.12 * use.goes) * built.arm;
				return round(carried, { turn: upright, palm }, use.much);
			}
			case "aim":
				return round(
					carried,
					armed(bones, built, side, grip, how, tool.to),
					use.much,
				);
			case "guard":
				return toward(
					carried,
					armed(bones, built, side, grip, how, tool.to),
					use.much,
				);
			case "ready":
			case "slash":
			case "parry": {
				const at = { built, grip, side, used, use, other: tool.other };
				return bladed(bones, how, carried, at, { round, toward });
			}
			case "eat":
			case "wipe":
			case "stir":
			case "write":
			case "mend":
			case "wash": {
				const lips = bones.carried("head", built.lips);
				const own = choreAt(tool, how, use, how === "eat" ? lips : undefined);
				return toward(
					carried,
					by(own.turn, new Vector3(), own.middle),
					use.much,
				);
			}
			case "cut": {
				const { on } = tool;
				if (!on) return carried;
				// There and back, and a little off it on the way back.
				const goes = 2 * Math.PI * STROKES * use.goes;
				const there = on
					.clone()
					.add(
						new Vector3(
							0,
							0.1 * (1 - eased(use.much, 0.7, 1)) +
								0.018 * Math.max(0, -Math.sin(goes)),
							-0.035 * Math.cos(goes),
						),
					);
				const turn = struck(tool);
				return round(carried, by(turn, at, there), use.much);
			}
			case "pour": {
				const { on } = tool;
				if (!on) return carried;
				// (Over it from above, or it would knock against it.)
				const there = on.clone();
				there.y += OVER + 0.1 * (1 - eased(use.much, 0.55, 1));
				return toward(carried, by(poured(tool, use.goes), at, there), use.much);
			}
			default: {
				const long = built.arm;
				const lifted: Placed = {
					turn: turnedBy(grip, looks, new Vector3(0, 0.62, 0.78)),
					palm: shoulder
						.clone()
						.add(new Vector3(g * 0.14 * long, 0.3 * long, 0.2 * long)),
				};
				const blow = struck(tool);
				const down: Placed = tool.on
					? by(blow, at, tool.on)
					: {
							turn: blow,
							palm: shoulder.add(
								new Vector3(-g * 0.12 * long, -0.62 * long, 0.74 * long),
							),
						};
				// (Before the blow it is on its way up; after it, on its way back to where it is carried.)
				const from = round(carried, lifted, use.back);
				return use.goes > 0
					? round(carried, round(lifted, down, use.goes), use.much)
					: from;
			}
		}
	};
	const { turn: held, palm } = goes();
	return within(bones, built, side, grip, manner, palm, held);
}

/** How straight an arm is at the most that does something. */
const STRAIGHT = 0.95;
/** A thing in a hand that is no further from the shoulder than the arm is long: on its way down a back is not bent yet. */
function within(
	bones: Bones,
	built: Built,
	side: Side,
	grip: Grip,
	manner: How,
	palm: Vector3,
	turn: Quaternion,
) {
	const place = () =>
		new Matrix4().compose(middleBy(grip, turn, palm), turn, ONE);
	const shoulder = bones.at(`${side}_arm`);
	for (let round = 0; round < 4; round++) {
		const { far } = arm(bones, built, side, touched(grip, place()), manner);
		if (far <= STRAIGHT) break;
		const back = shoulder.clone().sub(palm);
		palm.addScaledVector(back, 1 - STRAIGHT / far);
	}
	return place();
}
