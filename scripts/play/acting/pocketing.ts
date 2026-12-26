/**
 * Getting something small out of the breast of what somebody wears, or out of a pocket at their hips, and putting it
 * away there. One hand does it, and the thing goes with that; what is held with both comes to the other as it is before
 * them. All places are in their own frame.
 */
import {
	Box3,
	Matrix4,
	type Mesh,
	type Object3D,
	Quaternion,
	Vector3,
} from "three";
import type { PersonNow } from "../../../src/play";
import type { V } from "../../../src/algorithms/vector";
import type { Grip, Hold } from "../../../src/player";
import {
	arm,
	between,
	handAt,
	type How,
	laid,
	onTheWay,
	type Touch,
} from "./arms";
import type { Lap } from "./at-head";
import type { Built } from "./built";
import { gripped, touched } from "./lifting";
import type { Side } from "./people";
import { sideOf, ways, type Way } from "./poses";
import { handOf, middleBy, turnedBy } from "./single";
import { onTrunk } from "./trunk";
import { Bones, clamp, eased, inverse, mix, span } from "./turns";

type Use = NonNullable<PersonNow["use"]>;
type Goes = {
	/** How far the hand has come to where the thing is, and into that. */
	near: number;
	in: number;
	/** How far it has come out with it, and on to where they carry it. */
	out: number;
	carries: number;
	busy: number;
	looks: number;
};
/** Backwards it is how something is put away. */
function goesAt({ how, since, long }: Use): Goes {
	const part = clamp(since / long);
	const t = how === "put-away" ? 1 - part : part;
	return {
		near: span(t, 0.02, 0.3),
		in: eased(t, 0.22, 0.4),
		out: eased(t, 0.5, 0.68),
		carries: span(t, 0.6, 1),
		busy: eased(t, 0, 0.16),
		// (They look down as they feel for it, and then at what they have.)
		looks: 0.65 * eased(t, 0.16, 0.36) * (1 - eased(t, 0.86, 1)),
	};
}

/** A sheet is folded in three while it is in there, and opens as the other hand comes to it. */
const FOLDED = 0.34;
const ways_ = new WeakMap<Object3D, WeakMap<Grip, V>>();
/** Which way a thing is the longest from the hand on, of those that lie in its palm: so it goes into a pocket. */
function longest(object: Object3D, grip: Grip): V {
	const known = ways_.get(object) ?? new WeakMap<Grip, V>();
	const had = known.get(grip);
	if (had) return had;
	const { palm, into, along } = grip;
	object.updateMatrixWorld(true);
	const back = object.matrixWorld.clone().invert();
	const box = new Box3();
	object.traverse((it) => {
		const { geometry } = it as Mesh;
		if (!geometry) return;
		if (!geometry.boundingBox) geometry.computeBoundingBox();
		const own = back.clone().multiply(it.matrixWorld);
		box.union(geometry.boundingBox!.clone().applyMatrix4(own));
	});
	const size = box.getSize(new Vector3());
	const middle = box.getCenter(new Vector3()).sub(new Vector3(...palm));
	const points = new Vector3(...along!);
	const across = points
		.clone()
		.cross(new Vector3(...into))
		.normalize();
	const far = (way: Vector3) =>
		size.dot(new Vector3(...way.toArray().map(Math.abs)));
	const way = far(across) > far(points) ? across : points.clone();
	if (way.dot(middle) < -0.005) way.negate();
	const made = way.toArray() as V;
	ways_.set(object, known.set(grip, made));
	return made;
}

/** One way after another, by so much: round what the palm looks at, if they are the opposite of each other. */
function goneRound(from: V, to: V, into: V, part: number): V {
	const [a, b] = [new Vector3(...from), new Vector3(...to)];
	const way =
		a.angleTo(b) > 3
			? a.applyAxisAngle(new Vector3(...into).normalize(), Math.PI * part)
			: a.lerp(b, part);
	return way.normalize().toArray();
}

type Place = { bone: string; palm: Way; into: Way; along: Way; how: How };
/** How far the fingers are bent in there. */
const CLOSED = 1.15;
/** Where the fingers point under a sheet. */
const AHEAD: V = [0, 0, 1];
/** So far a hand is off a pocket before it goes in, back along its fingers and away from the body. */
const OFF = [0.13, 0.05] as const;
/** The same once for each: where a hand is in there, as the shape stands idle. */
export function pocketing(built: Built) {
	const idle = new Bones(built, built.idle.at(0));
	const { shoulders, hips } = built.stature;
	const low = built.lift;
	const own = new Map<Side, Place>();
	/** Under the edge of what is crossed or open before their breast, on the other side; or in the pocket on a thigh. */
	function placeOf(side: Side): Place {
		const known = own.get(side);
		if (known) return known;
		const g = sideOf(side);
		const breast = () => {
			const high = shoulders - low - 0.31 * (shoulders - hips[1]);
			const { at, out } = onTrunk(built.trunk, high, -g * 20, -0.036);
			return {
				bone: "spine_3",
				palm: at,
				// (What hangs from it goes in further below, where a waist is.)
				into: out
					.negate()
					.add(new Vector3(0, 0.34, 0))
					.normalize(),
				along: ways(g, [-0.84, 0.16, -0.56]).normalize(),
				how: { aside: 62, curl: 0.35, low: 0.5, firm: 1 },
			};
		};
		const thigh = () => {
			const { at, out } = onTrunk(
				built.trunk,
				hips[1] - low - 0.035,
				g * 58,
				-0.028,
			);
			return {
				bone: `${side}_leg`,
				palm: at,
				into: out.negate(),
				along: ways(g, [-0.12, -1, 0.2]).normalize(),
				how: { aside: 26, curl: 0.3, low: 0.25, firm: 1 },
			};
		};
		const { bone, palm, into, along, how } = built.breasted
			? breast()
			: thigh();
		const back = inverse(idle.turn(bone));
		const turned = (it: Vector3) =>
			it.applyQuaternion(back).toArray() as never as Way;
		const place = {
			bone,
			palm: turned(palm.sub(idle.at(bone))),
			into: turned(into),
			along: turned(along),
			how: { ...how, along: new Vector3(0, -0.2, 1).normalize() },
		};
		own.set(side, place);
		return place;
	}
	/** The hand in there, and before it has gone in, as they stand or sit now. */
	function handsAt(bones: Bones, side: Side) {
		const { bone, how, ...place } = placeOf(side);
		const turn = bones.turn(bone);
		const now = (it: Way) => new Vector3(...it).applyQuaternion(turn);
		const [into, along] = [now(place.into), now(place.along)];
		const palm = now(place.palm).add(bones.at(bone));
		const off = palm
			.clone()
			.addScaledVector(along, -OFF[0])
			.addScaledVector(into, -OFF[1]);
		return {
			how,
			inside: { palm, into, along } as Touch & { along: Vector3 },
			before: { palm: off, into, along } as Touch & { along: Vector3 },
		};
	}
	return (use: Use, grips: Hold, object: Object3D) => {
		const goes = goesAt(use);
		const one = handOf(grips);
		const side = one ?? "right";
		return {
			...goes,
			busy: goes.busy * (one ? 1 - eased(goes.carries, 0.6, 1) : 1),
			/** What one hand has is no weight. */
			load: one ? 0 : goes.carries,
			/** Where they look for it. */
			at: (bones: Bones) => handsAt(bones, side).before.palm,
			/** Lays the hands, and says where the thing is if it is not in there. */
			lay(
				bones: Bones,
				{
					carried,
					manner,
					lap,
					has,
				}: {
					carried: Matrix4;
					manner: How;
					lap: Lap | undefined;
					has: boolean;
				},
			): Matrix4 | undefined {
				const { inside, before, how } = handsAt(bones, side);
				if (!has) {
					const [way, own] = lap
						? onTheWay(lap[side], before, how, goes.near)
						: [between(handAt(bones, built, side), before, goes.near), how];
					const to = between(way as Touch, inside, goes.in);
					// (Their fingers close on it in there, and stay under what they have on.)
					const curl = mix(own.curl ?? 0, CLOSED, goes.in);
					const { turns } = arm(bones, built, side, to, { ...own, curl });
					laid(bones, turns, lap ? 1 : eased(goes.near, 0, 0.35));
					return undefined;
				}
				const grip = grips[side]!;
				const points = grip.along ?? AHEAD;
				/** (A sheet hangs down in the breast, and goes down into a pocket.) */
				const first = one
					? longest(object, grip)
					: built.breasted
						? AHEAD
						: ([-Math.sign(grip.palm[0]), 0, 0] as const);
				const by = ({ palm, into, along }: typeof inside) => {
					const turn = turnedBy({ ...grip, along: first }, into, along);
					return { turn, middle: middleBy(grip, turn, palm) };
				};
				const [from, off] = [by(inside), by(before)];
				const [middle, turn] = [new Vector3(), new Quaternion()];
				carried.decompose(middle, turn, new Vector3());
				const place = new Matrix4().compose(
					from.middle.lerp(off.middle, goes.out).lerp(middle, goes.carries),
					off.turn.slerp(turn, goes.carries),
					new Vector3(1, 1, 1),
				);
				const part = goes.carries;
				const own = {
					aside: mix(how.aside, manner.aside, part),
					low: mix(how.low!, manner.low ?? 0.25, part),
					curl: mix(0.8, manner.curl, part),
					firm: mix(1, grip.along ? (manner.firm ?? 0) : 0, part),
					along: how.along.clone().lerp(manner.along, part).normalize(),
				};
				// (What came out lengthwise they turn in their hand to how it is held.)
				const along = goneRound(first, points, grip.into, eased(part, 0, 0.8));
				for (const { side: hand, grip } of gripped(grips)) {
					const gets = hand === side;
					const to = touched(gets ? { ...grip, along } : grip, place);
					const much = gets ? 1 : eased(part, 0.35, 0.95);
					if (lap && !gets && much < 1) {
						const way = onTheWay(lap[hand], to, own, much);
						if (much > 0) laid(bones, arm(bones, built, hand, ...way).turns, 1);
						continue;
					}
					laid(bones, arm(bones, built, hand, to, own).turns, much);
				}
				const open = one ? 1 : mix(FOLDED, 1, eased(part, 0.3, 0.9));
				return place.multiply(new Matrix4().makeScale(1, 1, open));
			},
		};
	};
}
