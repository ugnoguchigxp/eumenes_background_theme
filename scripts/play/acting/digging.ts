/**
 * Digging with a shovel, stroke by stroke: the blade is driven into the ground and trodden down, its handle borne down
 * until the ground gives, what is on it lifted, flung to one side, and all of it swung back for the next. Where the
 * shovel goes is said of its blade; whoever digs goes after that with their whole body, and the hand on the bar with them.
 */
import { CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from "three";
import { STROKE, STROKES } from "../../../src/algorithms/strokes";
import type { PersonNow } from "../../../src/play";
import { LOWERED, RAISED, strokeAt } from "../../../src/play/digging";
import type { Grip, Hold, Used } from "../../../src/player";
import type { Built } from "./built";
import { setApart } from "./footwork";
import { stood } from "./legs";
import { type Bent, crouched, frontOf, pushedBy } from "./lifting";
import type { Side } from "./people";
import { sideOf } from "./poses";
import type { FootNow } from "./steps";
import { deepIn } from "./trunk";
import {
	about,
	Bones,
	clamp,
	eased,
	frame,
	inverse,
	mix,
	span,
	X,
	Y,
} from "./turns";

const { strikes, treads, sunk, bears, heaved, up, flings } = STROKES;
/** When a foot leaves the ground for the blade, and is back on it. */
const [STEPS, BACK] = [0.3, 1.5];
/** Moments of a stroke, and what each of these is then. */
const AT = [0, strikes, treads, sunk, bears, heaved, up, flings, STROKE];
const keys = {
	/** Where the shovel's own line goes through, from the middle of the hole: to the side that they fling to, up, and ahead; and how far its point is beyond that. */
	aside: [0.02, 0, 0, 0, 0, 0, 0.06, 0.5, 0.02],
	high: [0.44, 0, 0, 0, 0, 0.02, 0.44, 0.76, 0.44],
	ahead: [0.12, -0.04, -0.04, -0.04, -0.04, -0.02, 0.14, -0.06, 0.12],
	deep: [0, 0.08, 0.08, 0.2, 0.2, 0.17, 0, 0, 0],
	/** How free the shovel is to go where that hand would have it: not at all with its blade in the ground. */
	free: [1, 0, 0, 0, 0, 0, 1, 1, 1],
	/** Where the hand on the bar would be, from its own shoulder, in arms: outwards, up, and ahead. */
	out: [0.05, -0.18, -0.18, -0.14, -0.1, 0.06, 0.1, -0.12, 0.05],
	over: [-0.62, -0.42, -0.42, -0.5, -0.52, -0.8, -0.78, -0.78, -0.62],
	before: [0.3, 0.42, 0.42, 0.4, 0.34, 0.2, 0.2, 0.44, 0.3],
	/** Degrees that the blade is turned over to that side. */
	rolls: [0, 0, 0, 0, 0, 0, 4, 66, 0],
	/** How far one hand is from the other along the shaft, in metres. */
	apart: [0.36, 0.33, 0.33, 0.34, 0.36, 0.44, 0.46, 0.46, 0.36],
	/** How far they are down in their knees, and bent in their back; and degrees that they turn to the side of the lower hand. */
	knees: [0.24, 0.42, 0.34, 0.5, 0.56, 0.92, 0.5, 0.26, 0.24],
	back: [0.42, 0.66, 0.62, 0.74, 0.74, 0.72, 0.6, 0.4, 0.42],
	turns: [-10, -4, -4, -4, -6, -24, -14, 0, -10],
	/** And that they turn to where it is flung, whichever hand is on the bar. */
	flung: [0, 0, 0, 0, 0, 0, 0, 40, 0],
	/** Metres that their weight goes ahead, and to the foot that stays. */
	leans: [0, 0.03, 0.05, 0.08, 0.05, -0.05, 0, 0.02, 0],
	rests: [0, 0.02, 0.05, 0.05, 0.03, 0, 0.01, 0.05, 0],
} satisfies Record<string, readonly number[]>;
type Key = keyof typeof keys;

/** A line through all of these that goes no further than any two of them between them, and rests at both its ends. */
function through(values: readonly number[]) {
	const long = AT.slice(1).map((t, i) => t - AT[i]!);
	const steep = long.map((dt, i) => (values[i + 1]! - values[i]!) / dt);
	const slopes = AT.map((_, i) => {
		const [a, b] = [steep[i - 1], steep[i]];
		if (a === undefined || b === undefined || a * b <= 0) return 0;
		const [before, after] = [long[i - 1]!, long[i]!];
		const [p, q] = [2 * after + before, after + 2 * before];
		return (p + q) / (p / a + q / b);
	});
	return (t: number) => {
		const i = Math.max(
			0,
			AT.findLastIndex((at) => at <= t),
		);
		if (i >= long.length) return values.at(-1)!;
		const dt = long[i]!;
		const x = (t - AT[i]!) / dt;
		const y = 1 - x;
		return (
			(1 + 2 * x) * y * y * values[i]! +
			x * y * y * dt * slopes[i]! +
			x * x * (3 - 2 * x) * values[i + 1]! -
			x * x * y * dt * slopes[i + 1]!
		);
	};
}
const lines = Object.fromEntries(
	Object.entries(keys).map(([name, values]) => [name, through(values)]),
) as Record<Key, (t: number) => number>;

/** How far the shovel has come from where they carry it to where they dig. */
export const digs = (since: number, long: number) =>
	span(since, 0, RAISED) * span(long - since, 0, LOWERED);

/** How tall one is whom all these numbers are of, from the ground to the eyes. */
const EYES = 1.5;
/** Metres from the point of a blade to its shoulders, and from its middle to where a foot is on one. */
const [TREAD, OFF] = [0.262, 0.05];
/** Places along it that are kept clear of them, as parts of its length from the bar, and by how many metres: hands are there. */
const CLEAR = [
	[0, 0.05],
	[0.18, 0.04],
	[0.4, 0.06],
] as const;
/** How much of an arm's length is used at the most, how near to each other the hands come, and how far apart they go. */
const REACHED = 0.94;
const APART = [0.2, 0.56] as const;
const ROUNDS = 10;
/** How much of an arm's length its hand on the bar is from its shoulder at the least: nearer than that, a wrist gives way. */
const NEAR = 0.48;
/** Metres that its bar is off what they wear at the least. */
const PALM = 0.035;
/** How much a palm on the bar goes by where its arm comes from. */
const COMES = 0.6;
const ONE = new Vector3(1, 1, 1);

/** The shovel as it lies in the hands that have it: which is on the bar, and where that, the shaft and the point are. */
export type Shovel = {
	/** The hand that has the shaft, and the one on the bar. */
	low: Side;
	top: Side;
	bar: Vector3;
	point: Vector3;
	/** Along the shaft from the bar. */
	along: Vector3;
	thick: { bar: number; shaft: number };
	/** Metres from one hand to the other. */
	wide: number;
};
/** `wrong`: it is the wrong way round for them, but for its grips. */
export function shovelIn(
	{ grips, used }: { grips: Hold; used: Used },
	wrong?: boolean,
): Shovel {
	const point = new Vector3(...used.at);
	if (wrong) point.set(-point.x, point.y, -point.z);
	const far = (side: Side) =>
		new Vector3(...grips[side]!.palm).distanceTo(point);
	const [low, top]: [Side, Side] =
		far("left") < far("right") ? ["left", "right"] : ["right", "left"];
	const middle = ({ palm, into, about = 0 }: Grip) =>
		new Vector3(...palm).addScaledVector(new Vector3(...into), about / 2);
	const bar = middle(grips[top]!);
	const along = middle(grips[low]!).sub(bar);
	return {
		low,
		top,
		bar,
		point,
		wide: along.length(),
		along: along.normalize(),
		thick: { bar: grips[top]!.about ?? 0, shaft: grips[low]!.about ?? 0 },
	};
}

/** Bends somebody who stands for a moment of a stroke, as far as they have come to that, and turns them. */
function posed(bones: Bones, built: Built, g: number, t: number, much: number) {
	const now = (key: Key) => lines[key](t) * much;
	const size = built.eyes / EYES;
	const part = { knees: now("knees"), back: now("back") };
	const bent = crouched(bones, built, part, 1, now("leans") * size);
	bones.hips.x += g * now("rests") * size;
	const round = g * now("turns") + now("flung");
	bones.add("hips", about(Y, 0.35 * round));
	for (const name of ["spine_1", "spine_2", "spine_3"])
		bones.add(name, about(Y, (0.65 * round) / 3));
	return bent;
}
/** Metres from the bar that the other hand would have the shaft at. */
const apartAt = (built: Built, t: number) =>
	lines.apart(t) * mix(1, built.eyes / EYES, 0.6);
/** The same for a shoulder that is there, or as near to it as its arm gets. */
function reached(
	built: Built,
	shoulder: Vector3,
	{ bar, way }: Pick<Held, "bar" | "way">,
	wish: number,
) {
	const to = shoulder.clone().sub(bar);
	const near = to.dot(way);
	const aside = to.addScaledVector(way, -near).length();
	const arm = REACHED * built.reach;
	const most = Math.sqrt(Math.max(0, arm ** 2 - aside ** 2));
	return clamp(clamp(wish, near - most, near + most), ...APART);
}

/** Where a shovel is: its bar, which way its shaft goes from there, and which way its hollow side looks. */
type Held = { bar: Vector3; way: Vector3; hollow: Vector3 };
/** Where it is at a moment of a stroke, if whoever has it would have its bar there. */
function heldAt(wish: Vector3, t: number, hole: Vector3, length: number): Held {
	const now = (key: Key) => lines[key](t);
	const aim = hole
		.clone()
		.add(new Vector3(now("aside"), now("high"), now("ahead")));
	const way = aim.clone().sub(wish).normalize();
	const bar = aim
		.addScaledVector(way, now("deep") - length)
		.lerp(wish, now("free"));
	const hollow = Y.clone()
		.addScaledVector(way, -way.y)
		.normalize()
		.applyAxisAngle(way, (now("rolls") * Math.PI) / 180);
	return { bar, way, hollow };
}

type Feet = Record<Side, FootNow>;
type Ground = (x: number, z: number) => number;
/** Apart, the one ahead that is on the side of the lower hand; the other goes on the blade. */
const apart = (
	feet: Feet,
	built: Built,
	{ low, top }: Shovel,
	parts: Record<"low" | "top", number>,
	ground: Ground,
) =>
	setApart(
		feet,
		built,
		{
			[low]: { out: 0.05, ahead: 0.1 },
			[top]: { out: 0.05, ahead: -0.14, round: 14 },
		} as Record<Side, { out: number; ahead: number; round?: number }>,
		{ [low]: parts.low, [top]: parts.top } as Record<Side, number>,
		ground,
	);

/** What is worked out once for somebody at a hole: where they have the bar all through a stroke, and how deep in them a place is. */
export type Plan = {
	path: Vector3[];
	deep: (bones: Bones, place: Vector3) => number;
};
/** How many places on its way through a stroke are looked for. */
const PLACES = 27;
/** And how many times all of these are freed and drawn together. */
const SMOOTHED = 5;
/**
 * Where the hand on the bar has it, all through a stroke: where both arms get to it, and nothing goes into what they
 * wear. It is looked for once, and gone along after that: looked for at each moment, it would leap from one side of a
 * belly to the other.
 */
export function planned(
	built: Built,
	shovel: Shovel,
	hole: Vector3,
	feet: Feet,
	ground: Ground,
): Plan {
	const { low, top, bar, point } = shovel;
	const g = sideOf(low);
	const length = point.distanceTo(bar);
	const arm = built.reach;
	const stands = apart(feet, built, shovel, { low: 1, top: 1 }, ground);
	const idle = new Bones(built, built.idle.at(0));
	const [chest, upright] = [idle.at("spine_2"), idle.turn("spine_2")];
	// (Their trunk is known as they stand: a place is seen from there as from the breast that bends.)
	const deep = (bones: Bones, place: Vector3) =>
		deepIn(
			built.trunk,
			place
				.clone()
				.sub(bones.at("spine_2"))
				.applyQuaternion(inverse(bones.turn("spine_2")))
				.applyQuaternion(upright)
				.add(chest),
		);
	const poses = Array.from({ length: PLACES }, (_, i) => {
		const t = (i * STROKE) / PLACES;
		const now = (key: Key) => lines[key](t);
		const bones = new Bones(built, built.idle.at(0));
		stood(bones, built, stands, posed(bones, built, g, t, 1));
		const front = frontOf(bones, built);
		const [own, other] = [bones.at(`${top}_arm`), bones.at(`${low}_arm`)];
		const wish = new Vector3(-g * now("out"), now("over"), now("before"))
			.multiplyScalar(built.arm)
			.add(own);
		return { t, front, own, other, wish };
	});
	/** As near to that as it may be. */
	const freed = (wish: Vector3, i: number) => {
		const { t, front, own, other } = poses[i]!;
		for (let round = 0; round < ROUNDS; round++) {
			const { bar, way } = heldAt(wish, t, hole, length);
			const along = (part: number) =>
				bar.clone().addScaledVector(way, part * length);
			const part =
				reached(built, other, { bar, way }, apartAt(built, t)) / length;
			const to = along(part).sub(other);
			const short = Math.max(0, to.length() - REACHED * arm);
			const mine = bar.clone().sub(own);
			const far = Math.max(0, mine.length() - REACHED * arm);
			const close = Math.max(0, NEAR * arm - mine.length());
			const deep = Math.max(
				...CLEAR.map(
					([part, thick]) => pushedBy(front, along(part), thick) / (1 - part),
				),
			);
			if (Math.max(deep, short, far, close) < 1e-4) break;
			// (Its bar goes round the place that it is held at by the blade: the flatter it lies, the less of that is ahead.)
			const steep = Math.max(0.3, 1 - way.z ** 2);
			wish
				.copy(bar)
				.addScaledVector(to.normalize(), -short / (1 - part))
				.addScaledVector(mine.normalize(), -far)
				.addScaledVector(new Vector3(-g * 0.5, -0.8, 0.3), close);
			wish.z += deep / steep;
		}
		return wish;
	};
	let path = poses.map(({ wish }) => wish);
	for (let round = 0; round < SMOOTHED; round++) {
		const all = path.map(freed);
		path = all.map((it, i) =>
			it
				.clone()
				.multiplyScalar(2)
				.add(all.at(i - 1)!)
				.add(all[(i + 1) % PLACES]!)
				.multiplyScalar(0.25),
		);
	}
	return { path, deep };
}
/** Somewhere on it. */
function along(path: Vector3[], t: number) {
	const at = (t / STROKE) * PLACES;
	const i = Math.floor(at);
	const own = [-1, 0, 1, 2].map((k) => path[(i + k + PLACES) % PLACES]!);
	return new CatmullRomCurve3(own).getPoint((1 + at - i) / 3);
}

/** Somebody at it: `hole` is the middle of that in their own frame, and the plan what is known of them there. */
export function digging(
	built: Built,
	{ since, long }: NonNullable<PersonNow["use"]>,
	shovel: Shovel,
	hole: Vector3,
	{ path, deep }: Plan,
) {
	const much = digs(since, long);
	const { at: t } = strokeAt(since, long);
	const { low, top, bar, point } = shovel;
	const g = sideOf(low);
	const size = built.eyes / EYES;
	const length = point.distanceTo(bar);
	const there = heldAt(along(path, t), t, hole, length);
	/** The same of a place that it has. */
	const lying = (place: Matrix4): Held => ({
		bar: bar.clone().applyMatrix4(place),
		way: shovel.along.clone().transformDirection(place),
		hollow: Y.clone().transformDirection(place),
	});
	const framed = (x: Vector3, hollow: Vector3) => {
		const y = hollow.clone().addScaledVector(x, -hollow.dot(x)).normalize();
		return frame(x, y, new Vector3().crossVectors(x, y));
	};
	const own = inverse(framed(shovel.along, Y));
	/** Metres between their hands as they carry it, and as they have it now. */
	const wide = shovel.wide;
	const far = mix(wide, apartAt(built, t), much);
	/** Where it is that lies like that. */
	const placed = ({ bar: b, way, hollow }: Held) => {
		const turn = framed(way, hollow).multiply(own);
		return new Matrix4().compose(
			b.clone().sub(bar.clone().applyQuaternion(turn)),
			turn,
			ONE,
		);
	};
	/** The same, its shaft brought to the lower hand where that does not quite get to it: its point stays. */
	const got = (bones: Bones, { bar, way, hollow }: Held): Held => {
		const shoulder = bones.at(`${low}_arm`);
		const point = bar.clone().addScaledVector(way, length);
		const own = { bar: bar.clone(), way: way.clone(), hollow };
		const ahead = new Vector3(0, 0, 1)
			.applyQuaternion(bones.turn("spine_2"))
			.setY(0)
			.normalize();
		for (let round = 0; round < 4; round++) {
			const part = reached(built, shoulder, own, far);
			const to = own.bar.clone().addScaledVector(own.way, part).sub(shoulder);
			const short = Math.max(0, to.length() - REACHED * built.reach);
			own.bar.addScaledVector(to.normalize(), -short / (1 - part / length));
			// (Nor does the hand on its bar go into them.)
			own.bar.addScaledVector(
				ahead,
				clamp(deep(bones, own.bar) + PALM, 0, 0.3),
			);
			own.way.copy(point).sub(own.bar).normalize();
			own.bar.copy(point).addScaledVector(own.way, -length);
		}
		return own;
	};
	/** The foot that treads the blade down. */
	const treading = (feet: Feet): Feet => {
		const on =
			eased(t, STEPS, treads - 0.04) * (1 - eased(t, bears - 0.02, BACK));
		if (!on || much < 1) return feet;
		const foot = feet[top];
		const { ball, high } = built.feet[top];
		const to = there.bar.clone().addScaledVector(there.way, length - TREAD);
		to.x -= g * OFF;
		to.y += high + 0.008;
		to.z -= ball.z;
		const ankle = foot.ankle.clone().lerp(to, on);
		ankle.y += 0.1 * size * Math.sin(Math.PI * on);
		return {
			...feet,
			[top]: {
				...foot,
				ankle,
				turn: about(X, 10 * Math.sin(Math.PI * on)).multiply(
					new Quaternion().slerp(foot.turn, 1 - 0.7 * on),
				),
				toes: 0,
				down: false,
			},
		};
	};
	return {
		feet(feet: Feet, ground: Ground) {
			const goes = (a: number, b: number) =>
				Math.min(eased(since, a, b), eased(long - since, a, b));
			const parts = { low: goes(0.06, 0.46), top: goes(0.42, 0.88) };
			return treading(apart(feet, built, shovel, parts, ground));
		},
		bends: (bones: Bones): Bent => posed(bones, built, g, t, much),
		/** Where it is, on its way from where they carry it or back there: it goes round the lower hand. */
		place(bones: Bones, carry: Matrix4) {
			if (much >= 1) return placed(got(bones, there));
			const from = lying(carry);
			const turn = (a: Vector3, b: Vector3) =>
				new Quaternion().slerp(new Quaternion().setFromUnitVectors(a, b), much);
			const hand = from.bar
				.addScaledVector(from.way, wide)
				.lerp(
					there.bar.clone().addScaledVector(there.way, apartAt(built, t)),
					much,
				);
			// (Nearer to its shoulder on its way: straight there it would be further than the arm goes.)
			hand.lerp(bones.at(`${low}_arm`), 0.16 * Math.sin(Math.PI * much));
			const way = from.way.clone().applyQuaternion(turn(from.way, there.way));
			const hollow = from.hollow
				.clone()
				.applyQuaternion(turn(from.hollow, there.hollow));
			const bar = hand.addScaledVector(way, -far);
			return placed(got(bones, { bar, way, hollow }));
		},
		/** Their hands on it there: the one over its bar, whichever way that is turned, and the other round its shaft. */
		grips(grips: Hold, bones: Bones, place: Matrix4): Hold {
			const { along, thick } = shovel;
			const turn = new Quaternion().setFromRotationMatrix(place);
			const back = inverse(turn);
			const across = new Vector3().crossVectors(along, Y).normalize();
			// (Down on the bar, with the heel of the hand towards them, and as their arm comes to it.)
			const down = lying(place)
				.bar.sub(bones.at(`${top}_arm`))
				.normalize()
				.multiplyScalar(COMES)
				.add(new Vector3(0, -1, 0.35))
				.applyQuaternion(back);
			down.addScaledVector(across, -down.dot(across)).normalize();
			const upper = new Vector3(...grips[top]!.into)
				.lerp(down, much)
				.normalize();
			const ahead = new Vector3(0, 0.25, 1).applyQuaternion(back);
			const fingers = new Vector3(0, 0, 1).lerp(ahead, much);
			// The shaft rolls in the lower hand a quarter round, until its palm is beside it.
			const rolled = about(along, ROLLS * much * (low === "left" ? -1 : 1));
			const into = new Vector3(...grips[low]!.into).applyQuaternion(rolled);
			const own = new Vector3(0, 0, 1).applyQuaternion(rolled);
			const apart = reached(built, bones.at(`${low}_arm`), lying(place), far);
			const palm = (at: Vector3, into: Vector3, about: number) =>
				at
					.clone()
					.addScaledVector(into, -about / 2)
					.toArray();
			return {
				...grips,
				[top]: {
					palm: palm(bar, upper, thick.bar),
					into: upper.toArray(),
					about: thick.bar,
					along: fingers.normalize().toArray(),
				},
				[low]: {
					palm: palm(
						bar.clone().addScaledVector(along, apart),
						into,
						thick.shaft,
					),
					into: into.toArray(),
					about: thick.shaft,
					along: own.toArray(),
				},
			};
		},
	};
}
/** Degrees that the shaft rolls in the lower hand. */
const ROLLS = 90;
