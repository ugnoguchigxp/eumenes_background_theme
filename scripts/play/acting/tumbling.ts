/**
 * Slipping, sliding off a chair, going over with it, falling on one's face; and getting up from the ground. All of these
 * go from key to key, and those that they begin and end with are how somebody stands, sits or lies there anyway.
 */
import { Matrix4, Vector3 } from "three";
import type { PersonNow } from "../../../src/play";
import { LAYS } from "../../../src/play/falling";
import type { Around } from "../../../src/player";
import { LANDS, overAt } from "../../../src/player/fallen";
import type { Acted } from "./act";
import { arm, laid } from "./arms";
import type { Built } from "./built";
import {
	along,
	cleared,
	type Ground,
	groundOn,
	type Key,
	key,
	raised,
	risen,
	seenFrom,
} from "./keys";
import { handDown, hangs, lain, type Lain, planted, shoulders } from "./lying";
import { bent, moved, type Side, sides } from "./people";
import { Bones, mix } from "./turns";

/** How somebody is at the same time, but for some of what the scene says of them. */
type Self = (part: Partial<PersonNow>) => Acted;
type Rises = NonNullable<PersonNow["rises"]>;

/** Seconds after which whoever has fallen sits or lies there quietly. */
const QUIET = 9;
/** Seconds from breath to breath of whoever sleeps. */
const BREATH = 4.6;
/** Seconds until whoever slips, or slides off a chair, sits on the ground. */
const SITS = { slip: 0.7, slides: 0.78 };
/** Of the time that it takes to get up from one's back: the part in which they sit up. */
const SITTING = 0.4;

/** Metres that the back of a chair is thick. */
const BACK = 0.03;

const middle = (bones: Bones) =>
	bones.at("left_leg").add(bones.at("right_leg")).multiplyScalar(0.5);

export function tumbling(built: Built) {
	const { arm: long, leg } = built;
	const rest = new Bones(built, built.idle.at(0));
	const thigh = rest.rest("left_leg").distanceTo(rest.rest("left_knee"));
	/** Metres before their feet at which the knees come down of whoever falls; and behind them, of whoever gets up. */
	const knees = 0.36 * leg;

	/** All that somebody goes through here, in the frame that they stand in at that time. */
	function posing(self: Self, ground: Ground, root: Matrix4) {
		const stands = () => new Bones(built, self({}).stance);
		/** The same with their eyes on nobody: whoever tumbles does not turn their head after anything. */
		const blind = new Bones(built, self({ looks: undefined }).stance);
		const as = (how: Lain, then?: (bones: Bones) => void) => {
			const bones = lain(new Bones(built, blind.stance()), built, how, ground);
			then?.(bones);
			return risen(bones, built, ground);
		};
		const each = (then: (side: Side, g: 1 | -1) => void) => {
			for (const { side, g } of sides) then(side, g);
		};
		const palm = (bones: Bones, side: Side) =>
			bones.carried(
				`${side}_hand`,
				bones.rest(`${side}_hand`).add(built.hands[side].palm),
			);
		/** Sitting on the ground, or so many seconds into getting up from there. (Bent down for that, they would have their fingers in the ground.) */
		const down = (after = 0, long = 1) => {
			const { bones } = self({
				startle: {
					how: "down",
					since: QUIET + after,
					rises: QUIET,
					long: QUIET + long,
				},
			});
			return raised(bones, built, ground, undefined, ["arm"]);
		};

		/** Sets a foot down where they stand on it. */
		const foot = (bones: Bones, side: Side) => {
			const [own, name] = [stands(), `${side}_foot`];
			planted(bones, side, own.at(name), own.turn(name));
		};
		/** As they lie on their face who have fallen there from where they stand. */
		const prone = () =>
			as(
				{
					hips: { ahead: knees + thigh },
					pitch: 89,
					bend: -5,
					head: -12,
					looks: 62,
					legs: {
						left: { thigh: -88, shin: -91, out: 9, toes: 168 },
						right: { thigh: -88, shin: -90, out: 12, toes: 166 },
					},
				},
				(bones) => {
					const { z } = shoulders(bones);
					each((side, g) => {
						const at = [
							bones.at(`${side}_arm`).x + g * 0.26 * long,
							z + (g > 0 ? 0.34 : 0.2) * long,
						] as const;
						handDown(bones, built, side, at, ground, { aside: 80, low: 0 });
					});
				},
			);
		/** Their knees give way, and they go down over these, their hands before them. */
		const pitches = (): Key[] => {
			const lies = key(1.06, prone, { arms: 0 });
			const buckles = () =>
				as(
					{
						hips: { ahead: 0.02, high: 0.8 * leg },
						pitch: 14,
						bend: 6,
						legs: {
							left: { thigh: 42, shin: -40, toes: 26 },
							right: { thigh: 34, shin: -44, toes: 30 },
						},
					},
					(bones) =>
						each((side) => {
							foot(bones, side);
							hangs(bones, side, { fore: 30, bend: 40, out: 16 });
						}),
				);
			const kneels = () =>
				as(
					{
						hips: { ahead: knees + 0.04 },
						pitch: 40,
						bend: 6,
						head: -22,
						legs: { thigh: 4, shin: -86, out: 5, toes: 80 },
					},
					(bones) =>
						each((side) => hangs(bones, side, { fore: 96, bend: 14, out: 12 })),
				);
			const lands = () =>
				as(
					{
						hips: { ahead: knees + 0.62 * thigh },
						pitch: 76,
						bend: -6,
						head: -34,
						looks: 16,
						legs: { thigh: -40, shin: -92, out: 7, toes: 130 },
					},
					(bones) =>
						each((side) => {
							const { x, z } = palm(lies.pose, side);
							const how = { aside: 60, low: 0 };
							handDown(bones, built, side, [x, z], ground, how);
						}),
				);
			return [
				key(0, stands),
				key(0.3, buckles, { legs: 0 }),
				key(0.56, kneels, { legs: 0.02 }),
				key(0.8, lands),
				lies,
			];
		};

		/** One foot shoots up before them, and they come down on their seat. */
		const slips = (): Key[] => {
			const shoots = () =>
				as(
					{
						hips: { ahead: 0.08, high: 0.95 * leg },
						pitch: -34,
						bend: 16,
						head: 16,
						legs: {
							left: { thigh: 34, shin: 22, out: 4, toes: -16 },
							right: { thigh: 84, shin: 62, out: 4, toes: -52 },
						},
					},
					(bones) => {
						hangs(bones, "left", { fore: 62, bend: 40, out: 62 });
						hangs(bones, "right", { fore: -30, bend: 26, out: 66 });
					},
				);
			const flies = () =>
				as(
					{
						hips: { ahead: 0, high: 0.66 * leg },
						pitch: -56,
						bend: 34,
						head: 24,
						legs: {
							left: { thigh: 104, shin: 84, out: 8, toes: -64 },
							right: { thigh: 122, shin: 98, out: 8, toes: -84 },
						},
					},
					(bones) => {
						hangs(bones, "left", { fore: 20, bend: 50, out: 74 });
						hangs(bones, "right", { fore: -24, bend: 40, out: 70 });
					},
				);
			return [
				key(0, stands),
				key(0.22, shoots, { legs: { left: 0.01, right: 0.04 } }),
				key(0.44, flies, { legs: 0 }),
				key(SITS.slip, () => down(), { legs: 0 }),
			];
		};
		/** Forward over the edge of what they sit on, and down before it. */
		const slides = (was: Rises["was"]): Key[] => {
			const sits = key(0, () => seenFrom(built, self(was), root));
			const over = () => {
				const { y, z } = middle(sits.pose);
				return as(
					{
						hips: { ahead: z + 0.24, high: y - ground(0, z) - 0.05 },
						pitch: -34,
						bend: 26,
						head: 14,
						legs: {
							left: { thigh: 66, shin: 26, out: 6, toes: 6 },
							right: { thigh: 72, shin: 34, out: 6, toes: -6 },
						},
					},
					(bones) =>
						each((side) =>
							hangs(bones, side, { fore: -34, bend: 46, out: 30 }),
						),
				);
			};
			return [
				sits,
				key(0.36, over, { legs: 0 }),
				key(SITS.slides, () => down(), { legs: 0, arms: 0.05 }),
			];
		};

		/** Over backwards with a chair, so many seconds after that began: what they are to the chair, and that to the ground. */
		const topples = (
			sits: NonNullable<PersonNow["sits"]>,
			{ feet, lies }: { feet: number; lies: number },
			since: number,
		) => {
			const hind = -sits.back - feet;
			const gone = (much: number) =>
				new Matrix4()
					.makeTranslation(0, 0, hind)
					.multiply(new Matrix4().makeRotationX(-lies * much))
					.multiply(new Matrix4().makeTranslation(0, 0, -hind));
			const sat = key(0, () => new Bones(built, self({ sits }).stance));
			const waves = () => {
				const { y, z } = middle(sat.pose);
				return as(
					{
						hips: { ahead: z, high: y - ground(0, z) },
						pitch: 0,
						bend: 6,
						head: 6,
						legs: {
							left: { thigh: 98, shin: 40, out: 4, toes: 10 },
							right: { thigh: 104, shin: 54, out: 6, toes: 0 },
						},
					},
					(bones) => {
						hangs(bones, "left", { fore: 104, bend: 24, out: 34 });
						hangs(bones, "right", { fore: 78, bend: 34, out: 46 });
					},
				);
			};
			const lying = () => {
				const bones = as(
					{
						hips: { ahead: hind - sits.high - 0.09 },
						pitch: -89,
						bend: 3,
						head: -8,
						legs: {
							left: { thigh: 158, shin: 66, out: 5, toes: -52 },
							right: { thigh: 168, shin: 82, out: 9, toes: -40 },
						},
					},
					(bones) => {
						// (It is the back of the chair that lies on the ground.)
						bones.hips.y += BACK;
						flung(bones);
					},
				);
				const it = { stance: bones.stance(), root: new Matrix4() };
				return seenFrom(built, it, gone(1));
			};
			const own = along(
				built,
				[sat, key(0.42, waves), key(LANDS, lying)],
				since,
			);
			const it = { stance: own.stance(), root: gone(overAt(since)) };
			return seenFrom(built, it, new Matrix4());
		};
		/** Arms thrown out to both sides on the ground, of whoever lies on their back. */
		const flung = (bones: Bones) =>
			each((side, g) => {
				const shoulder = bones.at(`${side}_arm`);
				const back = g > 0 ? -0.35 : -0.14;
				const [x, z] = [shoulder.x + g * 0.8 * long, shoulder.z + back * long];
				const along = new Vector3(g, 0, back).normalize();
				const to = {
					palm: new Vector3(x, ground(x, z) + 0.03, z),
					into: new Vector3(0, -1, 0),
					along,
				};
				const how = { aside: 90, curl: 0.4, along, firm: 0.7, low: 0 };
				laid(bones, arm(bones, built, side, to, how).turns, 1);
			});

		/** Up from all fours: one foot before them, then the other, and up from there. */
		const upright = (from: number, to: number): Key[] => {
			const at = (part: number) => mix(from, to, part);
			const up = key(to, stands, { legs: 0, arms: 0 });
			const hand = (bones: Bones, side: Side) =>
				handDown(
					bones,
					built,
					side,
					[(side === "left" ? 1 : -1) * 0.19, 0.27 * leg],
					ground,
					{ aside: 30 },
				);
			const fours = () =>
				as(
					{
						hips: { ahead: -knees - 0.02 },
						pitch: 74,
						bend: 4,
						head: -30,
						legs: { thigh: 2, shin: -90, out: 4, toes: 110 },
					},
					(bones) => each((side) => hand(bones, side)),
				);
			const steps = () =>
				as(
					{
						hips: { ahead: -knees + 0.06 },
						pitch: 44,
						bend: 20,
						head: -18,
						legs: {
							left: { thigh: 95, shin: -5, out: 8, toes: 0 },
							right: { thigh: -10, shin: -88, out: 4, toes: 76 },
						},
					},
					(bones) => {
						foot(bones, "left");
						knee(bones, "left");
						hand(bones, "right");
					},
				);
			const squats = () =>
				as(
					{
						hips: { ahead: -0.3 * leg, high: 0.68 * leg },
						pitch: 46,
						bend: 18,
						head: -20,
						legs: { thigh: 70, shin: -25, out: 6, toes: 0 },
					},
					(bones) => {
						each((side) => foot(bones, side));
						each((side) => knee(bones, side));
					},
				);
			return [
				key(at(0), fours, { arms: 0.02 }),
				key(at(0.36), steps, {
					legs: { left: 0.07, right: 0 },
					arms: { left: 0.06, right: 0 },
				}),
				key(at(0.66), squats, {
					legs: { left: 0, right: 0.05 },
					arms: { left: 0, right: 0.05 },
				}),
				up,
			];
		};
		/** A hand on the knee of the same side, to push themselves up from. */
		const knee = (bones: Bones, side: Side) => {
			const g = side === "left" ? 1 : -1;
			const at = bones.at(`${side}_knee`).lerp(bones.at(`${side}_leg`), 0.12);
			const along = new Vector3(-g * 0.35, -0.35, 1).normalize();
			const to = {
				palm: at.add(new Vector3(0, 0.075, -0.01)),
				into: new Vector3(0, -1, -0.15).normalize(),
				along,
			};
			const how = { aside: 60, curl: 0.45, along, firm: 0.9 };
			laid(bones, arm(bones, built, side, to, how).turns, 1);
		};
		/** Up on their hands from where they lie; what of these is on the ground goes back a little under them. */
		const pushes = (lies: Bones) => {
			const { x, z } = middle(lies);
			return as(
				{
					hips: { ahead: mix(z, -knees, 0.5), aside: x / 2 },
					pitch: 66,
					bend: -4,
					head: -30,
					legs: { thigh: -34, shin: -90, out: 6, toes: 140 },
				},
				(bones) =>
					each((side, g) => {
						const at = [
							x / 2 + g * 0.2,
							mix(palm(lies, side).z, 0.27 * leg, 0.6),
						] as const;
						handDown(bones, built, side, at, ground, { aside: 40 });
					}),
			);
		};
		/** From their back until they sit on the ground. */
		const sitsUp = (lies: Key, over: number): Key[] => {
			const sits = key(over, () => down(), { legs: 0, arms: 0.02 });
			const half = () =>
				as(
					{
						hips: { ahead: mix(middle(lies.pose).z, middle(sits.pose).z, 0.4) },
						pitch: -56,
						bend: 34,
						head: 16,
						legs: {
							left: { thigh: 104, shin: 36, out: 6, toes: -6 },
							right: { thigh: 96, shin: 56, out: 6, toes: -14 },
						},
					},
					(bones) => {
						const z = Math.min(
							shoulders(bones).z - 0.02,
							middle(bones).z - 0.2,
						);
						const how = { aside: 20, fingers: -60, low: 0 };
						each((side, g) =>
							handDown(bones, built, side, [g * 0.36, z], ground, how),
						);
					},
				);
			return [lies, key(0.55 * over, half, { legs: 0, arms: 0.03 }), sits];
		};
		/** On their back, as whoever has fallen so, but with their hands on their belly; it goes up and down. */
		const sleeps = (was: Rises["was"], since = 0) => {
			const startle = { how: "flat", since: QUIET, long: QUIET } as const;
			const bones = seenFrom(built, self({ ...was, startle }), root);
			const breath = 0.006 * Math.sin((2 * Math.PI * since) / BREATH);
			const { rig, joints, front } = built;
			const skin = bent(front.at, front, moved(rig, joints, bones.stance()));
			const middle = bones.at("spine_2").lerp(bones.at("spine_1"), 0.4);
			each((side, g) => {
				const [x, z] = [
					middle.x + g * 0.05,
					middle.z + (side === "left" ? 0.035 : -0.045),
				];
				let high = middle.y + 0.08;
				for (let i = 0; i < skin.length; i += 3)
					if (Math.hypot(skin[i]! - x, skin[i + 2]! - z) < 0.06)
						high = Math.max(high, skin[i + 1]!);
				const to = {
					palm: new Vector3(x, high + 0.008 + breath, z),
					into: new Vector3(-g * 0.12, -1, 0).normalize(),
				};
				const along = new Vector3(-g, 0, 0.35).normalize();
				const how = { aside: 62, curl: 0.3, along, firm: 0.85, low: 0 };
				laid(bones, arm(bones, built, side, to, how).turns, 1);
			});
			return bones;
		};
		/** To the ground as they would get up from it, and onto their back there: backwards from that. */
		const liesDown = (
			was: Rises["was"],
			since: number,
			long: number,
		): Bones => {
			const sits = long - LAYS;
			if (since >= long) return sleeps(was, since - long);
			if (since <= sits) return down(sits - since, sits);
			const keys = sitsUp(
				key(0, () => sleeps(was)),
				LAYS,
			);
			return cleared(built, keys, long - since, ground);
		};
		const rises = ({ how, long, was }: Rises): Key[] => {
			const lies = key(0, () => {
				if (how === "asleep") return sleeps(was);
				const startle = { how, since: QUIET, long: QUIET };
				return seenFrom(built, self({ ...was, startle }), root);
			});
			if (how === "prone")
				return [
					lies,
					key(0.2 * long, () => pushes(lies.pose), { arms: 0.02 }),
					...upright(0.38 * long, long),
				];
			if (!was.sits) return sitsUp(lies, SITTING * long);
			// Off the chair over one side, and round onto their hands.
			const side = key(0.2 * long, () => {
				const { x, z } = middle(lies.pose);
				return as(
					{
						hips: { ahead: mix(z, -knees, 0.3), aside: 0.46 * x },
						pitch: 88,
						roll: (Math.sign(x) || 1) * 88,
						bend: 16,
						head: 10,
						legs: { thigh: -6, shin: -96, out: 2, toes: 130 },
					},
					(bones) => {
						// (Both arms go before them, the one that is under them along the ground.)
						const way = -(Math.sign(x) || 1);
						each((hand, g) => {
							const from = bones.at(`${hand}_arm`);
							const [far, on] = g === way ? [0.5, 0.2] : [0.3, 0.62];
							const at = [
								from.x + way * far * long,
								from.z + on * long,
							] as const;
							const how = { aside: 0, low: 0, fingers: -g * way * 60 };
							handDown(bones, built, hand, at, ground, how);
						});
					},
				);
			});
			return [
				lies,
				side,
				key(0.4 * long, () => pushes(side.pose), { arms: 0.03 }),
				...upright(0.54 * long, long),
			];
		};
		return { down, pitches, slips, slides, topples, rises, liesDown };
	}

	return (now: PersonNow, self: Self, around: Around): Acted | undefined => {
		const { startle, rises, sits } = now;
		const over = startle?.how === "flat" && sits;
		const falls = over || startle?.how === "slip" || startle?.how === "prone";
		if (!rises && !falls && !startle?.was) return undefined;
		const { root } = self({});
		const ground = groundOn(root, around);
		const goes = posing(self, ground, root);
		const done = (bones: Bones): Acted => ({
			stance: bones.stance(),
			root,
			down: { left: false, right: false },
			bones,
		});
		if (over)
			return done(
				goes.topples(sits, around.prop(sits.on).topples!, startle.since),
			);
		if (startle?.how === "asleep")
			return done(goes.liesDown(startle.was!, startle.since, startle.long));
		const { since, long } = (rises ?? startle)!;
		const keys = rises
			? goes.rises(rises)
			: startle!.was
				? goes.slides(startle!.was)
				: startle!.how === "prone"
					? goes.pitches()
					: goes.slips();
		const last = keys.at(-1)!;
		if (since < last.at) return done(cleared(built, keys, since, ground));
		if (startle?.how === "prone") return done(last.pose);
		// (They sit on the ground by now; from there on it is as whoever has only sat down there gets up.)
		const begins = startle && "rises" in startle ? startle.rises : last.at;
		return done(goes.down(Math.max(0, since - begins), long - begins));
	};
}
