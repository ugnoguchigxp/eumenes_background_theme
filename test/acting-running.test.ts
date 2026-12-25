/** Whoever runs leaves the ground between two steps, and whoever keeps low does so all the way: no foot slides, and nothing leaps. */
import { expect, test } from "bun:test";
import type { Vector3 } from "three";
import { registered } from "../scripts/play/registered";
import { both, FRAME, placed, soleOf } from "./acting.fixture";
import { extremes, played } from "./acting-two.fixture";

const people = {
	young: { seed: 9 },
	kimono: { seed: 12, sex: -1, age: 72, wear: { top: "apronKimono" } },

	tall: extremes.tall,
	child: extremes.child,
};
/** (A run takes some way to be one.) */
const goes = (
	who: Record<string, unknown>,
	pace?: string,
	to = "glasshouse",
) => {
	const scene = played(
		[who, { seed: 3 }],
		[{ do: "walk", who: "one", to, ...(pace && { pace }) }],
		{ one: "square", two: "tower" },
		{ floor: registered.stages["stone-square"]! },
	);
	const one = scene.cast.one;
	const { from, to: until } = scene.events[0]!;
	return { ...scene, one, from, to: until };
};
const JOINTS = [
	"head",
	"hips",
	...both.flatMap((it) => [`${it}_hand`, `${it}_foot`]),
];
/** Every picture of the way: how far a foot slides that is down, how deep one goes, how far a joint gets in one, and how high the head is. */
function seen(who: Record<string, unknown>, pace?: string) {
	const near = pace === "run" ? "glasshouse" : "meeting";
	const { at, one, from, to } = goes(who, pace, near);
	const soles = both.map((side) => soleOf(one, side));
	const worst = { slides: 0, sinks: 0, hand: 0, foot: 0, head: 0, hips: 0 };
	const heads: number[] = [];
	const joints = new Map<string, Vector3>();
	const last = new Map<string, Float32Array>();
	let flies = 0;
	for (let t = from; t < to; t += FRAME) {
		const { acted } = at("one", t);
		const body = placed(one, acted);
		for (const [i, side] of both.entries()) {
			const sole = body.shape(soles[i]!);
			const was = last.get(side);
			for (let k = 0; k < sole.length; k += 3) {
				worst.sinks = Math.max(worst.sinks, -sole[k + 1]!);
				if (!was || Math.max(was[k + 1]!, sole[k + 1]!) > 0.002) continue;
				const far = Math.hypot(sole[k]! - was[k]!, sole[k + 2]! - was[k + 2]!);
				worst.slides = Math.max(worst.slides, far);
			}
			if (acted.down[side]) last.set(side, sole.slice());
			else last.delete(side);
		}
		if (!acted.down.left && !acted.down.right) flies++;
		heads.push(body.joint("head").y);
		for (const joint of JOINTS) {
			const now = body.joint(joint);
			const part = joint.replace(/.*_/, "") as keyof typeof worst;
			const far = now.distanceTo(joints.get(joint) ?? now);
			worst[part] = Math.max(worst[part], far);
			joints.set(joint, now);
		}
	}
	const on = heads.slice(heads.length * 0.35, heads.length * 0.65);
	const low = on.map((it) => it / heads[0]!);
	return {
		...worst,
		flies: flies / heads.length,
		low: Math.min(...low),
		high: Math.max(...low),
	};
}

test.each(Object.keys(people) as (keyof typeof people)[])(
	"%s runs, and goes bent low, with no foot that slides",
	(name) => {
		const [walks, runs, creeps] = [undefined, "run", "crouch"].map((pace) =>
			seen(people[name], pace),
		) as [Seen, Seen, Seen];
		if (process.env.ACTING) console.log(name, walks, runs, creeps);
		for (const it of [runs, creeps]) {
			// (As a foot rolls off its toes a corner of the sole goes with it, by as much as when they walk.)
			expect(it.slides).toBeLessThan(0.025);
			expect(it.sinks).toBeLessThan(0.006);
		}
		expect(walks.flies + creeps.flies).toBe(0);
		expect(runs.flies).toBeGreaterThan(0.1);
		// (Eight metres a second is as fast as a hand or a foot goes of whoever runs so.)
		expect(Math.max(runs.hand, runs.foot)).toBeLessThan(8 * FRAME);
		expect(Math.max(runs.head, runs.hips)).toBeLessThan(4 * FRAME);
		expect(Math.max(creeps.hand, creeps.foot)).toBeLessThan(4 * FRAME);
		expect(Math.max(creeps.head, creeps.hips)).toBeLessThan(1.5 * FRAME);
		expect(runs.low).toBeGreaterThan(0.9);
		expect(creeps.high).toBeLessThan(0.86);
		expect(creeps.low).toBeGreaterThan(0.74);
	},
	60_000,
);
type Seen = ReturnType<typeof seen>;

test("over the square one runs in less than two thirds of the time, and takes half as long again bent low", () => {
	const [walks, runs, creeps] = [undefined, "run", "crouch"].map((pace) => {
		const { from, to } = goes(people.young, pace);
		return to - from;
	}) as [number, number, number];
	expect(runs).toBeLessThan(0.66 * walks);
	expect(creeps).toBeGreaterThan(1.4 * walks);
});

test("whoever begins to go or stands again so is neither lower nor elsewhere than as they stand", () => {
	for (const pace of ["run", "crouch"]) {
		const { at, one, from, to } = goes(people.young, pace);
		for (const [a, b] of [
			[from - 0.001, from + 0.001],
			[to - 0.001, to + 0.001],
		] as const) {
			const [was, is] = [a, b].map((t) => placed(one, at("one", t).acted));
			for (const joint of JOINTS)
				expect(is!.joint(joint).distanceTo(was!.joint(joint))).toBeLessThan(
					0.004,
				);
		}
	}
});
