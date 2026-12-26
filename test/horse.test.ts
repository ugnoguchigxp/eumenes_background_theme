import { expect, test } from "bun:test";
import {
	type Bone,
	breeds,
	coats,
	createHorse,
	type Horse,
	manes,
	tacks,
} from "../src/algorithms/horse";
import {
	beatOf,
	gaits,
	type GaitName,
	type HorseAct,
	horseActs,
	type HorseHow,
	horseAt,
	landings,
	paced,
	pathOf,
	placeIn,
	type Pose,
	still,
	tapping,
	turnsIn,
	wayOn,
} from "../src/algorithms/horse/motion";
import {
	feet,
	type FootName,
	toeOf,
} from "../src/algorithms/horse/motion/stance";
import { add, type V } from "../src/algorithms/vector";

const kinds = Object.keys(breeds) as (keyof typeof breeds)[];
const usual = createHorse({}, 1);
const { high } = usual.measures;
const meshes = ({ skin, ears, eyes, lids, hair, ...it }: Horse) =>
	[skin, ears, eyes, lids, ...hair, it.leather, it.metal, it.cloth].filter(
		(mesh) => mesh !== undefined,
	);
/** Where the toe of a foot is in a pose. */
function toe(pose: Pose, foot: FootName): V {
	const fore = foot[1] === "F";
	const bone: Bone = `${fore ? "hoof" : "heel"}${foot[0] as "L" | "R"}`;
	const { at } = usual.bones.find(({ name }) => name === bone)!;
	return placeIn(
		usual.skeleton,
		pose,
		bone,
		add(at, toeOf(usual.skeleton, high, fore)),
	);
}
const far = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const doing = (act: HorseAct, second: number) =>
	horseAt(usual, { second, seed: 4, acts: [act] });

test("every breed is as high as it is, stands on the ground, and each corner of it hangs on its bones", () => {
	for (const breed of kinds) {
		const horse = createHorse({ breed, tack: "saddle" }, 3);
		expect(horse.measures.high).toBeCloseTo(breeds[breed].high, 5);
		for (const { position, index, joints, weights } of meshes(horse)) {
			const many = position.length / 3;
			expect(position.every(Number.isFinite)).toBe(true);
			expect(index.every((i) => i < many)).toBe(true);
			expect(joints.every((i) => i < horse.bones.length)).toBe(true);
			for (let i = 0; i < many; i++) {
				const four = weights.subarray(i * 4, i * 4 + 4);
				expect(four.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 3);
			}
		}
		const lowest = horse.skin.position.reduce(
			(least, y, i) => (i % 3 === 1 ? Math.min(least, y) : least),
			Infinity,
		);
		expect(Math.abs(lowest)).toBeLessThan(0.01);
	}
});

test("a foal is all legs, and a heavy horse is broader than a slight one", () => {
	const wide = ({ skin }: Horse) =>
		Math.max(...skin.position.filter((_, i) => i % 3 === 0));
	const [foal, slight, heavy] = [
		{ age: 0.3 },
		{ breed: "thoroughbred" as const },
		{ breed: "draft" as const },
	].map((asked) => createHorse(asked, 2));
	expect(foal!.measures.high).toBeLessThan(0.75 * high);
	expect(wide(heavy!) / heavy!.measures.high).toBeGreaterThan(
		1.15 * (wide(slight!) / slight!.measures.high),
	);
});

test("the same is asked, the same is built; another number paints another coat, on the same body", () => {
	const [a, b, c] = [5, 5, 6].map((seed) =>
		createHorse({ coat: "pinto" }, seed),
	);
	expect(a!.skin.extra.painted!.data).toEqual(b!.skin.extra.painted!.data);
	expect(a!.skin.extra.painted!.data).not.toEqual(c!.skin.extra.painted!.data);
	expect(a!.skin.position).toEqual(c!.skin.position);
});

test("every coat, mane and tack can be had, and what is no such thing is refused", () => {
	for (const coat of coats) {
		const { data } = createHorse({ coat }, 1, { fine: 0.85 }).skin.extra
			.painted!;
		expect(data.every((it) => it >= 0 && it <= 1)).toBe(true);
	}
	for (const mane of manes) createHorse({ mane }, 1, { fine: 0.85 });
	for (const tack of tacks) {
		const { leather } = createHorse({ tack }, 1, { fine: 0.85 });
		expect(leather !== undefined).toBe(tack !== "none");
	}
	expect(() => createHorse({ age: 40 }, 1)).toThrow(RangeError);
	expect(() => createHorse({ coat: "green" as never }, 1)).toThrow(RangeError);
	expect(() => createHorse({}, 0.5)).toThrow(RangeError);
});

test("as it goes, no foot slides while it is down, none is under the ground, and it ends standing square", () => {
	for (const gait of Object.keys(gaits) as GaitName[]) {
		const total = 9;
		const { seconds, gone } = paced(gait, total, high);
		expect(gone(0)).toBeCloseTo(0, 6);
		expect(gone(seconds)).toBeCloseTo(total, 4);
		const at = (t: number) =>
			horseAt(usual, {
				second: t,
				seed: 4,
				acts: [],
				going: { gait, gone: gone(t), total },
			});
		let slid = 0;
		for (const foot of feet) {
			let before: V | undefined;
			for (let t = 0; t <= seconds + 0.1; t += 1 / 60) {
				const [x, y, z] = toe(at(t), foot);
				const now: V = [x, y, z + gone(t)];
				expect(y).toBeGreaterThan(-0.012);
				if (before && y < 0.003 && before[1] < 0.003)
					slid = Math.max(slid, far(now, before));
				before = now;
			}
		}
		// (Between two pictures.)
		expect(slid).toBeLessThan(0.012);
		const rest = still(usual);
		for (const foot of feet)
			expect(far(toe(at(seconds), foot), toe(rest, foot))).toBeLessThan(0.02);
		const lands = landings({ gait, total }, high);
		expect(new Set(lands.map(({ foot }) => foot)).size).toBe(4);
	}
});

test("it strikes the ground as often as it is asked, each time when it is said, and its foot goes back unheard", () => {
	for (const times of [1, 6, 12]) {
		const { strikes, lasts } = tapping(times);
		expect(strikes).toHaveLength(times);
		for (let i = 1; i < times; i++)
			expect(strikes[i]! - strikes[i - 1]!).toBeCloseTo(beatOf(times), 6);
		const act: HorseAct = { how: "tap", from: 0, lasts, strikes };
		const high = (t: number) => toe(doing(act, t), "RF")[1];
		for (const [i, strike] of strikes.entries()) {
			expect(high(strike)).toBeLessThan(0.012);
			// (It is well off the ground before each.)
			if (i) expect(high(strike - beatOf(times) / 2)).toBeGreaterThan(0.06);
		}
		for (let t = strikes.at(-1)! + 0.05; t < lasts + 0.5; t += 0.05)
			expect(high(t)).toBeLessThan(0.045);
	}
});

test("whatever it does, it begins and ends as it stands, and nothing of it jumps", () => {
	for (const how of Object.keys(horseActs) as HorseHow[]) {
		const lasts = 3;
		const act: HorseAct = {
			how,
			from: 1,
			lasts,
			to: [0.5, 1.3, 1.6],
			...(["tap", "paw"].includes(how) && { strikes: [1.6, 2.2, 2.8] }),
		};
		const { at } = usual.bones.find(({ name }) => name === "head")!;
		const seen = (t: number) => {
			const pose = doing(act, t);
			return [
				placeIn(usual.skeleton, pose, "head", at),
				...feet.map((foot) => toe(pose, foot)),
			];
		};
		const without = (t: number) => {
			const pose = horseAt(usual, { second: t, seed: 4, acts: [] });
			return placeIn(usual.skeleton, pose, "head", at);
		};
		for (const t of [0.9, 1 + lasts + 1])
			expect(far(seen(t)[0]!, without(t))).toBeLessThan(0.03);
		let before = seen(0.9);
		for (let t = 0.9 + 1 / 60; t < lasts + 2; t += 1 / 60) {
			const now = seen(t);
			for (const [i, it] of now.entries()) {
				const moved = far(it, before[i]!);
				// (Metres in a sixtieth of a second: nothing of a horse that stands is quicker than seven a second.)
				if (moved > 0.12) throw new Error(`${how} at ${t}: ${moved}`);
			}
			before = now;
		}
	}
});

test("its way from one place to another begins and ends as it is to stand, and never turns more tightly than it can", () => {
	const radius = turnsIn(high);
	for (const [x, z, yaw] of [
		[0, 5, 0],
		[3, 2, 1.2],
		[-1, -4, 3],
		[0.4, 0.3, -2],
	] as const) {
		const path = pathOf({ x: 0, z: 0, yaw: 0 }, { x, z, yaw }, radius);
		const on = wayOn(path);
		const end = on(path.total);
		expect(end.x).toBeCloseTo(x, 4);
		expect(end.z).toBeCloseTo(z, 4);
		expect(Math.cos(end.yaw - yaw)).toBeCloseTo(1, 6);
		for (let gone = 0; gone < path.total; gone += 0.05) {
			const [a, b] = [on(gone), on(gone + 0.05)];
			expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(0.05, 3);
			expect(Math.abs(b.yaw - a.yaw)).toBeLessThan(0.05 / radius + 1e-6);
		}
	}
	expect(() =>
		pathOf({ x: 0, z: 0, yaw: 0 }, { x: 1, z: 1, yaw: 0 }, 0),
	).toThrow(RangeError);
	// (Where it is already it does not go, and treads on nothing.)
	const here = pathOf({ x: 1, z: 2, yaw: 3 }, { x: 1, z: 2, yaw: 3 }, radius);
	expect(paced("walk", here.total, high).seconds).toBe(0);
	expect(landings({ gait: "walk", total: here.total }, high)).toEqual([]);
});
