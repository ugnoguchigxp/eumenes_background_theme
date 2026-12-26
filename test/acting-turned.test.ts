/** Gestures of whoever looks at somebody far to one side: no hand leaps, no elbow goes up over its shoulder, and no sleeve is wrung there. */
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { dresser } from "../scripts/people/dress";
import { moved } from "../scripts/people/rig";
import { acting } from "../scripts/play/acting/act";
import { builtOf } from "../scripts/play/acting/built";
import { castOf } from "../scripts/play/acting/index";
import { GESTURES, type Gesture, gestures } from "../src/play/gestures";
import type { PersonNow } from "../src/play";
import type { Around } from "../src/player";
import { FRAME } from "./acting.fixture";
import { model } from "./people.fixture";

const { rig, dress } = dresser(model);
const wear = { top: "shirtTucked", over: "none", bottom: "straight" };
const people = [
	{ seed: 7101, sex: 1, age: 30, body: { height: -0.45 }, wear },
	{ seed: 9, sex: 1, age: 46, body: { weight: 1.8 }, wear },
	{ seed: 12, sex: -1, age: 72 },
].map((asked) => {
	const dressed = dress(castOf(asked));
	const built = builtOf(rig, dressed);
	return { dressed, built, act: acting(built) };
});
const bone = (name: string) => rig.names.indexOf(name);
const sides = ["left", "right"] as const;
type One = (typeof people)[number];
type Bent = ReturnType<typeof moved>;

/** Metres that a hand goes from one frame to the next at the most; some have a swing. */
const FAST = 0.038;
const FASTER: Partial<Record<Gesture, number>> = {
	cheer: 0.05,
	stretch: 0.05,
	block: 0.12,
	dodge: 0.09,
	punch: 0.18,
	kick: 0.09,
};
/** Degrees that an upper arm is over level at the most, and percent of the cloth round a shoulder that is wrung to less than a third. */
const MOST = { up: 48, wrung: 5 };
/** Those that have both arms high over the head. */
const HIGH: Partial<Record<Gesture, typeof MOST>> = {
	stretch: { up: 91, wrung: 9 },
	cheer: { up: 75, wrung: 5 },
	// (A blow is over before anybody sees it.)
	block: { up: 48, wrung: 9 },
};

const placeOf = ({ dressed }: One, mats: Bent, name: string) =>
	new Vector3()
		.fromArray(dressed.made.joints, bone(name) * 3)
		.applyMatrix4(mats[bone(name)]!);
/** How much of the cloth that hangs on a shoulder has next to nothing left of its room, in percent: its bones are turned against each other there. */
function wrungOf({ dressed }: One, mats: Bent, side: string) {
	const near = new Set(
		[`${side}_shoulder`, `${side}_arm`, `${side}_arm_twist`, "spine_3"].map(
			bone,
		),
	);
	let [all, bad] = [0, 0];
	for (const { at, of, hold } of dressed.pieces) {
		if (!hold) continue;
		for (let v = 0; v < at.length / 3; v += 2) {
			let [own, most] = [0, 0];
			for (let k = v * 4; k < v * 4 + 4; k++)
				if (near.has(of[k]!)) {
					own += hold[k]!;
					most = Math.max(most, hold[k]!);
				}
			if (own < 200) continue;
			all++;
			if (most > 235) continue;
			const axes = [0, 1, 2].map((axis) => {
				const sum = new Vector3();
				for (let k = v * 4; k < v * 4 + 4; k++)
					if (hold[k])
						sum.addScaledVector(
							new Vector3().setFromMatrixColumn(mats[of[k]!]!, axis),
							hold[k]! / 255,
						);
				return sum;
			}) as [Vector3, Vector3, Vector3];
			if (axes[0].dot(axes[1].cross(axes[2])) < 0.35) bad++;
		}
	}
	return (100 * bad) / Math.max(1, all);
}

test.each(gestures.filter((how) => !GESTURES[how].seated))(
	"a head that is turned far spoils no arm: %s",
	(how) => {
		const { long } = GESTURES[how];
		const worst = { fast: 0, up: -90, wrung: 0 };
		const where = { fast: "", up: "", wrung: "" };
		const saw = (what: keyof typeof worst, much: number, at: string) => {
			if (much > worst[what]) [worst[what], where[what]] = [much, at];
		};
		for (const [i, one] of people.entries())
			for (const yaw of [-70, 0, 70]) {
				const round = (yaw * Math.PI) / 180;
				const seen = new Vector3(Math.sin(round), 0, Math.cos(round))
					.multiplyScalar(3)
					.setY(one.built.eyes);
				const around = {
					groundAt: () => 0,
					seen: () => seen.clone(),
				} as unknown as Around;
				const last = new Map<string, Vector3>();
				for (let n = 0; n * FRAME < long; n++) {
					const since = n * FRAME;
					const now: PersonNow = {
						at: [0, 0],
						yaw: 0,
						looks: { at: "it", how: 1 } as never,
						gesture: { how, since, long },
					};
					const { stance } = one.act(now, 3 + since, around);
					const mats = moved(rig, one.dressed.made.joints, stance);
					const at = `${i} turned ${yaw} at ${since.toFixed(2)}`;
					for (const side of sides) {
						const hand = placeOf(one, mats, `${side}_hand`);
						const before = last.get(side);
						if (before) saw("fast", hand.distanceTo(before), at);
						last.set(side, hand);
						if (n % 9) continue;
						const [from, to] = ["arm", "elbow"].map((it) =>
							placeOf(one, mats, `${side}_${it}`),
						) as [Vector3, Vector3];
						const way = to.sub(from).normalize();
						saw("up", (Math.asin(way.y) * 180) / Math.PI, at);
						if (!(n % 18)) saw("wrung", wrungOf(one, mats, side), at);
					}
				}
			}
		if (process.env.ACTING) console.log(how, worst, where);
		const line = { fast: FASTER[how] ?? FAST, ...MOST, ...HIGH[how] };
		const over = (["fast", "up", "wrung"] as const).filter(
			(what) => worst[what] >= line[what],
		);
		expect(over.map((it) => `${it}: ${worst[it]} ${where[it]}`)).toEqual([]);
	},
	60_000,
);
