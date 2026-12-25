/**
 * Somebody works what is built into a stage, pours, and gets things from beside them and from across a table, however
 * they are built: in the kitchen (../src/stages/kitchen/plan.ts), in numbers alone.
 */
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import type { Hold } from "../src/player";
import { followed } from "../src/props/made";
import { kitchen } from "../src/stages/kitchen/plan";
import { asked, palmOf, placed } from "./acting.fixture";
import {
	extremes,
	middleOf,
	offGrip,
	PICTURE,
	played,
	type Scene2,
} from "./acting-two.fixture";

const SIDES = ["left", "right"] as const;
type Side = (typeof SIDES)[number];
/** Twenty of differing builds, by fives: all of them at once take a slow machine too long for one test. */
const twenty = [...Object.values(extremes), ...asked.slice(0, 16)];
const fives = [0, 5, 10, 15] as const;
const five = (from: number) =>
	twenty.slice(from, from + 5).map((who, i) => [from + i, who] as const);
const floor = { floor: kitchen };
const useOf = (s: Scene2, id: "one" | "two" = "one") =>
	s.moves
		.get(id)!
		.moves.flatMap((it) => (it.act === "use" ? [it] : []))
		.at(-1)!;
function* pictures(from: number, to: number) {
	for (let second = from; second < to; second += PICTURE) yield second;
}

/** What is done to it, from where, how it is before, and the part of the time in which a hand is on it. */
const works = [
	["tap", "turn-on", "sink", "off", [0.42, 0.56]],
	["tap", "turn-off", "sink", "on", [0.42, 0.56]],
	["fire", "turn-on", "cooker", "off", [0.42, 0.56]],
	["light", "turn-on", "door", "off", [0.42, 0.56]],
	["icebox", "open", "by-the-fridge", "closed", [0.34, 0.6]],
	["icebox", "close", "by-the-fridge", "open", [0.28, 0.54]],
] as const;

/** Metres that the nearest hand is from where it has to be on a thing that is worked. */
function offWorks(
	s: Scene2,
	palms: Record<Side, ReturnType<typeof palmOf>>,
	second: number,
) {
	const { now, acted, around } = s.at("one", second);
	const { what, how, much } = now.use!;
	const shuts = how === "close";
	// (A hand goes with a door for a part of the way only.)
	const goes = shuts
		? 1 - followed(1 - much!)
		: how === "open"
			? followed(much!)
			: much!;
	const grip = s.there[what]!.works!(goes, shuts);
	const back = around.lying(what, useOf(s).lies!).invert();
	const body = placed(s.cast.one, acted);
	return Math.min(
		...SIDES.map((side) => {
			let at = new Vector3();
			if (grip.tips) {
				const [before, last] = [2, 3].map((k) =>
					body.joint(`${side}_hand_index_${k}`),
				);
				at.copy(last!).addScaledVector(last!.clone().sub(before!), 0.95);
			} else at = middleOf(body.shape(palms[side]));
			at.applyMatrix4(back).sub(new Vector3(...grip.palm));
			if (grip.about === undefined) return at.length();
			// (A bar may be had from any side.)
			const half = grip.about / 2;
			at.addScaledVector(new Vector3(...grip.into), -half);
			return Math.abs(at.length() - half);
		}),
	);
}

test.each(works.flatMap((it) => fives.map((from) => [...it, from] as const)))(
	"%s: %s from the %s; a hand is on it as it goes, and no wrist leaps",
	(what, how, at, are, [first, last], from) => {
		const found: string[] = [];
		for (const [i, who] of five(from)) {
			const s = played(
				[who, extremes.old],
				[{ do: "use", who: "one", what, how }],
				{ one: at, two: "dining-end" },
				{ ...floor, are: { [what]: are } },
			);
			const { from, to } = useOf(s);
			const palms = {
				left: palmOf(s.cast.one, "left"),
				right: palmOf(s.cast.one, "right"),
			};
			let off = 0;
			let leap = 0;
			let before: Vector3[] | undefined;
			for (const second of pictures(from, to)) {
				const part = (second - from) / (to - from);
				if (part > first && part < last)
					off = Math.max(off, offWorks(s, palms, second));
				const body = placed(s.cast.one, s.at("one", second).acted);
				const wrists = SIDES.map((side) => body.joint(`${side}_hand`));
				for (const [k, wrist] of wrists.entries())
					if (before) leap = Math.max(leap, wrist.distanceTo(before[k]!));
				before = wrists;
			}
			if (!(off < 0.01)) found.push(`${i}: ${off} off`);
			if (!(leap < 0.12)) found.push(`${i}: a wrist goes ${leap}`);
			const now = s.scene(to).all.things.get(what)!;
			expect(now.much ?? 0).toBe(how === "turn-on" || how === "open" ? 1 : 0);
		}
		expect(found).toEqual([]);
	},
);

/** Where one stands who pours, what the cup is on, and whether they got the kettle from somebody, and have it in their left hand. */
const pours = [
	["dining", "table-middle", false],
	["dining-end", "table-corner", false],
	["sink", "counter-left", false],
	["cooker", "counter-right", false],
	["dining-beside", "table-middle", true],
] as const;
test.each(pours.flatMap((it) => fives.map((from) => [...it, from] as const)))(
	"what is poured at the %s falls into the cup on the %s",
	(at, on, got, from) => {
		const found: string[] = [];
		for (const [i, who] of five(from)) {
			const own = got ? "two" : "one";
			const s = played(
				got ? [extremes.old, who] : [who, extremes.old],
				[
					{ do: "pickUp", who: "one", what: "kettle" },
					...(got
						? [{ do: "give", who: "one", what: "kettle", to: "two" }]
						: []),
					{ do: "use", who: own, what: "kettle", how: "pour", on: "mug" },
				],
				got
					? { one: "dining", two: at, kettle: "dining", mug: on }
					: { one: at, two: "door", kettle: at, mug: on },
				floor,
			);
			const { from, to, lies } = useOf(s, own);
			const side = got ? "left" : "right";
			const palm = palmOf(s.cast[own], side);
			const { kettle, mug } = s.there;
			const { size } = { size: mug!.bulks(0)[0]!.round };
			for (const second of pictures(from, to)) {
				const { acted, around } = s.at(own, second);
				const body = placed(s.cast[own], acted);
				const off = offGrip(
					kettle!.grips,
					got,
					side,
					middleOf(body.shape(palm)),
					acted.holds!,
				)!;
				if (!(off < 0.01)) found.push(`${i}: a palm is ${off} off`);
				const foot = new Vector3(0, -kettle!.lies, 0);
				foot.applyMatrix4(acted.holds!);
				const part = (second - from) / (to - from);
				// (While something runs, and a little before and after.)
				if (part < 0.38 || part > 0.7) continue;
				const mouth = new Vector3(...kettle!.uses!.pour!.at);
				mouth.applyMatrix4(acted.holds!);
				const brim = new Vector3(0, mug!.fills!.brim, 0);
				brim.applyMatrix4(around.lying("mug", lies!));
				const aside = Math.hypot(mouth.x - brim.x, mouth.z - brim.z);
				if (!(aside < size)) found.push(`${i}: it runs ${aside} beside it`);
				if (!(mouth.y > brim.y + 0.015 && mouth.y < brim.y + 0.07))
					found.push(`${i}: from ${mouth.y - brim.y} over it`);
			}
			expect(s.scene(to).all.things.get("mug")!.much).toBe(1);
		}
		expect([...new Set(found)]).toEqual([]);
	},
);

/** Palms on what they pick up or put down, with the hand that has it. */
function offHand(s: Scene2, what: string, act: "pickUp" | "putDown") {
	const move = s.moves.get("one")!.moves.find((it) => it.act === act)!;
	const { grips } = s.there[what]! as { grips: Hold };
	const side = "right";
	const palm = palmOf(s.cast.one, side);
	let most = 0;
	for (const second of pictures(move.from, move.to)) {
		const { now, acted } = s.at("one", second);
		if (!acted.holds) continue;
		const { how, grasp } = now.lift!;
		if (act === "pickUp" ? how < grasp : how > grasp) continue;
		const at = middleOf(placed(s.cast.one, acted).shape(palm));
		most = Math.max(most, offGrip(grips, false, side, at, acted.holds)!);
	}
	return most;
}
test.each(fives)(
	"a cup is got from beside them, and put down there, from the one %i on",
	(from) => {
		const found: string[] = [];
		for (const [i, who] of five(from))
			for (const [at, places] of [
				["dining", ["table-middle", "table-corner"]],
				["dining-end", ["table-corner", "dining-end"]],
				["dining-beside", ["dining-beside", "table-middle"]],
				["sink", ["counter-left", "sink"]],
				["cooker", ["cooker", "counter-right"]],
			] as const) {
				const s = played(
					[who, extremes.old],
					[
						{ do: "pickUp", who: "one", what: "mug" },
						{ do: "putDown", who: "one", what: "mug", at: places[1] },
					],
					{ one: at, two: "door", mug: places[0] },
					floor,
				);
				for (const act of ["pickUp", "putDown"] as const) {
					const off = offHand(s, "mug", act);
					if (!(off < 0.01)) found.push(`${i} ${at} ${act}: ${off}`);
				}
				const lies = s.scene(s.seconds).all.things.get("mug")!;
				const { at: spot } = kitchen.places![places[1]] ?? {
					at: kitchen.marks[places[1]]!.spot,
				};
				expect(lies.at).toEqual(spot);
			}
		expect(found).toEqual([]);
	},
);

test("with something in the one hand, one turns the tap with the other", () => {
	const s = played(
		[extremes.old, extremes.tall],
		[
			{ do: "pickUp", who: "one", what: "mug" },
			{ do: "use", who: "one", what: "tap", how: "turn-on" },
		],
		{ one: "sink", two: "dining-end", mug: "sink" },
		floor,
	);
	const { from, to } = useOf(s);
	const palms = {
		left: palmOf(s.cast.one, "left"),
		right: palmOf(s.cast.one, "right"),
	};
	expect(offWorks(s, palms, from + 0.5 * (to - from))).toBeLessThan(0.01);
	const { now, acted } = s.at("one", from + 0.5 * (to - from));
	expect(now.holds).toBe("mug");
	const at = middleOf(placed(s.cast.one, acted).shape(palms.right));
	expect(
		offGrip(s.there.mug!.grips, false, "right", at, acted.holds!)!,
	).toBeLessThan(0.01);
});
