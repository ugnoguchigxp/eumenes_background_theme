/** Who is asked for as several times as large goes, falls and looks as others do, only so much further. */
import { expect, test } from "bun:test";
import { join } from "node:path";
import { type Color, Vector3 } from "three";
import { skinOf } from "../scripts/people/paint";
import { readModel } from "../scripts/people/model";
import { bodiesOf, castOf, createActors } from "../scripts/play/acting";
import { footfallsOf } from "../scripts/play/acting/footfalls";
import { misasked } from "../scripts/play/asked";
import { registered } from "../scripts/play/registered";
import { check, type PersonNow, type Step } from "../src/play";
import type { Around } from "../src/player";
import { asked, player } from "./acting.fixture";

const file = join(import.meta.dir, "../scripts/people/people.bin");
const model = readModel(await Bun.file(file).bytes());
const [who, TIMES] = [asked[0]! as Readonly<Record<string, unknown>>, 3];
const giant = { ...who, times: TIMES };
// (What is painted on eyes and lips is of no matter here, and jsdom paints nothing.)
HTMLCanvasElement.prototype.getContext = (() =>
	new Proxy({}, { get: () => () => ({}), set: () => true })) as never;
const actors = createActors(model);

test("a giant is asked for by a number, and nobody is one unless they are", () => {
	expect(misasked(giant)).toEqual([]);
	expect(misasked({ ...who, times: 9 })).toHaveLength(1);
	expect(castOf(giant).times).toBe(TIMES);
	expect("times" in castOf(who)).toBeFalse();
});

test("a giant goes as many times as far, with as many steps", () => {
	const bodyOf = bodiesOf(model);
	const [small, tall] = [bodyOf(who), bodyOf(giant)];
	for (const name of ["speed", "reach", "front", "tall"] as const)
		expect(tall[name]! / small[name]!).toBeCloseTo(TIMES);
	const way = Array.from({ length: 61 }, (_, i): Step => {
		const pace = small.speed * Math.min(1, i / 8, (60 - i) / 8);
		return { when: i / 10, at: [0, 0], yaw: 0, gone: 0, pace };
	});
	for (const [i, step] of way.entries()) {
		const was = way[i - 1];
		if (was) step.gone = was.gone + (was.pace + step.pace) / 20;
		step.at = [0, step.gone];
	}
	const far = way.map((step) => ({
		...step,
		at: [step.at[0] * TIMES, step.at[1] * TIMES] as const,
		gone: step.gone * TIMES,
		pace: step.pace * TIMES,
	}));
	const footfalls = footfallsOf(model);
	const near = footfalls(who)(way, () => 0);
	const wide = footfalls(giant)(far, () => 0);
	expect(near.length).toBeGreaterThan(4);
	expect(wide.map(({ left }) => left)).toEqual(near.map(({ left }) => left));
	for (const [i, { second, at }] of wide.entries()) {
		expect(second).toBeCloseTo(near[i]!.second);
		expect(at[1]).toBeCloseTo(near[i]!.at[1] * TIMES);
	}
});

/** All that a person does once, alone: they go somewhere, fall on their back, get up, and lie down to sleep. */
const deeds = {
	first: 4,
	beats: [
		[{ do: "walk", to: "shallows" }],
		[{ do: "walk", to: "bank" }],
		[{ do: "startle", how: "flat" }],
		[{ do: "stand" }],
		[{ do: "startle", how: "down" }],
		[{ do: "walk", to: "washing-place" }],
	],
};
const pictures = 12;
/** The middle of the head at each picture, over the ground that they stand on; nothing is ever drawn between, and so nothing but `stand` places them. */
function headsOf(asked: typeof who) {
	const { scene, table } = player(asked, deeds);
	const one = actors.person(asked);
	const at = (second: number) => {
		const { now, around } = scene(second);
		one.stand(now, second, around);
		const head = new Vector3(...one.head().at);
		return head.setY(head.y - around.groundAt(...now.at));
	};
	return { one, at, scene, table, seconds: table.seconds };
}

test("a giant goes, falls and gets up as smoothly as others, and is as many times as high", () => {
	const [small, tall] = [headsOf(who), headsOf(giant)];
	const most = ({ at, seconds }: typeof small) => {
		let [far, high] = [0, 0];
		let was = at(0);
		for (let k = 1; k < seconds * pictures; k++) {
			const now = at(k / pictures);
			far = Math.max(far, now.distanceTo(was));
			high = Math.max(high, now.y);
			was = now;
		}
		return { far, high };
	};
	const [usual, large] = [most(small), most(tall)];
	expect(large.far).toBeLessThan(usual.far * TIMES * 1.1);
	expect(large.high / usual.high).toBeGreaterThan(TIMES * 0.9);
	// (The same second looks the same, whatever was drawn before it.)
	const later = 0.8 * tall.seconds;
	const asked = tall.at(later);
	tall.at(0.1);
	expect(tall.at(later).distanceTo(asked)).toBeLessThan(1e-6);
}, 60_000);

test("the way that a giant goes is planned once", () => {
	const { one, scene, table } = headsOf(giant);
	const walk = table.events.find(({ from }) => scene(from + 0.5).now.walk)!;
	let asked = 0;
	const at = (second: number) => {
		const { now, around } = scene(second);
		asked = 0;
		one.stand(now, second, {
			...around,
			groundAt(x, z) {
				asked++;
				return around.groundAt(x, z);
			},
		});
		return asked;
	};
	const first = at(walk.from + 0.5);
	expect(at(walk.from + 0.6)).toBeLessThan(first / 5);
});

test("a giant sits and gets up as others do where all is so much larger, and is known to the light by where they stand", () => {
	const around = {
		groundAt: () => 0,
		seen: () => new Vector3(0, 1, 9),
	} as unknown as Around;
	const headsAt = (asked: typeof who, times: number) => {
		const one = actors.person(asked);
		const of = (now: Partial<PersonNow>) => {
			one.stand({ at: [4, -3], yaw: 0, ...now }, 0, around);
			return new Vector3(...one.head().at).sub(new Vector3(4, 0, -3));
		};
		const sits = {
			on: "rock",
			kind: "edge",
			high: 0.45 * times,
			back: 0.3 * times,
			draws: 0,
			drawn: 0,
			how: 1,
		} as const;
		const was = { at: [4, -3 - 0.5 * times] as [number, number], yaw: 0.4 };
		const rises = { how: "flat", since: 0, long: 4, was } as const;
		return { one, heads: [of({}), of({ sits }), of({ rises })] };
	};
	const small = headsAt(who, 1);
	const { one, heads } = headsAt(giant, TIMES);
	for (const [i, head] of heads.entries())
		expect(head.distanceTo(small.heads[i]!.multiplyScalar(TIMES))).toBeLessThan(
			1e-4,
		);
	const place = new Vector3().setFromMatrixPosition(one.object.matrixWorld);
	expect(place.toArray()).toEqual([4, 0, -3]);
	expect(one.object.matrixWorld.getMaxScaleOnAxis()).toBeCloseTo(TIMES);
	const least = Math.min(...one.bulks().map(({ round }) => round));
	const usual = Math.min(...small.one.bulks().map(({ round }) => round));
	expect(least).toBeCloseTo(usual * TIMES);
});

test("what is made for people is not given to a giant", () => {
	const kinds = (deed: Record<string, unknown>, holds = "bank") =>
		check(
			{
				format: 2,
				title: "",
				seed: 1,
				cast: [
					{ id: "one", name: "", person: giant },
					{ id: "two", name: "", person: who },
				],
				props: [{ id: "peach", name: "", prop: "giant-peach" }],
				scenes: [
					{
						id: "s",
						title: "",
						stage: "river-bank",
						time: "day",
						begins: { at: { one: "bank", two: "washing-place", peach: holds } },
						beats: [{ id: "b", events: [{ id: "e", ...deed }] }],
					},
				],
			},
			registered,
		).faults.map(({ kind }) => kind);
	expect(kinds({ do: "pickUp", who: "one", what: "peach" })).toEqual([
		"isGiant",
	]);
	expect(
		kinds({ do: "give", who: "two", what: "peach", to: "one" }, "two"),
	).toEqual(["isGiant"]);
	expect(kinds({ do: "startle", who: "one", how: "down" })).toEqual([]);
	expect(kinds({ do: "gesture", who: "one", how: "wave", to: "two" })).toEqual(
		[],
	);
});

test("a colour is laid over the skin that leaves it as light as it was", () => {
	const light = ({ r, g, b }: Color) => 0.3 * r + 0.59 * g + 0.11 * b;
	const own = skinOf(0.3, 0);
	const blue = skinOf(0.3, 0, 1, 210);
	expect(skinOf(0.3, 0, 0, 210).equals(own)).toBeTrue();
	expect(light(blue)).toBeCloseTo(light(own));
	expect(own.r).toBeGreaterThan(own.b);
	expect(blue.b).toBeGreaterThan(blue.r);
});
