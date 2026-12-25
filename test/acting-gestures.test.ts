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
		// (Whoever throws up their arms does it with a swing.)
		expect(most.hand).toBeLessThan(how === "cheer" ? 0.045 : 0.03);
		expect(most.head).toBeLessThan(0.02);
		expect(most.hips).toBeLessThan(0.01);
		// (Feet that stamp come down hard, but not through the ground.)
		expect(most.foot).toBeLessThan(how === "stamp" ? 0.045 : 0.0005);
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
