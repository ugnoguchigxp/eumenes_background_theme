/**
 * Sitting down, sitting there, and getting up again: on what is behind them, on their own heels, or on an edge with
 * their legs over it. What they do there with their hands they bend and turn to from the hips up.
 */
import { Matrix4, Vector3 } from "three";
import type { PersonNow } from "../../../src/play";
import type { Hold } from "../../../src/player";
import { arm, laid } from "./arms";
import type { Built } from "./built";
import { backOf } from "./flat";
import { stood } from "./legs";
import { type Bent, gripped, leastBent, REACHING, touched } from "./lifting";
import { bent, moved, type Side, sides } from "./people";
import { palmAt, sideOf, ways } from "./poses";
import { type FootNow, printed, raisedHeel } from "./steps";
import {
	about,
	Bones,
	both,
	clamp,
	eased,
	inverse,
	mix,
	within,
	X,
	Y,
	Z,
} from "./turns";

type Sits = NonNullable<PersonNow["sits"]>;
type Ground = (x: number, z: number) => number;
export type Seated = {
	/** From 0, as they stand, to 1, as they sit. */
	much: number;
	/** How far their hands are on their thighs, and on the floor beside them. */
	lap: number;
	props: number;
	feet: Record<Side, FootNow>;
	/** Degrees that each foot is tipped over its toes: more than a leg can be turned by. */
	tips: Record<Side, number>;
	bent: Bent;
	over: Over;
	/** How far their hands are out towards their knees; and the leg that is over the other, and how far it is. */
	out?: number;
	/** No foot of theirs is on the ground. */
	hangs?: boolean;
	crossed?: { side: Side; much: number };
};
/** Where the joints of the hips and the ankles end up. */
type Goal = {
	hips: { y: number; z: number };
	feet: Record<Side, { from: FootNow; to: Vector3; tip: number }>;
};
/** Metres that a palm lies over each thigh, straight up from the line from the hip to the knee. */
type Over = Record<Side, number>;

/** Degrees that they bend forward on their way, most when they are about half way down. */
const FORE = { chair: 40, edge: 34, floor: 16 };
/** Metres from the skin of a knee to its joint, and from the ground to an ankle whose foot lies on its instep; of whoever has legs as long as `LEG`. */
const KNEE = 0.055;
const INSTEP = 0.075;
const LEG = 0.8;
/** How high, for each metre of leg, their hips are as they kneel upright on their toes, and as they sit on their heels. */
const KNEELS = 0.56;
const HEELS = 0.36;
/** Degrees that a heel is off the ground then, and that a foot lies over. */
const TOES = 68;
const OVER = 158;
/** No leg is turned by a foot that is tipped further than this. */
const MOST = 60;

const joint = (bones: Bones) =>
	bones.at("left_leg").add(bones.at("right_leg")).multiplyScalar(0.5);
/** Sets the joints of their hips somewhere, however their hips are turned. */
function sat(bones: Bones, y: number, z: number) {
	const now = joint(bones);
	bones.hips.y += y - now.y;
	bones.hips.z += z - now.z;
}

export function sitting(built: Built) {
	const goals = new Map<string, { goal: Goal; over: Over }>();
	const plans = new Map<string, number>();
	const stands = new Bones(built, built.idle.at(0));
	const [thigh, shin] = [
		stands.rest("left_leg").distanceTo(stands.rest("left_knee")),
		stands.rest("left_knee").distanceTo(stands.rest("left_foot")),
	];
	const size = built.leg / LEG;

	const print = (side: Side, z: number, groundAt: Ground) => {
		const { stands } = built.feet[side];
		const own = { ...stands, z: stands.z + z };
		return printed(built.feet[side], [0, 0], 0, own, groundAt);
	};
	const standing = (side: Side, groundAt: Ground): FootNow => {
		const { ankle, turn } = print(side, 0, groundAt);
		return { ankle, turn, toes: 0, down: true };
	};

	/** Has them sit so that what of them is lowest over it lies on what they sit on. */
	function onto(
		sits: Pick<Sits, "kind" | "high" | "back">,
		seat: number,
		as: (y: number) => Goal,
	): Goal {
		let y = seat + 0.1 * size;
		for (let i = 0; i < 6; i++) {
			const goal = as(y);
			const now = { ...sits, how: 1, draws: 0, drawn: 0, on: "" };
			const { bones, seated } = posed(now, goal);
			stood(bones, built, seated.feet, seated.bent);
			const at = backOf(bones, built);
			let low = Infinity;
			for (let k = 0; k < at.length; k += 3)
				if (Math.abs(at[k + 2]! - goal.hips.z) < 0.16)
					low = Math.min(low, at[k + 1]!);
			y += seat - low;
			if (Math.abs(seat - low) < 0.001) break;
		}
		return as(y);
	}
	/** On something behind them: their feet stay where they are, if they are about under their knees; if these are too high up for that, they hang. */
	function onChair(sits: Sits, groundAt: Ground): Goal {
		const { high, back } = sits;
		const seat = groundAt(0, -back) + high;
		const z = -back - 0.01;
		return onto(sits, seat, (y) => ({
			hips: { y, z },
			feet: both((side) => {
				const from = standing(side, groundAt);
				const to = from.ankle.clone();
				const off = z + 0.95 * thigh - to.z;
				to.z += Math.sign(off) * Math.max(0, Math.abs(off) - 0.06);
				const hangs = y - 0.18 * thigh - 0.97 * shin;
				const free = eased(hangs - to.y, -0.03, 0.05);
				/** Degrees by which their toes may go down without going into the ground. */
				const over = Math.max(0, hangs - to.y) / (0.17 * size);
				to.z = mix(to.z, z + 0.97 * thigh - 0.02, free);
				to.y = Math.max(to.y, hangs);
				return {
					from,
					to,
					tip: Math.min(20, (Math.asin(clamp(over)) * 180) / Math.PI),
				};
			}),
		}));
	}
	/** On the floor that they stand on, their legs over its edge. */
	function onEdge(sits: Sits, groundAt: Ground): Goal {
		const knee = -sits.back + 0.075 * size;
		return onto(sits, groundAt(0, 0), (y) => ({
			hips: { y, z: knee - 0.985 * thigh },
			feet: both((side) => {
				const from = standing(side, groundAt);
				const { x } = from.ankle;
				const to = new Vector3(x, y - 0.03 - 0.97 * shin, knee + 0.045);
				return { from, to, tip: 24 };
			}),
		}));
	}
	/** On their heels, their knees before them. */
	function onHeels({ back }: Sits, groundAt: Ground): Goal {
		const floor = groundAt(0, 0);
		const y = floor + HEELS * built.leg;
		const knees = floor + KNEE * size;
		const z = -back;
		const ahead = z + Math.sqrt(thigh ** 2 - (y - knees) ** 2);
		const ankle = floor + INSTEP * size;
		return {
			hips: { y, z },
			feet: both((side, g) => ({
				from: standing(side, groundAt),
				to: new Vector3(
					g * 0.07 * size,
					ankle,
					ahead - Math.sqrt(shin ** 2 - (ankle - knees) ** 2),
				),
				tip: OVER,
			})),
		};
	}
	function goalOf(sits: Sits, groundAt: Ground, where: string) {
		const key = `${sits.kind} ${sits.high} ${sits.back} ${where}`;
		const known = goals.get(key);
		if (known) return known;
		const goal = { chair: onChair, edge: onEdge, floor: onHeels }[sits.kind](
			sits,
			groundAt,
		);
		const own = { goal, over: overThighs(sits, goal) };
		if (goals.size > 32) goals.clear();
		goals.set(key, own);
		return own;
	}
	/** So far up as the clothes on them go. */
	function overThighs(sits: Sits, goal: Goal): Over {
		const { bones, seated } = posed({ ...sits, how: 1, drawn: 0 }, goal);
		stood(bones, built, seated.feet, seated.bent);
		const { rig, joints, front } = built;
		const at = bent(front.at, front, moved(rig, joints, bones.stance()));
		return both((side) => {
			const palm = onThigh(bones, side);
			let most = palm.y + 0.075 * size;
			const leg = rig.names.indexOf(`${side}_leg`);
			for (let v = 0; v < at.length / 3; v++) {
				const [x, y, z] = at.subarray(v * 3, v * 3 + 3) as never as number[];
				if (Math.hypot(x! - palm.x, z! - palm.z) > 0.045) continue;
				// (Of the leg alone: a belly may be over it.)
				if (weightOf(front, v, leg) > 0.6) most = Math.max(most, y!);
			}
			return most - palm.y + 0.008;
		});
	}

	/** Bends them as they are at that part of it, before their legs are turned to where their feet are. */
	function seat(
		bones: Bones,
		sits: Sits,
		{ goal, over }: { goal: Goal; over: Over },
		groundAt?: Ground,
	): Seated {
		const { kind, how, draws, drawn, back } = sits;
		const rest = joint(bones);
		const fore = FORE[kind] * eased(how, 0, 0.48) * (1 - eased(how, 0.5, 1));
		const { y, z } = goal.hips;
		const sat_ = eased(how, 0.55, 1);
		const pitch = 0.6 * fore - (kind === "floor" ? 4 : 6) * sat_;
		const bend = 0.4 * fore + (kind === "edge" ? 10 : 8) * sat_;
		bones.add("hips", about(X, pitch));
		for (const name of ["spine_1", "spine_2", "spine_3"])
			bones.add(name, about(X, bend / 3));
		const done = {
			much: eased(how, 0.1, 0.9),
			lap: eased(how, 0.45, 0.95),
			props: 0,
			over,
			bent: {
				deep: eased(how, 0.1, 0.8),
				// (Side by side, if they kneel or have cloth wound round them.)
				open: (kind === "floor" || built.wound ? -8 : 4) * sat_,
				pitch,
			},
		};
		/** From where a foot stands to somewhere else, a little over the ground. */
		const goes = (from: Vector3, to: Vector3, part: number, over: number) => {
			const at = from.clone().lerp(to, part);
			at.y +=
				over * Math.sin(Math.PI * part) * clamp(from.distanceTo(to) / 0.1);
			return at;
		};
		if (kind === "chair") {
			const down = eased(how, 0.12, 0.95);
			sat(bones, mix(rest.y, y, down), mix(rest.z, z, eased(how, 0.04, 0.85)));
			/** Drawing it up they go along with it on one foot after the other. */
			const drawnBy = (side: Side) =>
				draws *
				(eased(drawn, side === "left" ? 0 : 0.45, side === "left" ? 0.55 : 1) -
					eased(drawn));
			return {
				...done,
				hangs: goal.feet.left.tip > 16,
				feet: both((side) => {
					const { from, to, tip } = goal.feet[side];
					const hangs = tip > 0;
					const [a, b] = hangs
						? [0.55, 1]
						: side === "left"
							? [0, 0.4]
							: [0.2, 0.6];
					const part = eased(how, a, b);
					const ankle = goes(from.ankle, to, part, hangs ? 0 : 0.05);
					const off = drawnBy(side);
					ankle.z += off;
					ankle.y += Math.abs(off) * 0.25;
					return {
						...from,
						ankle,
						turn: about(X, tip * part).multiply(from.turn),
						down: !hangs && !off,
					};
				}),
				tips: { left: 0, right: 0 },
			};
		}
		if (kind === "edge") {
			const floor = groundAt?.(0, 0) ?? y - 0.105 * size;
			const down = eased(how, 0.05, 0.6);
			sat(bones, mix(rest.y, y, down), mix(rest.z, z, eased(how, 0.1, 0.6)));
			return {
				...done,
				lap: eased(how, 0.8, 1),
				props: eased(how, 0.22, 0.5) * (1 - eased(how, 0.76, 0.98)),
				feet: both((side, g) => {
					const { from, to, tip } = goal.feet[side];
					const [first, over] = g < 0 ? [0.12, 0.56] : [0.26, 0.68];
					// (Their toes over the edge.)
					const near = from.ankle.clone().setZ(-back - 0.05 * size);
					const step = eased(how, first, first + 0.24);
					const swing = eased(how, over, over + 0.3);
					const ankle = goes(from.ankle, near, step, 0.05);
					// Up over the edge, and down before it.
					const top = new Vector3(to.x, floor + 0.19 * size, to.z + 0.1);
					const [a, b] = [
						ankle.clone().lerp(top, swing),
						top.clone().lerp(to, swing),
					];
					return {
						...from,
						ankle: a.lerp(b, swing),
						turn: about(X, tip * swing).multiply(from.turn),
						down: step * (1 - step) === 0 && !swing,
					};
				}),
				tips: { left: 0, right: 0 },
			};
		}
		// First down onto the knees, the toes on the ground; then back onto the heels.
		const floor = groundAt?.(0, 0) ?? y - HEELS * built.leg;
		const knees = floor + KNEE * size;
		const ahead = z + Math.sqrt(thigh ** 2 - (y - knees) ** 2);
		const high = floor + KNEELS * built.leg;
		const upright = ahead - Math.sqrt(thigh ** 2 - (high - knees) ** 2);
		const [first, then] = [eased(how, 0.1, 0.62), eased(how, 0.6, 1)];
		const now = mix(high, y, then);
		sat(
			bones,
			mix(rest.y, now, first),
			mix(
				rest.z,
				then ? ahead - Math.sqrt(thigh ** 2 - (now - knees) ** 2) : upright,
				first,
			),
		);
		const tips = both((side) => {
			const lies = eased(
				how,
				side === "left" ? 0.62 : 0.72,
				side === "left" ? 0.84 : 0.94,
			);
			return mix(TOES * eased(how, 0.2, 0.56), OVER, lies);
		});
		return {
			...done,
			lap: eased(how, 0.5, 0.95),
			tips,
			feet: both((side) => {
				const { from, to } = goal.feet[side];
				const foot = built.feet[side];
				const g = sideOf(side);
				const lies = eased(how, g > 0 ? 0.62 : 0.72, g > 0 ? 0.84 : 0.94);
				const step = eased(how, g > 0 ? 0 : 0.12, g > 0 ? 0.26 : 0.38);
				const flat = { ...print(side, 0, () => floor) };
				const raised = raisedHeel(flat, foot, TOES).ankle.sub(flat.ankle);
				// (Where the heel comes up from so that the shin then lies down to the knee.)
				const lift = Math.min(shin, from.ankle.y + raised.y - knees);
				const back = ahead - Math.sqrt(shin ** 2 - lift ** 2) - raised.z;
				const stands = new Vector3(
					mix(from.ankle.x, to.x, 0.5),
					from.ankle.y,
					back,
				);
				const at = goes(from.ankle, stands, step, 0.05);
				const heel = raisedHeel(
					{ ...flat, ankle: at },
					foot,
					TOES * eased(how, 0.2, 0.56),
				);
				return {
					ankle: goes(heel.ankle, to, lies, 0.05),
					turn: about(X, Math.min(MOST, tips[side])).multiply(from.turn),
					toes: heel.toes * (1 - eased(lies, 0, 0.6)),
					down: false,
				};
			}),
		};
	}
	function posed(sits: Sits, goal: Goal) {
		const bones = new Bones(built, stands.stance());
		const over = { left: 0, right: 0 };
		return { bones, seated: seat(bones, sits, { goal, over }) };
	}

	return {
		/** `where`: what the ground there goes by. */
		seated: (bones: Bones, sits: Sits, groundAt: Ground, where: string) =>
			seat(bones, sits, goalOf(sits, groundAt, where), groundAt),
		/** The least that whoever sits has to bend for their hands to get to a thing. */
		much(
			sits: Sits,
			grips: Hold,
			place: Matrix4,
			groundAt: Ground,
			where: string,
		): number {
			const [x, , z] = place.elements.slice(12);
			const key = `${where} ${sits.on} ${sits.kind} ${place.elements.map((it) => it.toFixed(3))} ${JSON.stringify([grips.left?.palm, grips.right?.palm])}`;
			const known = plans.get(key);
			if (known !== undefined) return known;
			const { goal } = goalOf(sits, groundAt, where);
			const round = roundTo(goal.hips.z, new Vector3(x, 0, z));
			const stretched = (much: number) => {
				const { bones, seated } = posed({ ...sits, how: 1, drawn: 0 }, goal);
				bentTo(bones, 1, much, round, comesOn(sits));
				stood(bones, built, seated.feet, seated.bent);
				return Math.max(
					...gripped(grips).map(
						({ side, grip }) =>
							arm(bones, built, side, touched(grip, place), REACHING).far,
					),
				);
			};
			const much = leastBent(stretched, 0.93, 1.8);
			if (plans.size > 64) plans.clear();
			plans.set(key, much);
			return much;
		},
		round: (bones: Bones, at: Vector3) => roundTo(joint(bones).z, at),
	};
}

/** Degrees that a place is to their left, seen from where they sit. */
const roundTo = (z: number, at: Vector3) =>
	(Math.atan2(at.x, Math.max(0.05, at.z - z)) * 180) / Math.PI;
/** Metres that somebody comes forward on a seat for what is far off: nobody does who sits on their heels. */
const SLIDES = 0.15;
export const comesOn = ({ kind }: Pick<Sits, "kind">) =>
	kind === "floor" ? 0 : SLIDES;
/** How far they lean over to one side for each degree that they would bend forward. */
const SIDE = 0.42;
/** Bends them from the hips to what is `round` to their left, so far; says how many degrees of it are in their hips. */
export function bentTo(
	bones: Bones,
	part: number,
	much: number,
	round: number,
	slides = 0,
) {
	const angle = (clamp(round, -90, 90) * Math.PI) / 180;
	const slide = part * slides * eased(much, 1, 1.7);
	bones.hips.x += slide * Math.sin(angle);
	bones.hips.z += slide * Math.cos(angle);
	const all = part * within(62 * much, 108, 0.8);
	// (They turn to it, and put out their shoulders, before they bend far.)
	const turn = part * clamp(round, -70, 70) * mix(0.6, 1, clamp(much / 0.35));
	// (To what is beside them they lean over to that side as well.)
	const beside = Math.sin(angle);
	const far = all * (1 - 0.2 * beside ** 2);
	const aside = -SIDE * beside * all;
	bones.add("hips", about(Y, 0.2 * turn).multiply(about(X, 0.45 * far)));
	for (const [name, share] of [
		["spine_1", 0.3],
		["spine_2", 0.35],
		["spine_3", 0.35],
	] as const)
		bones.add(
			name,
			about(Z, aside * share)
				.multiply(about(Y, 0.8 * turn * share))
				.multiply(about(X, 0.55 * far * share)),
		);
	const reach = 22 * part * eased(much, 0, 0.6);
	for (const { side, g } of sides) {
		const name = `${side}_shoulder`;
		bones.turns.set(name, about(Y, -g * reach).multiply(bones.own(name)));
	}
	return 0.45 * far;
}

/** Starts them back where they sit. */
export function shrunk(bones: Bones, much: number) {
	bones.add("hips", about(X, -5 * much));
	for (const name of ["spine_1", "spine_2", "spine_3"])
		bones.add(name, about(X, -4 * much));
}

/** Feet that lie on their insteps, once their legs are turned. */
export function tipped(bones: Bones, { tips, feet }: Seated) {
	for (const { side } of sides) {
		if (tips[side] <= MOST) continue;
		const knee = bones.turn(`${side}_knee`);
		const over = about(X, tips[side] - MOST).multiply(feet[side].turn);
		bones.turns.set(`${side}_foot`, inverse(knee).multiply(over));
	}
}

/** How much one bone holds of a corner. */
function weightOf({ of, hold }: Built["front"], v: number, bone: number) {
	let sum = 0;
	for (let k = v * 4; k < v * 4 + 4; k++) if (of[k] === bone) sum += hold[k]!;
	return sum / 255;
}
/** Where a hand lies on a thigh: on the line from the hip to the knee, a little to the middle. */
function onThigh(bones: Bones, side: Side, far = 0.68) {
	const at = bones.at(`${side}_leg`).lerp(bones.at(`${side}_knee`), far);
	at.x -= sideOf(side) * 0.01;
	return at;
}
/** How a hand lies on a thigh. */
const LAP = {
	into: [0, -1, 0.1],
	along: [-0.25, -0.05, 1],
	aside: 38,
	curl: 0.35,
	low: 0.25,
} as const;
/** One hand on the knee before them, as the other gets something from the ground: so far as their back is bent. */
export function kneed(
	bones: Bones,
	built: Built,
	side: Side,
	{ back }: { back: number },
) {
	const palm = onThigh(bones, side, 0.86);
	palm.y += 0.1 * (built.leg / LEG);
	const { turns } = palmAt(bones, built, side, palm, { ...LAP, aside: 60 });
	laid(bones, turns, eased(back, 0.3, 0.95));
}
/** Which way their fingers point on a leg that is over the other, and how much nearer to it they are: cloth lies tight there. */
const ACROSS = [-0.95, -0.25, 0.3] as const;
const NEARER = 0.86;
/** Hands that have nothing to do lie on their thighs; as they get down to the floor they prop them. Says where they lie. */
export function resting(
	bones: Bones,
	built: Built,
	{ lap, props, over, out = 0, crossed }: Seated,
	groundAt: Ground,
) {
	const size = built.leg / LEG;
	return both((side, g) => {
		const palm = onThigh(bones, side, mix(0.68, 0.84, out));
		// (Both on the knee that is over the other.)
		if (crossed)
			palm.lerp(
				onThigh(bones, crossed.side, side === crossed.side ? 0.6 : 0.8),
				crossed.much,
			);
		const off = over[side] * (1 - (1 - NEARER) * (crossed?.much ?? 0));
		const hip = bones.at(`${side}_leg`);
		if (props > 0) {
			const x = hip.x + g * 0.2 * size;
			const floor = new Vector3(x, 0, hip.z - 0.06);
			floor.y = groundAt(floor.x, floor.z) + 0.012;
			const how = {
				into: [0, -1, 0],
				along: [0.5, 0, 1],
				aside: 62,
				curl: 0.1,
			} as const;
			laid(bones, palmAt(bones, built, side, floor, how).turns, props);
		}
		palm.y += off;
		// (Bent down over them, there is no room for an elbow but to the side.)
		const clear = eased(bones.at(`${side}_arm`).y - palm.y, 0.05, 0.3);
		const lies = {
			...LAP,
			aside: mix(88, LAP.aside, clear),
			...(crossed && {
				along: LAP.along.map((it, i) => mix(it, ACROSS[i]!, crossed.much)) as [
					number,
					number,
					number,
				],
				curl: mix(LAP.curl, 0.7, crossed.much),
			}),
		};
		if (lap > 0) laid(bones, palmAt(bones, built, side, palm, lies).turns, lap);
		const { into, along, ...how } = lies;
		const fingers = ways(g, along);
		return {
			palm,
			into: ways(g, into),
			along: fingers,
			how: { ...how, along: fingers },
		};
	});
}
