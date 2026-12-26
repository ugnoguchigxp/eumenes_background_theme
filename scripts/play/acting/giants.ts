/**
 * People who are several times as large as others. They act as anybody does, on a stage that is so many times as small
 * about its middle, and all of that is drawn as many times as large: so their steps, their falls and their eyes go
 * where those of others would. What they hold is as large for them as for anybody, and so it grows with them.
 */
import { Group, Matrix4, Vector3 } from "three";
import type { Body, PersonNow, Spot, Step } from "../../../src/play";
import type { Around, Fitted, PersonDrawn, Stature } from "../../../src/player";
import { kept } from "./kept";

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

/** The stage and what is on it, as they have it who are `times` as large. */
function smaller(around: Around, times: number): Around {
	const placed = (it: Matrix4) => {
		const at = new Vector3().setFromMatrixPosition(it).divideScalar(times);
		return it.clone().setPosition(at);
	};
	return {
		...around,
		groundAt: (x, z) => around.groundAt(x * times, z * times) / times,
		seen: (name) => around.seen(name).clone().divideScalar(times),
		lying: (name, lies) => placed(around.lying(name, stretched(lies, times))),
		worn(name, who, bowed) {
			const { at, hem } = around.worn(name, who, bowed);
			return {
				at: placed(at),
				...(hem && {
					hem(much, aside) {
						const { at, out } = hem(much, aside * times);
						return { at: at.clone().divideScalar(times), out };
					},
				}),
			};
		},
		reach: (who) => around.reach(who) / times,
		stature: (who) => largeStature(around.stature(who), 1 / times),
	};
}

const spot = ([x, z]: Spot, times: number): Spot => [x * times, z * times];
type Lies = Parameters<Around["lying"]>[1];
/** How something lies, where all is `times` as large. */
const stretched = (lies: Lies, times: number): Lies => ({
	...lies,
	at: spot(lies.at, times),
	...(lies.high !== undefined && { high: lies.high * times }),
	...(lies.top !== undefined && { top: lies.top * times }),
});

/** A way as it is for them. */
export const shorter = (way: readonly Step[], times: number): Step[] =>
	way.map((step) => ({
		...step,
		at: spot(step.at, 1 / times),
		gone: step.gone / times,
		pace: step.pace / times,
	}));

type Sits = NonNullable<PersonNow["sits"]>;
type Was = NonNullable<PersonNow["rises"]>["was"];
/** What they do then, as it is for them; `wayOf`: the same way each time that it is the same. */
function nearer(
	now: PersonNow,
	times: number,
	wayOf: (way: readonly Step[]) => readonly Step[],
): PersonNow {
	const less = 1 / times;
	const sat = (sits: Sits): Sits => ({
		...sits,
		high: sits.high * less,
		back: sits.back * less,
		draws: sits.draws * less,
	});
	const was = (it: Was): Was => ({
		...it,
		at: spot(it.at, less),
		...(it.sits && { sits: sat(it.sits) }),
	});
	const { walk, lift, hands, use, startle, rises, sits } = now;
	return {
		...now,
		at: spot(now.at, less),
		...(walk && {
			walk: {
				...walk,
				gone: walk.gone * less,
				pace: walk.pace * less,
				way: wayOf(walk.way),
			},
		}),
		...(lift && { lift: { ...lift, lies: stretched(lift.lies, less) } }),
		...(hands?.before && {
			hands: { ...hands, before: spot(hands.before, less) },
		}),
		...(use?.lies && { use: { ...use, lies: stretched(use.lies, less) } }),
		...(startle?.was && { startle: { ...startle, was: was(startle.was) } }),
		...(rises && { rises: { ...rises, was: was(rises.was) } }),
		...(sits && { sits: sat(sits) }),
	};
}

/** Somebody as they are drawn, `times` as large. */
export function large(one: PersonDrawn, times = 1): PersonDrawn {
	if (times === 1) return one;
	// (It is where they stand, as that of anybody is: by this the light knows where they are. What is in it goes by the
	// middle of the stage again.)
	const object = new Group();
	object.name = "large";
	object.scale.setScalar(times);
	const stage = new Group();
	stage.add(one.object);
	object.add(stage);
	const out = new Matrix4().makeScale(times, times, times);
	const ways = new WeakMap<readonly Step[], readonly Step[]>();
	const wayOf = (way: readonly Step[]) =>
		kept(ways, way, () => shorter(way, times));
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
			object.position.set(x, around.groundAt(x, z), z);
			stage.position.copy(object.position).divideScalar(-times);
			// (Their bones are placed by this, and read before a picture is drawn.)
			stage.updateWorldMatrix(true, false);
			one.stand(nearer(now, times, wayOf), second, smaller(around, times));
		},
		hands: (into) => one.hands(into).premultiply(out),
		...(fitted && {
			fitted(thing, bowed): Fitted {
				const { at, hem } = fitted(thing, bowed);
				return {
					at: at.clone().premultiply(out),
					...(hem && {
						hem(much, aside) {
							const { at, out } = hem(much, aside / times);
							return { at: at.clone().multiplyScalar(times), out };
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
