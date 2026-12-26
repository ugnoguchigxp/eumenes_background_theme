/** What people do with their hands, their head and their back alone, as bodies do it: without a leap, and with no hand in what they wear. */
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { acting } from "../scripts/play/acting/act";
import { deepIn } from "../scripts/play/acting/trunk";
import { Bones } from "../scripts/play/acting/turns";
import type { PersonNow } from "../src/play";
import { GESTURES, type Gesture, gestures } from "../src/play/gestures";
import type { Around } from "../src/player";
import { asked, both, FRAME, palmOf, placed, player } from "./acting.fixture";

const people = asked.map((who) => player(who));
const acts = people.map(({ built }) => acting(built));
const around = {
	groundAt: () => 0,
	seen: () => new Vector3(0.7, 1, 3),
} as unknown as Around;
const now = (how: Gesture, since: number): PersonNow => ({
	at: [0, 0],
	yaw: 0,
	gesture: { how, to: "it", since, long: GESTURES[how].long },
});

/** Those that somebody does who stands. */
const upright = gestures.filter((how) => !GESTURES[how].seated);

/** Metres that each part of them goes from one frame to the next at the most. */
const MOST = { hand: 0.03, head: 0.02, hips: 0.01, foot: 0.0005 };
/** What goes faster in some: arms that are thrown up have a swing, a foot is set down hard, and a blow is one. */
const FASTER: Partial<Record<Gesture, Partial<typeof MOST>>> = {
	cheer: { hand: 0.045 },
	stretch: { hand: 0.045 },
	stamp: { foot: 0.045 },
	"one-foot": { foot: 0.045 },
	kneel: { foot: 0.03, hips: 0.022 },
	"square-up": { foot: 0.03 },
	block: { hand: 0.11, foot: 0.03, hips: 0.02, head: 0.06 },
	dodge: { hand: 0.08, foot: 0.05, hips: 0.045, head: 0.07 },
	punch: { hand: 0.17, foot: 0.04, hips: 0.02, head: 0.04 },
	kick: { hand: 0.08, foot: 0.12, hips: 0.03, head: 0.05 },
};

test.each(upright)(
	"nothing jumps: %s",
	(how) => {
		const most: Record<string, number> = { hand: 0, head: 0, foot: 0, hips: 0 };
		for (const who of [0, 5, 13, 20, 21]) {
			const one = people[who]!;
			const last = new Map<string, Vector3>();
			// (Before it and after it they stand as if there were nothing.)
			for (let t = -FRAME; t < GESTURES[how].long + 2 * FRAME; t += FRAME) {
				const does = t >= 0 && t < GESTURES[how].long;
				const { at, yaw, ...rest } = now(how, t);
				const it = does ? { at, yaw, ...rest } : { at, yaw };
				const body = placed(one, acts[who]!(it, 4 + t, around));
				const names = both.flatMap((it) => [`${it}_hand`, `${it}_foot`]);
				for (const name of [...names, "head", "hips"]) {
					const is = body.joint(name);
					const part = name.replace(/.*_/, "");
					if (last.has(name))
						most[part] = Math.max(most[part]!, is.distanceTo(last.get(name)!));
					last.set(name, is);
				}
			}
		}
		if (process.env.ACTING) console.log(how, most);
		const line = { ...MOST, ...FASTER[how] };
		const over = Object.entries(line).filter(
			([part, much]) => most[part]! >= much,
		);
		expect(over.map(([part]) => `${part}: ${most[part]}`)).toEqual([]);
	},
	60_000,
);

test.each(upright)(
	"no palm goes into what they wear: %s",
	(how) => {
		const worst = { much: -Infinity, who: "" };
		/** The same on the way there and back, which nobody sees for longer than a moment. */
		const way = { much: -Infinity, who: "" };
		for (const [who, one] of people.entries()) {
			const { built } = one;
			const palms = both.map((side) => palmOf(one, side));
			const stands = new Bones(built, built.idle.at(0));
			for (let t = 0.05; t < GESTURES[how].long; t += 0.11) {
				const acted = acts[who]!(now(how, t), 4 + t, around);
				const body = placed(one, acted);
				// (Their trunk is known as they stand upright: a hand is seen from there as from the breast that bends, or from the leg.)
				const back = acted.root.clone().invert();
				const seenFrom = (bone: string, place: Vector3) =>
					place
						.clone()
						.sub(acted.bones.at(bone))
						.applyQuaternion(
							stands.turn(bone).multiply(acted.bones.turn(bone).invert()),
						)
						.add(stands.at(bone));
				for (const palm of palms) {
					const at = body.shape(palm);
					for (let i = 0; i < at.length; i += 3) {
						const place = new Vector3().fromArray(at, i).applyMatrix4(back);
						const low = seenFrom("left_leg", place);
						const much = deepIn(
							built.trunk,
							how === "bow" && low.y < stands.at("hips").y
								? low
								: seenFrom("spine_2", place),
						);
						const most = t > 1.1 && t < GESTURES[how].long - 1.15 ? worst : way;
						if (much > most.much)
							Object.assign(most, { much, who: `${who} at ${t.toFixed(2)}` });
					}
				}
			}
		}
		if (process.env.ACTING) console.log(how, worst, way);
		expect(worst.much < 0.01 ? "" : `${worst.who}: ${worst.much}`).toBe("");
		expect(way.much < 0.03 ? "" : `${way.who}: ${way.much}`).toBe("");
	},
	60_000,
);
