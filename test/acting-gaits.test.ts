/** Whoever is troubled walks with short steps and looks at the ground; whoever is angry swings their arms. */
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import type { Mood } from "../src/play";
import { asked, felt, FRAME, placed, player } from "./acting.fixture";

/** How somebody goes back to the washing place, with nothing in their hands, when they are at their pace. */
function goes(who: Record<string, unknown>, mood: Mood) {
	const one = player(who, felt(mood));
	const { from, to } = one.table.events.at(-1)!;
	const swings: number[] = [];
	const looks: number[] = [];
	const steps = { left: 0, right: 0 };
	const was = { left: true, right: true };
	for (let t = from; t < to; t += 2 * FRAME) {
		const acted = one.at(t);
		for (const side of ["left", "right"] as const) {
			if (acted.down[side] && !was[side]) steps[side]++;
			was[side] = acted.down[side];
		}
		const { walk } = one.scene(t).now;
		if (!walk || walk.pace < 0.9 * one.built.body.speed) continue;
		const body = placed(one, acted);
		const back = acted.root.clone().invert();
		swings.push(body.joint("left_hand").applyMatrix4(back).z);
		const head = acted.bones.turn("head");
		looks.push(new Vector3(0, 0, 1).applyQuaternion(head).y);
	}
	expect(swings.length).toBeGreaterThan(30);
	return {
		long: to - from,
		steps: steps.left + steps.right,
		swing: Math.max(...swings) - Math.min(...swings),
		down: -looks.reduce((sum, it) => sum + it, 0) / looks.length,
	};
}

test.each([2, 11, 20, 21, 23])("actor %i walks as they feel", (i) => {
	const [calm, troubled, angry] = (["calm", "troubled", "angry"] as const).map(
		(mood) => goes(asked[i]!, mood),
	) as [
		ReturnType<typeof goes>,
		ReturnType<typeof goes>,
		ReturnType<typeof goes>,
	];
	// (It takes them as long: only their steps are shorter.)
	expect(troubled.long).toBeCloseTo(calm.long, 5);
	expect(troubled.steps).toBeGreaterThan(calm.steps);
	expect(troubled.swing).toBeLessThan(0.75 * calm.swing);
	expect(troubled.down).toBeGreaterThan(calm.down + 0.1);
	expect(angry.swing).toBeGreaterThan(1.15 * calm.swing);
});
