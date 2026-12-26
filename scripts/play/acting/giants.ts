/**
 * People who are several times as large as others. They act as anybody does, in a stage that seems so much smaller to
 * them, and are drawn that much larger about the place where they stand: so their steps, their falls and their eyes go
 * where those of others would. What they hold is as large for them as for anybody, and so it grows with them.
 */
import { Group, Matrix4, Vector3 } from "three";
import type { Body, PersonNow, Spot, Step } from "../../../src/play";
import type { Around, PersonDrawn, Stature } from "../../../src/player";

/** How somebody moves who is `times` as large: they go as many times as far in a second, and turn more slowly. */
export const largeBody = (body: Body, times = 1): Body =>
	times === 1
		? body
		: {
				...body,
				speed: body.speed * times,
				quickening: body.quickening * times,
				turning: body.turning / Math.sqrt(times),
				reach: body.reach * times,
				front: body.front * times,
				...(body.tall !== undefined && { tall: body.tall * times }),
			};

const largeStature = (one: Stature, times: number): Stature => ({
	eyes: one.eyes * times,
	shoulders: one.shoulders * times,
	face: one.face * times,
	hips: [one.hips[0] * times, one.hips[1] * times, one.hips[2] * times],
	trunk: {
		middle: one.trunk.middle * times,
		low: one.trunk.low * times,
		rings: one.trunk.rings.map((ring) => ring.map((far) => far * times)),
	},
});

/** The stage and what is on it, as they have it who are `times` as large and stand at `foot`. */
function smaller(around: Around, foot: Vector3, times: number): Around {
	const inner = (to: Vector3) =>
		to.clone().sub(foot).divideScalar(times).add(foot);
	const placed = (it: Matrix4) =>
		it.clone().setPosition(inner(new Vector3().setFromMatrixPosition(it)));
	return {
		...around,
		groundAt(x, z) {
			const there = around.groundAt(
				foot.x + (x - foot.x) * times,
				foot.z + (z - foot.z) * times,
			);
			return foot.y + (there - foot.y) / times;
		},
		seen: (name) => inner(around.seen(name)),
		lying: (name, lies) => placed(around.lying(name, lies)),
		reach: (who) => around.reach(who) / times,
		stature: (who) => largeStature(around.stature(who), 1 / times),
	};
}

/** A way as it is for them, seen from some place that is the same for all. */
export const shorter = (
	way: readonly Step[],
	times: number,
	[x, z]: Spot = [0, 0],
): Step[] =>
	way.map((step) => ({
		...step,
		at: [x + (step.at[0] - x) / times, z + (step.at[1] - z) / times],
		gone: step.gone / times,
		pace: step.pace / times,
	}));

/** What they do then, as it is for them. */
function nearer(now: PersonNow, times: number): PersonNow {
	if (!now.walk) return now;
	const { gone, pace, way } = now.walk;
	return {
		...now,
		walk: {
			...now.walk,
			gone: gone / times,
			pace: pace / times,
			way: shorter(way, times, now.at),
		},
	};
}

/** Somebody as they are drawn, `times` as large. */
export function large(one: PersonDrawn, times = 1): PersonDrawn {
	if (times === 1) return one;
	const object = new Group();
	object.name = "large";
	object.scale.setScalar(times);
	object.add(one.object);
	const foot = new Vector3();
	const out = new Matrix4();
	const { reach, stature, fitted } = one;
	return {
		...one,
		object,
		body: largeBody(one.body, times),
		eyes: one.eyes * times,
		...(reach !== undefined && { reach: reach * times }),
		...(stature && { stature: largeStature(stature, times) }),
		stand(now, second, around) {
			const [x, z] = now.at;
			foot.set(x, around.groundAt(x, z), z);
			object.position.copy(foot).multiplyScalar(1 - times);
			object.updateMatrix();
			out.copy(object.matrix);
			one.stand(nearer(now, times), second, smaller(around, foot, times));
		},
		hands: (into) => one.hands(into).premultiply(out),
		...(fitted && {
			fitted(thing, bowed) {
				const { at, hem } = fitted(thing, bowed);
				return {
					at: at.clone().premultiply(out),
					...(hem && {
						hem(much, aside) {
							const { at, out: way } = hem(much, aside);
							return { at: at.clone().applyMatrix4(out), out: way };
						},
					}),
				};
			},
		}),
		// (Their places are the stage's already: they are read off the bones as they are drawn.)
		bulks: () =>
			one.bulks().map((it) => ({
				...it,
				round: it.round * times,
				...(it.high !== undefined && { high: it.high * times }),
			})),
		head() {
			const { round, ...head } = one.head();
			return { ...head, round: round * times };
		},
	};
}
