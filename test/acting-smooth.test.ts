/** Whoever acts a scene (./acting.test.ts) does it without a leap. */
import { test } from "bun:test";
import { Vector3 } from "three";
import {
	asked,
	both,
	FRAME,
	largest,
	placed,
	player,
	talkative,
	times,
	walking,
} from "./acting.fixture";

const casts = {
	usual: () => walking(),
	slow: () => walking("slow"),
	fast: () => walking("fast"),
	"with much to say": () =>
		asked.flatMap((one, who) =>
			who % 5 === 3 || who > 19
				? [[who, player(one, talkative)] as ReturnType<typeof walking>[number]]
				: [],
		),
};

test.each(Object.entries(casts))(
	"nothing jumps from one picture to the next, whatever they go over to: %s",
	(does, cast) => {
		const [still, swings, things, heads] = [0, 0, 0, 0].map(largest);
		for (const [who, one] of cast()) {
			const quick = does === "fast" ? 1.25 : 1;
			let last:
				| { at: Vector3[]; own: Vector3[]; head: Vector3[]; holds?: Vector3 }
				| undefined;
			for (const second of times(one, FRAME)) {
				const acted = one.at(second);
				const { now } = one.scene(second);
				const body = placed(one, acted);
				const back = acted.root.clone().invert();
				const at = both.flatMap((side) => [
					body.joint(`${side}_hand`),
					body.joint(`${side}_foot`),
				]);
				// (While they walk it counts how the arms go beside the body, not how that goes on.)
				const own = at.map((it) => it.clone().applyMatrix4(back));
				const head = ["head", "left_eye"].map((name) =>
					body.joint(name).applyMatrix4(back),
				);
				for (const i of last ? head.keys() : [])
					heads!.put(head[i]!.distanceTo(last!.head[i]!), who, second);
				const holds =
					acted.holds &&
					now.holds &&
					new Vector3().setFromMatrixPosition(acted.holds);
				for (const i of last ? at.keys() : []) {
					const foot = i % 2 === 1;
					const far = (now.walk && !foot ? own : at)[i]!.distanceTo(
						(now.walk && !foot ? last!.own : last!.at)[i]!,
					);
					(now.walk ? swings! : still!).put(
						now.walk && foot ? far / 3 / quick : far,
						who,
						second,
					);
				}
				if (last?.holds && holds)
					// (It goes along with whoever walks.)
					things!.put(
						holds.distanceTo(last.holds) / (now.walk ? quick : 1),
						who,
						second,
					);
				last = { at, own, head, ...(holds && { holds }) };
			}
		}
		still!.below(0.03);
		// A foot that swings may go three times as far, and still not leap; and with whoever walks faster, faster.
		swings!.below(0.03);
		things!.below(0.035);
		// (Beside where they stand: somebody of two metres comes up from the ground in little more than a second.)
		heads!.below(0.035);
	},
	120_000,
);
