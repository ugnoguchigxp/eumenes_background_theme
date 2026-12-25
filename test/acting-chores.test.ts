/**
 * Somebody eats, wipes, stirs and washes, however they are built: what they do it with is where that has to be, their
 * hands are on it, and nothing of them leaps. In the kitchen and by the river, in numbers alone.
 */
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { kitchen } from "../src/stages/kitchen/plan";
import { gridOf, standing } from "../src/stages/river-bank/land";
import { riverBank } from "../src/stages/river-bank/plan";
import { asked, palmOf, placed } from "./acting.fixture";
import {
	extremes,
	middleOf,
	offGrip,
	PICTURE,
	played,
	rig,
	type Scene2,
	type Thing,
} from "./acting-two.fixture";

const SIDES = ["left", "right"] as const;
/** Eight of differing builds, by twos: all of them at once take a slow machine too long for one test. */
const eight = [...Object.values(extremes), ...asked.slice(0, 4)];
const twos = [0, 2, 4, 6] as const;
const two = (from: number) =>
	eight.slice(from, from + 2).map((who, i) => [from + i, who] as const);

type Doing = Record<string, unknown>;
type Asked = {
	what: Thing | "laundry";
	how: "eat" | "wipe" | "stir" | "wash";
	on?: string;
	/** What comes before it. */
	first?: Doing[];
	at: Record<string, string>;
	are?: Record<string, string>;
	outside?: true;
};
const takes = (what: string) => ({ do: "pickUp", who: "one", what });
const sits = { do: "sit", who: "one", on: "table-stool" };
const runs = { do: "use", who: "one", what: "tap", how: "turn-on" };
const chores = {
	"eat an apple": {
		what: "apple",
		how: "eat",
		first: [takes("apple")],
		at: { one: "dining", apple: "dining" },
	},
	"eat bread at a table": {
		what: "bread",
		how: "eat",
		first: [sits, takes("bread")],
		at: { one: "dining", bread: "dining" },
	},
	"wipe a table": {
		what: "dish-towel",
		how: "wipe",
		first: [takes("dish-towel")],
		at: { one: "dining", "dish-towel": "dining" },
	},
	"wipe a plate": {
		what: "dish-towel",
		how: "wipe",
		on: "plate",
		first: [takes("dish-towel")],
		at: { one: "dining", "dish-towel": "dining", plate: "table-middle" },
	},
	"stir a cup": {
		what: "spoon",
		how: "stir",
		on: "mug",
		first: [takes("spoon")],
		at: { one: "dining", spoon: "dining", mug: "table-corner" },
		are: { mug: "full" },
	},
	"stir a cup at a table": {
		what: "spoon",
		how: "stir",
		on: "mug",
		first: [sits, takes("spoon")],
		at: { one: "dining", spoon: "dining", mug: "table-middle" },
		are: { mug: "full" },
	},
	"wash their hands": {
		what: "tap",
		how: "wash",
		first: [runs],
		at: { one: "sink" },
	},
	"wash a plate": {
		what: "plate",
		how: "wash",
		on: "tap",
		first: [runs, takes("plate")],
		at: { one: "sink", plate: "sink" },
	},
	"wash clothes in a river": {
		what: "laundry",
		how: "wash",
		first: [takes("laundry")],
		at: { one: "washing-place", laundry: "washing-place" },
		outside: true,
	},
	"wash clothes in a tub": {
		what: "laundry",
		how: "wash",
		on: "tub",
		at: { one: "bank", laundry: "one", tub: "bank" },
		are: { tub: "full" },
		outside: true,
	},
} satisfies Record<string, Asked>;
type Name = keyof typeof chores;

const groundAt = standing(gridOf());
/** Somebody does it, and stands there for a moment after it. */
function doing(name: Name, who: Doing) {
	const { what, how, on, first = [], at, are, outside }: Asked = chores[name];
	const s = played(
		[who, extremes.old],
		[
			...first,
			{ do: "use", who: "one", what, how, ...(on && { on }) },
			{ do: "wait", long: "short" },
		],
		{ two: outside ? "shallows" : "door", ...at },
		{
			floor: outside ? riverBank : kitchen,
			...(outside && { groundAt }),
			...(are && { are }),
		},
	);
	const move = s.moves.get("one")!.moves.findLast(({ act }) => act === "use")!;
	return { s, move: move as Extract<typeof move, { act: "use" }> };
}
/** Where the place of a thing is that something is done with, and that of what lies there. */
function placesOf(name: Name, s: Scene2, second: number, bite = 0) {
	const { what, how, on }: Asked = chores[name];
	const { now, acted, around } = s.at("one", second);
	const { uses } = s.there[what]!;
	const { at, bites } = uses![how]!;
	const own = new Vector3(...(bites?.[bite] ?? at));
	const lies = on === undefined ? undefined : around.lying(on, now.use!.lies!);
	return {
		now,
		acted,
		lies,
		own: acted.holds && own.applyMatrix4(acted.holds),
	};
}

/** Metres from one picture to the next, at the most. */
const quickest = { hand: 0.1, elbow: 0.1, head: 0.1, hips: 0.06 };
test.each(
	(Object.keys(chores) as Name[]).flatMap((name) =>
		twos.map((from) => [name, from] as const),
	),
)(
	"to %s, their palms are on it all the while, and nothing of them leaps, from body %i on",
	(name, from) => {
		const found: string[] = [];
		for (const [i, who] of two(from)) {
			const { s, move } = doing(name, who);
			const { what, how }: Asked = chores[name];
			const palms = SIDES.map((side) => palmOf(s.cast.one, side));
			const joints = ["left_hand", "right_hand", "left_elbow", "right_elbow"];
			joints.push("head", "hips");
			const most = joints.map(() => 0);
			let last: Vector3[] | undefined;
			let off = 0;
			for (let t = move.from - 0.4; t < move.to + 0.6; t += PICTURE) {
				const { now, acted } = s.at("one", t);
				const body = placed(s.cast.one, acted);
				const is = joints.map((joint) => body.joint(joint));
				for (const [k, it] of is.entries())
					if (last) most[k] = Math.max(most[k]!, it.distanceTo(last[k]!));
				last = is;
				// (A spoon is turned round in the fingers, and hands rub what they wash.)
				if (!acted.holds || how === "stir" || how === "wash") continue;
				const { grips } = s.there[what]!;
				for (const [k, side] of SIDES.entries()) {
					const palm = middleOf(body.shape(palms[k]!));
					off = Math.max(
						off,
						offGrip(grips, now.turned, side, palm, acted.holds) ?? 0,
					);
				}
			}
			if (!(off < 0.01)) found.push(`${i}: a palm is ${off} off`);
			for (const [k, joint] of joints.entries()) {
				const kind = joint.replace(/.*_/, "") as keyof typeof quickest;
				if (!(most[k]! < quickest[kind]))
					found.push(`${i}: ${joint} goes ${most[k]!.toFixed(3)}`);
			}
		}
		expect(found).toEqual([]);
	},
);

test.each(twos)(
	"what is bitten off is at their lips, from body %i on",
	(from) => {
		const lips = ["lip2", "lip3"].map((name) => rig.marks[name]!);
		const found: string[] = [];
		for (const [i, who] of two(from))
			for (const name of ["eat an apple", "eat bread at a table"] as const) {
				const { s, move } = doing(name, who);
				const second = move.from + 0.36 * (move.to - move.from);
				const { acted, own } = placesOf(name, s, second);
				const { at } = s.cast.one.dressed.made;
				const each = <T>(of: ArrayLike<T>, many: number) =>
					lips.flatMap((v) =>
						Array.from({ length: many }, (_, k) => of[v * many + k]!),
					);
				const mouth = middleOf(
					placed(s.cast.one, acted).shape({
						at: Float32Array.from(each(at, 3)),
						of: Uint8Array.from(each(rig.of, 4)),
						hold: Uint8Array.from(each(rig.hold, 4)),
					}),
				);
				const far = own!.distanceTo(mouth);
				if (!(far < 0.03)) found.push(`${i} ${name}: ${far.toFixed(3)}`);
			}
		expect(found).toEqual([]);
	},
);

test.each(twos)(
	"a cloth is on what it wipes, a spoon in the cup, and what is washed in the water, from body %i on",
	(from) => {
		const found: string[] = [];
		const says = (i: number, name: Name, part: number, is: Vector3) =>
			found.push(
				`${i} ${name} ${part}: ${is.toArray().map((it) => it.toFixed(3))}`,
			);
		for (const [i, who] of two(from))
			for (const name of Object.keys(chores) as Name[]) {
				const { how, on, what }: Asked = chores[name];
				if (how === "eat") continue;
				const { s, move } = doing(name, who);
				for (const part of [0.4, 0.5, 0.6]) {
					const second = move.from + part * (move.to - move.from);
					const { now, acted, lies, own } = placesOf(name, s, second);
					const { at, high = 0 } = now.use!.lies!;
					if (what === "tap") {
						// Both hands are where the water falls.
						const water = new Vector3(...s.there.tap!.uses!.wash!.at);
						const { around } = s.at("one", second);
						water.applyMatrix4(around.lying("tap", now.use!.lies!));
						const body = placed(s.cast.one, acted);
						for (const side of SIDES) {
							const palm = middleOf(body.shape(palmOf(s.cast.one, side)));
							if (!(palm.distanceTo(water) < 0.06))
								says(i, name, part, palm.sub(water));
						}
						continue;
					}
					if (on) own!.applyMatrix4(lies!.clone().invert());
					else own!.sub(new Vector3(at[0], high, at[1]));
					if (on && how === "wash")
						own!.sub(new Vector3(...s.there[on]!.uses!.wash!.at));
					const { x, y, z } = own!;
					const aside = Math.hypot(x, z);
					const right = {
						// (Between the bottom of the cup and its brim. The shortest does not get to its middle from where they sit.)
						stir: aside < 0.045 && y > -0.075 && y < 0.03,
						wipe: aside < 0.2 && Math.abs(y) < (on ? 0.03 : 0.015),
						wash: aside < 0.12 && Math.abs(y) < 0.1,
					}[how];
					if (!right) says(i, name, part, own!);
				}
			}
		expect(found).toEqual([]);
	},
);
