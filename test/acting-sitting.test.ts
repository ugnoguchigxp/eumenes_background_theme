/**
 * Somebody sits down, does something there and gets up again, however they are built and wherever it is: in numbers
 * alone.
 */
import { expect, test } from "bun:test";
import { Vector3, type Vector3Tuple } from "three";
import { backOf } from "../scripts/play/acting/flat";
import { registered } from "../scripts/play/registered";
import { GESTURES, type Gesture, gestures } from "../src/play/gestures";
import { groundAt as station } from "../src/stages/station/plan";
import { groundAt as veranda } from "../src/stages/temple-veranda/ground";
import { asked, palmOf, placed, soleOf } from "./acting.fixture";
import {
	extremes,
	middleOf,
	offGrip,
	PICTURE,
	played,
	type Scene2,
} from "./acting-two.fixture";

const SIDES = ["left", "right"] as const;
/** Twenty of differing builds, by fives: all of them at once take a slow machine too long for one test. */
const twenty = [...Object.values(extremes), ...asked.slice(0, 16)];
const fives = [0, 5, 10, 15] as const;
const five = (from: number) =>
	twenty.slice(from, from + 5).map((who, i) => [from + i, who] as const);
const flat = () => 0;
const on = (
	name: string,
	groundAt: (x: number, z: number) => number = flat,
) => ({
	floor: registered.stages[name]!,
	groundAt,
});
/** On what one sits, from which mark, and the same of whoever is next to them. */
const seats = {
	stool: {
		stage: on("kitchen"),
		on: "table-stool",
		at: "dining",
		next: "dining-beside",
		other: "table-stool-beside",
	},
	bench: {
		stage: on("station-platform", (x, z) => station("station-platform", x, z)),
		on: "bench-seat",
		at: "bench",
		next: "bench-beside",
		other: "bench-seat-beside",
	},
	step: {
		stage: on("old-house"),
		on: "step-edge",
		at: "step",
		next: "step-beside",
		other: "step-edge-beside",
	},
	boards: {
		stage: on("temple-veranda", veranda),
		on: "boards-middle",
		at: "middle",
		next: "middle-beside",
		other: "boards-middle-beside",
	},
	edge: {
		stage: on("temple-veranda", veranda),
		on: "veranda-edge",
		at: "edge",
		next: "edge-beside",
		other: "veranda-edge-beside",
	},
} as const;
type On = keyof typeof seats;
const all = Object.keys(seats) as On[];
const moveOf = (s: Scene2, id: "one" | "two", act: string) =>
	s.moves.get(id)!.moves.findLast((it) => it.act === act)!;
function* pictures(from: number, to: number) {
	for (let second = from; second < to; second += PICTURE) yield second;
}

/** The largest of each kind, and whose it was. */
function worsts() {
	const all = new Map<string, { much: number; who: string }>();
	return {
		put(kind: string, much: number, who: string) {
			// (Not a number is the worst of all.)
			if (!(much <= (all.get(kind)?.much ?? 0))) all.set(kind, { much, who });
		},
		below(most: Readonly<Record<string, number>>) {
			if (process.env.ACTING)
				console.log(
					Object.fromEntries(
						[...all].map(([k, { much, who }]) => [
							k,
							`${much.toFixed(4)} ${who}`,
						]),
					),
				);
			for (const [kind, { much, who }] of all)
				expect(much < (most[kind] ?? 0) ? "" : `${kind} ${who}: ${much}`).toBe(
					"",
				);
		},
	};
}
const JOINTS = [
	"head",
	"hips",
	...SIDES.flatMap((side) =>
		["hand", "foot", "knee"].map((it) => `${side}_${it}`),
	),
];
/** Metres that joints go from one picture to the next. */
function goes() {
	let last: Vector3[] | undefined;
	return (
		body: ReturnType<typeof placed>,
		put: (kind: string, much: number) => void,
	) => {
		const now = JOINTS.map((name) => body.joint(name));
		if (last)
			for (const [i, name] of JOINTS.entries())
				put(name.replace(/.*_/, ""), now[i]!.distanceTo(last[i]!));
		last = now;
	};
}

test.each(all.flatMap((it) => fives.map((from) => [it, from] as const)))(
	"one sits down on the %s and gets up again, from the %i on: on it, and without a leap",
	(it, from) => {
		const { stage, on, at, next } = seats[it];
		const { groundAt } = stage;
		const worst = worsts();
		for (const [i, who] of five(from)) {
			const s = played(
				[who, extremes.old],
				[
					{ do: "sit", who: "one", on },
					{ do: "wait", long: "short" },
					{ do: "stand", who: "one" },
				],
				{ one: at, two: next },
				stage,
			);
			const [sits] = s.moves.get("one")!.sits!;
			const { high, kind, drawn, rises, up } = sits!;
			const soles = SIDES.map((side) => soleOf(s.cast.one, side));
			const far = goes();
			for (const second of pictures(sits!.from, up!)) {
				const { acted, now } = s.at("one", second);
				const body = placed(s.cast.one, acted);
				far(body, (kind, much) =>
					worst.put(kind, much, `${i} at ${now.sits?.how}`),
				);
				// Nobody goes into the floor, nor into its edge.
				for (const sole of soles) {
					const at = body.shape(sole);
					for (let v = 0; v < at.length; v += 3) {
						const [x, y, z] = at.subarray(v, v + 3) as unknown as Vector3Tuple;
						const ground = Math.min(groundAt(x, z), groundAt(x, z + 0.02));
						worst.put("sunk", ground - y, `${i} at ${now.sits?.how}`);
					}
				}
			}
			// What of them is lowest over it lies on what they sit on.
			const { acted } = s.at("one", (drawn + rises!) / 2);
			const { bones, root } = acted;
			const skin = backOf(bones, s.cast.one.built);
			const middle = bones.at("hips").z;
			let low = Infinity;
			for (let v = 0; v < skin.length; v += 3)
				if (Math.abs(skin[v + 2]! - middle) < 0.16)
					low = Math.min(low, skin[v + 1]!);
			const under = new Vector3(0, 0, middle).applyMatrix4(root);
			const seat = groundAt(under.x, under.z) + high - root.elements[13]!;
			if (kind !== "floor") worst.put("off", Math.abs(low - seat), `${i}`);
		}
		worst.below({
			off: 0.01,
			sunk: 0.025,
			head: 0.06,
			hips: 0.045,
			hand: 0.065,
			foot: 0.06,
			// (Legs swing over the edge of a floor.)
			knee: 0.1,
		});
	},
);

/** Where a cup stands there that whoever sits takes. */
const cups = {
	stool: "dining",
	bench: "bench-middle",
	step: "step",
	boards: "middle",
	edge: "edge",
};
test.each(all.flatMap((it) => fives.map((from) => [it, from] as const)))(
	"two sit on the %s, from the %i on: one takes a cup, drinks, hands it over, and the other puts it down",
	(it, from) => {
		const { stage, on, at, next, other } = seats[it];
		const worst = worsts();
		for (const [i, who] of five(from)) {
			const s = played(
				[who, twenty[(i + 7) % 20]!],
				[
					[
						{ do: "sit", who: "one", on },
						{ do: "sit", who: "two", on: other },
					],
					{ do: "pickUp", who: "one", what: "mug" },
					{ do: "use", who: "one", what: "mug", how: "drink" },
					{ do: "give", who: "one", what: "mug", to: "two" },
					{
						do: "putDown",
						who: "two",
						what: "mug",
						...(it === "bench" && { at: cups.bench }),
					},
				],
				{ one: at, two: next, mug: cups[it] },
				{ ...stage, are: { mug: "full" } },
			);
			const { grips } = s.there.mug!;
			for (const id of ["one", "two"] as const) {
				const palms = SIDES.map((side) => palmOf(s.cast[id], side));
				const far = goes();
				const begins = s.moves.get(id)!.sits![0]!.drawn;
				for (const second of pictures(begins, s.seconds)) {
					const { acted, now } = s.at(id, second);
					const body = placed(s.cast[id], acted);
					const does =
						now.use?.how ?? now.lift?.act ?? now.hands?.act ?? "holds";
					const who = `${i} ${id} ${does} at ${second.toFixed(2)}`;
					far(body, (kind, much) => worst.put(kind, much, who));
					if (!acted.holds || !now.holds) continue;
					if (
						now.lift &&
						(now.lift.act === "pickUp") === now.lift.how <= now.lift.grasp
					)
						continue;
					if (now.hands && now.hands.act === "take" && now.hands.how < 0.87)
						continue;
					// (It is in one hand of the two.)
					const off = SIDES.map((side, k) =>
						[undefined, true as const]
							.map(
								(turned) =>
									offGrip(
										grips,
										turned,
										side,
										middleOf(body.shape(palms[k]!)),
										acted.holds!,
									) ?? Infinity,
							)
							.reduce((a, b) => Math.min(a, b)),
					);
					worst.put("palm", Math.min(...off), who);
				}
			}
			const { has } = moveOf(s, "one", "give") as { has: number };
			const before = s.at("one", has - 1e-5).acted.holds!;
			const after = s.at("two", has + 1e-5).acted.holds!;
			worst.put(
				"swap",
				new Vector3()
					.setFromMatrixPosition(before)
					.distanceTo(new Vector3().setFromMatrixPosition(after)),
				`${i}`,
			);
		}
		worst.below({
			// (The shortest get their fingers to what stands on the floor or far to their side, and not their palm.)
			palm: 0.035,
			swap: 0.01,
			head: 0.06,
			hips: 0.02,
			hand: 0.065,
			foot: 0.02,
			knee: 0.02,
		});
	},
);

/** What whoever sits has in their hands, or what lies there, and what they do. */
const does: Record<
	string,
	[Record<string, string>, Record<string, unknown>[]]
> = {
	"with their hands alone": [
		{},
		gestures
			.filter((how) => GESTURES[how].seated !== false)
			.map((how) => ({ do: "gesture", who: "one", how, to: "two" })),
	],
	"with a phone": [
		{ phone: "lies" },
		[
			{ do: "pickUp", who: "one", what: "phone" },
			{ do: "use", who: "one", what: "phone", how: "call" },
			{ do: "gesture", who: "one", how: "shake-head", to: "two" },
		],
	],
	"with a letter": [
		{ letter: "lies" },
		[
			{ do: "pickUp", who: "one", what: "letter" },
			{ do: "use", who: "one", what: "letter", how: "show", on: "two" },
		],
	],
	"with a spell": [{}, [{ do: "cast", who: "one", how: "fire", on: "two" }]],
};
test.each(
	Object.keys(does).flatMap((what) =>
		(["stool", "boards", "edge"] as const).map((it) => [what, it] as const),
	),
)("whoever sits does something %s, on the %s: without a leap", (what, it) => {
	const { stage, on, at, next, other } = seats[it];
	const [lies, all] = does[what]!;
	// (On the floor there is no lap to lean on.)
	const events = all.filter(
		({ how }) => it !== "boards" || !GESTURES[how as Gesture]?.seated,
	);
	const worst = worsts();
	for (const i of [0, 9]) {
		const s = played(
			[twenty[i]!, twenty[i + 7]!],
			[
				[
					{ do: "sit", who: "one", on },
					{ do: "sit", who: "two", on: other },
				],
				...events,
			],
			{
				one: at,
				two: next,
				...Object.fromEntries(Object.keys(lies).map((it_) => [it_, cups[it]])),
			},
			stage,
		);
		const far = goes();
		const elbows = SIDES.map((side) => `${side}_elbow`);
		let last: Vector3[] | undefined;
		for (const second of pictures(
			s.moves.get("one")!.sits![0]!.drawn,
			s.seconds,
		)) {
			const { acted } = s.at("one", second);
			const body = placed(s.cast.one, acted);
			const who = `${i} at ${second.toFixed(2)}`;
			far(body, (kind, much) => worst.put(kind, much, who));
			const now = elbows.map((name) => body.joint(name));
			for (const [k, elbow] of now.entries())
				if (last) worst.put("elbow", elbow.distanceTo(last[k]!), who);
			last = now;
		}
	}
	// (A spell is thrown with a swing, and from the lap it is a long way up.)
	const thrown = what === "with a spell";
	worst.below({
		head: thrown ? 0.065 : 0.05,
		hips: 0.02,
		hand: thrown ? 0.16 : 0.1,
		elbow: thrown ? 0.09 : 0.07,
		foot: 0.02,
		knee: 0.02,
	});
});
