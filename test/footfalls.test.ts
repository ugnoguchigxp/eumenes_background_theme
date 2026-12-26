/** What is heard of steps goes by the feet that are seen. */
import { expect, test } from "bun:test";
import { join } from "node:path";
import { readModel } from "../scripts/people/model";
import { footfallsOf } from "../scripts/play/acting/footfalls";
import { asked, both, groundAt, player } from "./acting.fixture";

const file = join(import.meta.dir, "../scripts/people/people.bin");
const footfalls = footfallsOf(readModel(await Bun.file(file).bytes()));
/** Seconds: a foot is off the ground for longer than one, and comes down within the other of when it is heard. */
const [COARSE, NEAR] = [0.06, 0.005];

test.each([asked[0]!, asked[20]!, asked[23]!])(
	"every foot that is seen to come down is heard then, and nothing else is: %j",
	(who) => {
		const one = player(who);
		const wayAt = (second: number) => one.scene(second).now.walk?.way;
		const walk = one.table.events.find(({ from }) => wayAt(from + 0.05))!;
		const heard = footfalls(who)(wayAt(walk.from + 0.05)!, groundAt).filter(
			({ stood }) => !stood,
		);
		/** Which feet are down at the second time and were not at the first. */
		const comes = (from: number, to: number) => {
			const [was, is] = [one.at(from).down, one.at(to).down];
			return both.filter((side) => is[side] && !was[side]);
		};
		for (const { second } of heard)
			expect(comes(second - NEAR, second + NEAR)).toHaveLength(1);
		let seen = 0;
		for (let t = walk.from; t < walk.to; t += COARSE)
			seen += comes(t, t + COARSE).length;
		expect(heard.length).toBe(seen);
		expect(seen).toBeGreaterThan(3);
	},
);
