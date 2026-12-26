/** What moves on a bow: its two halves, that bend from the handle out, the string between their ends, and an arrow on that. */
import { Matrix4, type Object3D, Quaternion, Vector3 } from "three";
import { clamp, mix, type V } from "../algorithms/vector";
import type { PropDrawn } from "../player/drawn";
import type { Part } from "../things/kit/thing";
import { turning } from "./changing";
import type { Held } from "./made";

type Shaped = Pick<Part, "stuff" | "shape" | "washes">;
/** Radians that one joint of it turns at the most, and how often it is halved to find by how much. */
const MOST = 0.36;
const HALVED = 22;
/** Metres that an arrow goes in a second. */
const FLIES = 30;
/** How far down from its end the string's upper loop is while it is not strung, of the way to the handle. */
const DOWN = 0.24;

const [AHEAD, ONE] = [new Vector3(0, 0, 1), new Vector3(1, 1, 1)];
const at = (it: V) => new Vector3(...it);

/** The names of what is drawn here, and by nobody else. */
export const strungOn = ({ on }: Part) =>
	on !== undefined && /^(up|down|string)-/.test(on);

export function strung(
	{ thing, placed, turned }: Held,
	put: (parts: readonly Shaped[]) => Object3D,
): NonNullable<PropDrawn["draws"]> {
	const { ends, nock, far, rest, arrow } = thing.strung!;
	const { joints = [], grips } = thing;
	const drawnOn = (name: string) =>
		put(thing.parts.filter(({ on }) => on === name));
	/** Each half: what it is made of, one after the other, and where its end is. */
	const halves = (["up", "down"] as const).map((name, i) => {
		const pieces = joints
			.filter((it) => it.name.startsWith(`${name}-`))
			.map((it) => ({
				turn: turning(placed(it.at), turned(it.turns!.about)),
				at: at(placed(it.at)),
				object: drawnOn(it.name),
			}));
		const end = at(placed(ends[i]!));
		return { pieces, end, string: drawnOn(`string-${name}`) };
	});
	const nocked = at(placed(nock));
	/** Away from the handle, and into it from there. */
	const back = at(turned([0, 0, 1]));
	const handle = at(placed(grips!.one!.palm));
	const arrows = put(arrow);
	const from = at(placed(nock));

	/** How all of a half is turned that is bent so far, one piece after the other. */
	const bentBy = (half: (typeof halves)[number], much: number) => {
		const all = new Matrix4();
		return half.pieces.map(({ turn }) =>
			all.multiply(turn(new Matrix4(), much)).clone(),
		);
	};
	const endOf = (half: (typeof halves)[number], much: number) =>
		half.end.clone().applyMatrix4(bentBy(half, much).at(-1)!);
	const pulledTo = (pulled: number) =>
		nocked.clone().addScaledVector(back, far * pulled);
	const halved = (
		low: number,
		high: number,
		over: (much: number) => boolean,
	) => {
		let [a, b] = [low, high];
		for (let i = 0; i < HALVED; i++) {
			const middle = (a + b) / 2;
			if (over(middle)) b = middle;
			else a = middle;
		}
		return (a + b) / 2;
	};
	const long = (much: number, to: Vector3) =>
		halves.reduce((sum, half) => sum + endOf(half, much).distanceTo(to), 0);
	const whole = long(0, nocked);
	/** Without its string it is nearly straight: a line from end to end goes by its handle. */
	const slackest = halved(-MOST, 0, (much) => {
		const middle = endOf(halves[0]!, much).lerp(endOf(halves[1]!, much), 0.5);
		return middle.sub(handle).dot(back) > 0.012;
	});
	/** How far each joint is turned, that the string is as long as ever; or as it has none. */
	const bent = (slack: number, pulled: number) =>
		pulled > 0
			? halved(0, MOST, (much) => long(much, pulledTo(pulled)) < whole)
			: slackest * slack;

	/** Has a piece of string go from one place to another, wherever it was made. */
	const laid = (object: Object3D, was: Vector3, a: Vector3, b: Vector3) => {
		const [old, now] = [nocked.clone().sub(was), b.clone().sub(a)];
		const of = new Quaternion().setFromUnitVectors(
			AHEAD,
			old.clone().normalize(),
		);
		const to = new Quaternion().setFromUnitVectors(
			AHEAD,
			now.clone().normalize(),
		);
		object.matrix
			.compose(a, to, new Vector3(1, 1, now.length() / old.length()))
			.multiply(new Matrix4().compose(new Vector3(), of.invert(), ONE))
			.multiply(new Matrix4().setPosition(was.clone().negate()));
		object.matrixWorldNeedsUpdate = true;
	};
	const { set, string, limb }: NonNullable<PropDrawn["draws"]> = {
		set(slack, { gives, pulled, arrow: shot } = { gives: 0, pulled: 0 }) {
			const left = clamp(slack - gives, 0, 1);
			const much = bent(left, pulled);
			const own = halves.map((half) => {
				const all = bentBy(half, much);
				for (const [k, { object }] of half.pieces.entries()) {
					object.matrix.copy(all[k]!);
					object.matrixWorldNeedsUpdate = true;
				}
				return half.end.clone().applyMatrix4(all.at(-1)!);
			}) as [Vector3, Vector3];
			// (Its loop is slid up as it is bent, and is on its end with that.)
			const [up, down] = own;
			up.lerp(handle.clone().addScaledVector(back, 0.012), DOWN * slack);
			const to =
				slack > 0 ? up.clone().lerp(down, nockAt(up, down)) : pulledTo(pulled);
			for (const [i, { string, end }] of halves.entries())
				laid(string, end, own[i]!, to);
			arrows.visible = !!shot;
			if (!shot) return;
			// It comes from behind the hand that has it, and goes where it points.
			const way = pointed(pulled);
			const grown = mix(0.04, 1, shot.out);
			arrows.matrix
				.compose(
					pulledTo(shot.flies ? 0 : pulled).addScaledVector(
						way,
						FLIES * shot.flies,
					),
					new Quaternion().setFromUnitVectors(pointed(0), way),
					ONE,
				)
				.multiply(scaledAlong(pointed(0), grown))
				.multiply(new Matrix4().setPosition(from.clone().negate()));
			arrows.matrixWorldNeedsUpdate = true;
		},
		string: (pulled) => pulledTo(pulled).toArray(),
		limb(slack) {
			const half = halves[0]!;
			const k = half.pieces.length - 1;
			const { at: there } = half.pieces[k]!;
			const turn = bentBy(half, bent(slack, 0))[k]!;
			const into = back.clone().transformDirection(turn);
			return {
				palm: there
					.clone()
					.applyMatrix4(turn)
					.addScaledVector(into, -0.009)
					.toArray(),
				into: into.toArray(),
				about: 0.018,
			};
		},
	};
	set(0);
	return { set, string, limb };

	/** How far down the slack string the place is where an arrow would be. */
	function nockAt(up: Vector3, down: Vector3) {
		const all = down.clone().sub(up);
		return clamp(nocked.clone().sub(up).dot(all) / all.lengthSq(), 0.05, 0.95);
	}
	/** Which way an arrow points, from the string over the hand. */
	function pointed(pulled: number) {
		return at(placed(rest)).sub(pulledTo(pulled)).normalize();
	}
}
/** So much longer or shorter along one way alone. */
function scaledAlong(way: Vector3, much: number) {
	const to = new Quaternion().setFromUnitVectors(AHEAD, way);
	const turn = new Matrix4().makeRotationFromQuaternion(to);
	return turn
		.clone()
		.multiply(new Matrix4().makeScale(1, 1, much))
		.multiply(turn.clone().transpose());
}
