/** People who keep their feet as the ground shakes: they totter where they stand, or are driven two steps back and hold out there. */
import { expect, test } from "bun:test";
import { registered } from "../scripts/play/registered";
import { CATCHES } from "../src/play/falling";
import { asked, both, FRAME, placed, soleOf } from "./acting.fixture";
import { extremes, played } from "./acting-two.fixture";

const people = {
	odd: { seed: 9 },
	even: { seed: 16 },
	kimono: { seed: 12, sex: -1, age: 72, wear: { top: "apronKimono" } },
	stout: asked[22]!,
	tall: extremes.tall,
	child: extremes.child,
};
type Name = keyof typeof people;
const names = Object.keys(people) as Name[];
type How = "totter" | "stagger";
type Ground = (x: number, z: number) => number;
const flat: Ground = () => 0;
/** Down to one side, and up behind them. */
const slope: Ground = (x, z) => 0.06 * x + 0.08 * z;
const goes = (how: How, name: Name, groundAt = flat) => {
	const scene = played(
		[people[name], { seed: 3 }],
		[{ do: "startle", who: "one", how }],
		{ one: "square", two: "tower" },
		{ floor: registered.stages["stone-square"]!, groundAt },
	);
	const { from, to } = scene.events[0]!;
	const { at, yaw } = scene.at("one", 0).now;
	const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
	return {
		...scene,
		from,
		to,
		/** Metres that a joint is to the left of where they stand, over the ground there and before it. */
		joint(t: number, name: string) {
			const { acted } = scene.at("one", t);
			const { x, y, z } = placed(scene.cast.one, acted).joint(name);
			const [a, b] = [x - at[0], z - at[1]];
			return { left: a * c - b * s, high: y, ahead: a * s + b * c };
		},
	};
};
const all = (["totter", "stagger"] as const).flatMap((how) =>
	names.flatMap((name) =>
		(["level", "slope"] as const).map((land) => [how, name, land] as const),
	),
);

test.each(all)(
	"a foot that is down stays there, on the ground: %s, %s, %s",
	(how, name, land) => {
		const groundAt = land === "slope" ? slope : flat;
		const { at, cast, from, to } = goes(how, name, groundAt);
		const worst = { slides: 0, off: 0, at: 0 };
		const soles = both.map((side) => soleOf(cast.one, side));
		let last: { corners: Float32Array[]; down: boolean[] } | undefined;
		for (let t = from; t < to + 0.2; t += FRAME) {
			const { acted } = at("one", t);
			const body = placed(cast.one, acted);
			const corners = soles.map((it) => body.shape(it));
			const down = both.map((side) => acted.down[side]);
			for (const [k, now] of corners.entries()) {
				if (!down[k]) continue;
				// (It may roll over its heel or its toes: then some part of it stays.)
				let [slides, off] = [Infinity, Infinity];
				for (let i = 0; i < now.length; i += 3) {
					const [x, y, z] = [now[i]!, now[i + 1]!, now[i + 2]!];
					off = Math.min(off, Math.abs(y - groundAt(x, z)));
					const was = last?.down[k] && last.corners[k]!;
					if (was)
						slides = Math.min(slides, Math.hypot(x - was[i]!, z - was[i + 2]!));
				}
				if (slides < Infinity && slides > worst.slides)
					Object.assign(worst, { slides, at: t - from });
				if (off > worst.off) Object.assign(worst, { off, at: t - from });
			}
			last = { corners, down };
		}
		expect(worst.slides < 0.002 && worst.off < 0.012 ? "" : worst).toBe("");
	},
);

test("whoever totters stays where they stand, and has a foot off the ground now and then, but never both", () => {
	for (const name of names) {
		const { at, from, to, joint } = goes("totter", name);
		const lifted = new Set<string>();
		let [left, right] = [0, 0];
		for (let t = from; t < to; t += 0.05) {
			const { down } = at("one", t).acted;
			const off = both.filter((side) => !down[side]);
			expect(off.length).toBeLessThan(2);
			for (const side of off) lifted.add(side);
			const hips = joint(t, "hips").left;
			[left, right] = [Math.max(left, hips), Math.min(right, hips)];
		}
		expect(lifted.size).toBeGreaterThan(0);
		expect(left - right).toBeGreaterThan(0.12);
		for (const side of both) {
			const [was, is] = [0, to].map((t) => joint(t, `${side}_foot`));
			expect(is!.left).toBeCloseTo(was!.left);
			expect(is!.ahead).toBeCloseTo(was!.ahead);
		}
	}
});

test("whoever staggers takes two steps back, holds out there with their feet apart and their hips low, and comes back", () => {
	for (const name of names) {
		const { at, cast, from, to, joint } = goes("stagger", name);
		const { eyes, wound } = cast.one.built;
		// How often a foot comes off the ground, and when.
		const leaves: { side: string; t: number }[] = [];
		let last = { left: true, right: true };
		for (let t = from; t < to; t += FRAME) {
			const { down } = at("one", t).acted;
			expect(down.left || down.right).toBe(true);
			for (const side of both)
				if (last[side] && !down[side]) leaves.push({ side, t: t - from });
			last = down;
		}
		expect(leaves).toHaveLength(4);
		const [one, two, three, four] = leaves.map(({ side }) => side);
		expect([two, three, four]).toEqual([
			one === "left" ? "right" : "left",
			two!,
			one!,
		]);
		expect(leaves[1]!.t).toBeLessThan(CATCHES);
		expect(leaves[2]!.t).toBeGreaterThan(CATCHES);
		const feet = (t: number) =>
			both.map((side) => joint(t, `${side}_foot`).ahead);
		const held = feet(from + CATCHES + 0.2);
		const stood = feet(0);
		const back = both.map((_, k) => (stood[k]! - held[k]!) / eyes);
		const short = wound ? 0.7 : 1;
		expect(Math.min(...back)).toBeGreaterThan(0.2 * short);
		expect(Math.max(...back)).toBeGreaterThan(0.5 * short);
		const hips = [0, from + CATCHES + 0.2].map((t) => joint(t, "hips").high);
		expect(hips[1]! / hips[0]!).toBeLessThan(0.9);
		for (const [k, ahead] of feet(to).entries())
			expect(ahead).toBeCloseTo(stood[k]!);
	}
});

test("what they hold in one hand they still hold, and stay on their feet with it", () => {
	const what = "mug";
	for (const how of ["totter", "stagger"] as const) {
		const { at, events, cast } = played(
			[people.odd, { seed: 3 }],
			[
				{ do: "pickUp", who: "one", what },
				{ do: "startle", who: "one", how },
			],
			{ one: "square", two: "tower", [what]: "square" },
			{ floor: registered.stages["stone-square"]! },
		);
		const { from, to } = events[1]!;
		for (let t = from; t < to; t += 0.1) {
			const { acted } = at("one", t);
			const { x, y, z } = placed(cast.one, acted).joint("right_hand");
			const [, , , , , , , , , , , , a, b, c] = acted.holds!.elements;
			expect(Math.hypot(a! - x, b! - y, c! - z)).toBeLessThan(0.25);
		}
	}
});

test.each(
	(["totter", "stagger"] as const).flatMap((how) =>
		names.map((name) => [how, name] as const),
	),
)("it begins and is over without a jump: %s, %s", (how, name) => {
	const { from, to, joint } = goes(how, name);
	for (const t of [from, to])
		for (const it of ["head", "neck", "left_hand", "right_hand"]) {
			const [a, b] = [joint(t - 1e-4, it), joint(t + 1e-4, it)];
			const far = Math.hypot(
				a.left - b.left,
				a.high - b.high,
				a.ahead - b.ahead,
			);
			expect(far, `${it} at ${t - from}`).toBeLessThan(5e-4);
		}
});
