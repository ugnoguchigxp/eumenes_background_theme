/** What goes into a pocket and out of it, as hands do it: also what somebody else has just given them. */
import { expect, test } from "bun:test";
import { Quaternion } from "three";
import { asked, placed } from "./acting.fixture";
import { extremes, PICTURE, played } from "./acting-two.fixture";

const pairs = [
	[extremes.tall, asked[2]!],
	[extremes.child, asked[4]!],
	[asked[9]!, extremes.old],
] as [Record<string, unknown>, Record<string, unknown>][];
/** Metres and degrees that a hand goes from one picture to the next at the most. */
const MOST = { goes: 0.09, turns: 34 };

test.each(["pen", "phone", "letter", "spoon"])(
	"%s goes away in the hand that has it, and comes out again, without a leap",
	(what) => {
		const worst = { goes: 0, turns: 0, who: "" };
		for (const [i, pair] of pairs.entries())
			for (const given of [false, true]) {
				const s = played(
					pair,
					[
						...(given
							? [{ do: "give", who: "two", what, to: "one" } as const]
							: []),
						{ do: "use", who: "one", what, how: "put-away" },
						{ do: "use", who: "one", what, how: "take-out" },
					],
					{ one: "here", two: "beside", [what]: given ? "two" : "one" },
				);
				const from = s.events.find(
					({ id }) => id === (given ? "e1" : "e0"),
				)!.from;
				let last: { at: number[]; turn: Quaternion }[] | undefined;
				for (let t = from; t < s.seconds; t += PICTURE) {
					const { acted } = s.at("one", t);
					const body = placed(s.cast.one, acted);
					const hands = (["left_hand", "right_hand"] as const).map((name) => ({
						at: body.joint(name).toArray(),
						turn: acted.bones.turn(name).clone(),
					}));
					for (const [k, { at, turn }] of hands.entries()) {
						if (!last) break;
						const goes = Math.hypot(
							...at.map((it, axis) => it - last![k]!.at[axis]!),
						);
						const turns = (turn.angleTo(last[k]!.turn) * 180) / Math.PI;
						if (goes > worst.goes) worst.goes = goes;
						if (turns > worst.turns) {
							worst.turns = turns;
							worst.who = `${i} ${given ? "given" : "own"} ${k ? "right" : "left"} at ${(t - from).toFixed(2)}`;
						}
					}
					last = hands;
				}
			}
		if (process.env.ACTING) console.log(what, worst);
		expect(worst.goes).toBeLessThan(MOST.goes);
		expect(worst.turns).toBeLessThan(MOST.turns);
	},
	60_000,
);
