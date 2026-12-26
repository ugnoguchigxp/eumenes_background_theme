/** Somebody bends a bow, strings it and shoots, in either hand and however they are built: both hands are where the bow has them. */
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { bowAt, BOWS, DRAWS, LAYS, LOOSED, STRINGS } from "../src/play";
import { palmOf, placed } from "./acting.fixture";
import {
	extremes,
	type Id,
	middleOf,
	offGrip,
	PICTURE,
	played,
	things,
} from "./acting-two.fixture";

const SIDES = ["left", "right"] as const;
const { bow } = things;
const draws = bow.draws!;
/** The one shoots with the right hand on the bow, and the other, who gets it, with the left. */
const pairs = [
	[extremes.tall, extremes.short],
	[extremes.old, extremes.child],
	[{ seed: 23, sex: 1, age: 50, body: { weight: 3 } }, { seed: 9 }],
] as [Record<string, unknown>, Record<string, unknown>][];
const at = { one: "here", two: "beside", bow: "here" };
const passed = [
	{ do: "pickUp", who: "one", what: "bow" },
	{ do: "give", who: "one", what: "bow", to: "two" },
];
const use = (who: Id, how: string) => ({ do: "use", who, what: "bow", how });
/** Metres that a hand goes from one picture to the next, at the most: down from a jaw is a long way. */
const quickest = 0.072;

/** All that is done with it, and how the two are then. */
function doings(pair: (typeof pairs)[number]) {
	const shoots = played(
		pair,
		[passed[0]!, use("one", "shoot"), passed[1]!, use("two", "shoot")],
		at,
	);
	const strings = (["one", "two"] as const).map((who) =>
		played(
			pair,
			[
				passed[0]!,
				...(who === "two" ? [passed[1]!] : []),
				use(who, "bend"),
				use(who, "string"),
			],
			at,
			{ are: { bow: "unstrung" } },
		),
	);
	return [shoots, ...strings].flatMap((s) =>
		(["one", "two"] as const).flatMap((id) =>
			s.moves
				.get(id)!
				.moves.flatMap((it) =>
					it.act === "use" ? [{ ...it, id, s, how: it.how }] : [],
				),
		),
	);
}

test.each(pairs.map((pair, i) => [i, pair] as const))(
	"a hand is on its handle all the while, the other on what it bends or draws, and none leaps: the pair %i",
	(_, pair) => {
		const found: string[] = [];
		for (const { id, s, how, from, to } of doings(pair)) {
			const palms = SIDES.map((side) => palmOf(s.cast[id], side));
			let last: Vector3[] | undefined;
			let [off, leap, free] = [0, 0, 0];
			for (let second = from; second < to; second += PICTURE) {
				const { now, acted } = s.at(id, second);
				const body = placed(s.cast[id], acted);
				const middles = palms.map((it) => middleOf(body.shape(it)));
				const held = id === "one" ? 1 : 0;
				off = Math.max(
					off,
					offGrip(
						bow.grips,
						now.turned,
						SIDES[held]!,
						middles[held]!,
						acted.holds!,
					) ??
						offGrip(
							bow.grips,
							!now.turned,
							SIDES[held]!,
							middles[held]!,
							acted.holds!,
						)!,
				);
				const { since } = now.use!;
				const { pulled, gives } = bowAt(how as keyof typeof BOWS, since);
				const own = middles[1 - held]!;
				const on = (it: readonly number[]) =>
					own.distanceTo(new Vector3(...it).applyMatrix4(acted.holds!));
				if (how === "shoot" && since > LAYS[1] && since < LOOSED)
					free = Math.max(free, on(draws.string(pulled)) - 0.05);
				if (how !== "shoot" && since > 1.5 && since < BOWS.bend - 1.6)
					free = Math.max(free, on(draws.limb(now.use!.much! - gives).palm));
				const wrists = SIDES.map((side) => body.joint(`${side}_hand`));
				for (const [k, wrist] of wrists.entries())
					leap = Math.max(leap, last ? wrist.distanceTo(last[k]!) : 0);
				last = wrists;
			}
			if (!(off < 0.012)) found.push(`${id} ${how}: ${off} off its handle`);
			if (!(free < 0.045)) found.push(`${id} ${how}: ${free} off the other`);
			if (!(leap < quickest)) found.push(`${id} ${how}: a wrist goes ${leap}`);
		}
		expect(found).toEqual([]);
	},
);

test("drawn, its string is at their mouth, the arrow goes level to their side, and its lower end is over the ground", () => {
	const found: string[] = [];
	for (const pair of pairs)
		for (const { id, s, how, from } of doings(pair)) {
			const second = from + (how === "shoot" ? DRAWS[1] + 0.4 : STRINGS[0]);
			const { acted } = s.at(id, second);
			const place = acted.holds!;
			const to = (it: readonly [number, number, number]) =>
				new Vector3(...it).applyMatrix4(place);
			if (how === "shoot") {
				const [string, rest] = [to(draws.string(1)), to(draws.string(0))];
				const head = placed(s.cast[id], acted).joint("head");
				const off = string.distanceTo(head);
				if (!(off < 0.21)) found.push(`${id}: the string is ${off} off`);
				const way = rest.sub(string).normalize();
				const side = id === "one" ? -1 : 1;
				if (!(way.x * side > 0.9 && Math.abs(way.y) < 0.12))
					found.push(`${id}: it goes ${way.toArray()}`);
			} else {
				const limb = to(draws.limb(1).palm);
				const grip = bow.grips.right!;
				const low = to(grip.palm)
					.multiplyScalar(2.5)
					.addScaledVector(limb, -1.5);
				if (!(low.y > 0.02)) found.push(`${id}: its end is at ${low.y}`);
			}
		}
	expect(found).toEqual([]);
});

test("its string is as long however far it is drawn, and it is nearly straight without it", () => {
	const at = (much: number) => new Vector3(...draws.string(much));
	expect(at(1).distanceTo(at(0))).toBeGreaterThan(0.4);
	expect(bowAt("shoot", LOOSED + 0.06)).toMatchObject({ pulled: 0 });
	expect(bowAt("shoot", LOOSED + 0.06).arrow!.flies).toBeGreaterThan(0);
	expect(bowAt("shoot", BOWS.shoot).arrow).toBeUndefined();
	expect(bowAt("bend", 2.4).gives).toBeGreaterThan(0.05);
	// (Its ends are further from each other, and on the other side of the handle, as it has none.)
	const [strung, bare] = [draws.limb(0), draws.limb(1)];
	expect(Math.abs(bare.palm[0])).toBeGreaterThanOrEqual(
		Math.abs(strung.palm[0]) - 0.002,
	);
	expect(bare.palm[2]).toBeGreaterThan(strung.palm[2]);
});
