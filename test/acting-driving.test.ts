/** Whoever drives, as bodies do it: a hand is on the wheel all the while, and what the road does to them has no leap. */
import { expect, test } from "bun:test";
import { Matrix4, Vector3 } from "three";
import { drawnNear } from "../src/play/driving";
import { cockpitStages } from "../src/stages/rooms/cockpit-plan";
import { asked, palmOf, placed } from "./acting.fixture";
import { extremes, middleOf, PICTURE, played } from "./acting-two.fixture";

const SIDES = ["left", "right"] as const;
const who = { ...extremes, some: asked[9]!, other: asked[4]! };
/** Metres that a palm may be off the rim and still have hold of it. */
const HOLDS = 0.035;

type Name = keyof typeof who;
/** Before a wheel on a flat floor, and before the yoke of a cockpit. */
const seats = {
	wheel: {
		on: "drivingseat",
		at: { one: "there", two: "here", drivingseat: "there" },
	},
	yoke: {
		on: "captains-seat",
		at: { one: "captain", two: "first-officer" },
		floor: cockpitStages.cockpit,
	},
} as const;
test.each([
	...(Object.keys(who) as Name[]).map((name) => [name, "wheel"] as const),
	...(Object.keys(extremes) as Name[]).map((name) => [name, "yoke"] as const),
])(
	"%s drives, waves and tells of it: one hand at least stays on the %s",
	(name, kind) => {
		const { on, at, ...where } = seats[kind];
		const s = played(
			[who[name], asked[2]!],
			[
				{ do: "sit", who: "one", on },
				{ do: "use", who: "one", what: on, how: "drive" },
				{ do: "gesture", who: "one", how: "wave", to: "two" },
				{ do: "gesture", who: "one", how: "laugh" },
				{ do: "wait", long: "long" },
			],
			at,
			where,
		);
		const { steers, lies } = s.there[on]!;
		const palms = SIDES.map((side) => palmOf(s.cast.one, side));
		const drive = s.events.find(({ id }) => id === "e1")!;
		const off = { both: 0, held: 0, leap: 0 };
		let last: Vector3[] | undefined;
		// (Once they have it near and have driven off, until the scene is over.)
		for (let second = drive.to; second < s.seconds; second += PICTURE) {
			const { now, acted } = s.at("one", second);
			const { wheel, back } = now.sits!;
			const body = placed(s.cast.one, acted);
			const place = acted.root
				.clone()
				.multiply(
					new Matrix4().makeRotationY(Math.PI).setPosition(0, lies, -back),
				);
			const grips = steers!.grips(drawnNear(wheel!.near), wheel!.road!.wheel);
			const hands = palms.map((palm) => middleOf(body.shape(palm)));
			const far = hands.map((palm, i) =>
				palm.distanceTo(
					new Vector3(...grips[SIDES[i]!].palm).applyMatrix4(place),
				),
			);
			off.held = Math.max(off.held, Math.min(...far));
			off.both = Math.max(off.both, ...far);
			for (const [i, hand] of hands.entries())
				if (last) off.leap = Math.max(off.leap, hand.distanceTo(last[i]!));
			last = hands;
		}
		if (process.env.ACTING) console.log(name, kind, off);
		expect(off.held).toBeLessThan(HOLDS);
		// The other does wave.
		expect(off.both).toBeGreaterThan(0.2);
		expect(off.leap).toBeLessThan(0.06);
	},
);
