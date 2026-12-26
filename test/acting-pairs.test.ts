/** Two hold hands, hug and dance, however they are built: their hands meet, their arms go round each other, and neither is in the other. */
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { palmOf, placed, trunkOf } from "./acting.fixture";
import {
	type Id,
	middleOf,
	pairs,
	PICTURE,
	played,
	type Scene2,
} from "./acting-two.fixture";

const SIDES = ["left", "right"] as const;
const IDS = ["one", "two"] as const;
/** Eight pairs, by twos: all of them at once take a slow machine too long for one test. */
const eight = [0, 2, 4, 7, 9, 11, 13, 15];
const twos = [0, 2, 4, 6] as const;
const two = (from: number) =>
	eight.slice(from, from + 2).map((i) => [i, pairs[i]!] as const);

function together(pair: (typeof pairs)[number], how: string) {
	const s = played(
		pair,
		[
			{ do: "together", who: "one", with: "two", how },
			{ do: "wait", long: "short" },
		],
		{ one: "here", two: "beside" },
	);
	const { from, to } = s.moves
		.get("one")!
		.moves.find(({ act }) => act === "together")!;
	return { s, from, to };
}
const bodyOf = (s: Scene2, id: Id, second: number) =>
	placed(s.cast[id], s.at(id, second).acted);
const palmsOf = (s: Scene2, id: Id) =>
	SIDES.map((it) => palmOf(s.cast[id], it));

test.each(
	["hold-hands", "dance"].flatMap((how) =>
		twos.map((it) => [how, it] as const),
	),
)(
	"%s: each palm lies on one of the other's all the while, from the pair %i on",
	(how, from) => {
		const found: string[] = [];
		for (const [i, pair] of two(from)) {
			const { s, from, to } = together(pair, how);
			const palms = { one: palmsOf(s, "one"), two: palmsOf(s, "two") };
			for (let t = from + 1.4; t < to - 1.2; t += 0.2) {
				const [a, b] = IDS.map((id) =>
					palms[id].map((it) => middleOf(bodyOf(s, id, t).shape(it))),
				) as [Vector3[], Vector3[]];
				for (const k of [0, 1]) {
					const off = b[1 - k]!.clone().sub(a[k]!);
					// (The hands of whoever leads are under the other's.)
					if (!(
						Math.hypot(off.x, off.z) < 0.05 &&
						off.y > 0.004 &&
						off.y < 0.045
					))
						found.push(
							`${i} ${t.toFixed(1)}: ${off.toArray().map((it) => it.toFixed(3))}`,
						);
				}
			}
		}
		expect(found).toEqual([]);
	},
);

test.each(twos)(
	"a right hand is shaken by the other's, and one spells into the palm that lies in their left: from the pair %i on",
	(from) => {
		const found: string[] = [];
		for (const [i, pair] of two(from)) {
			for (const how of ["shake-hands", "hand-spelling"]) {
				const { s, from, to } = together(pair, how);
				const palms = { one: palmsOf(s, "one"), two: palmsOf(s, "two") };
				const at = (id: Id, t: number) =>
					palms[id].map((it) => middleOf(bodyOf(s, id, t).shape(it)));
				const highs: number[] = [];
				for (let t = from + 1.45; t < to - 1.3; t += 0.1) {
					const [a, b] = [at("one", t), at("two", t)];
					const tell = (what: string, off: number, most: number) => {
						if (!(off < most))
							found.push(`${i} ${how} ${t.toFixed(1)}: ${what} is ${off} off`);
					};
					if (how === "shake-hands") {
						tell("the other's hand", a[1]!.distanceTo(b[1]!), 0.05);
						highs.push(a[1]!.y);
					} else {
						// (The one spells: with the right hand, over what lies in the left.)
						tell("their left hand", a[0]!.distanceTo(b[1]!), 0.055);
						tell("their right hand", a[1]!.distanceTo(b[1]!), 0.125);
						if (!(a[1]!.y > b[1]!.y + 0.02 && a[0]!.y < b[1]!.y))
							found.push(`${i} ${t.toFixed(1)}: not one over the other`);
						highs.push(a[1]!.y);
					}
				}
				const goes = Math.max(...highs) - Math.min(...highs);
				if (!(goes > 0.01)) found.push(`${i} ${how}: it goes ${goes}`);
			}
		}
		expect(found).toEqual([]);
	},
);

/** By which head and trunk of the one are in those of the other, in metres. */
function deepest(s: Scene2, second: number) {
	const [a, b] = IDS.map((id) =>
		bodyOf(s, id, second).shape(trunkOf(s.cast[id])),
	) as [Float32Array, Float32Array];
	const ahead = new Vector3(0, 0, 1).transformDirection(
		s.at("one", second).acted.root,
	);
	const aside = new Vector3(ahead.z, 0, -ahead.x);
	const cells = (corners: Float32Array, way: 1 | -1) => {
		const far = new Map<string, number>();
		for (let i = 0; i < corners.length; i += 3) {
			const at = new Vector3().fromArray(corners, i);
			const key = `${Math.round(at.dot(aside) / 0.03)} ${Math.round(at.y / 0.03)}`;
			const own = way * at.dot(ahead);
			if (own > (far.get(key) ?? -Infinity)) far.set(key, own);
		}
		return far;
	};
	const theirs = cells(b, -1);
	return Math.max(
		...[...cells(a, 1)].map(
			([key, own]) => own + (theirs.get(key) ?? -Infinity),
		),
	);
}
/** Metres from a palm to the nearest corner of what the other is and wears. */
function offThem(palm: Vector3, skins: readonly Float32Array[]) {
	let least = Infinity;
	for (const at of skins)
		for (let i = 0; i < at.length; i += 3)
			least = Math.min(
				least,
				Math.hypot(at[i]! - palm.x, at[i + 1]! - palm.y, at[i + 2]! - palm.z),
			);
	return least;
}
test.each(twos)(
	"hug: their hands are on each other, and neither is in the other, from the pair %i on",
	(from) => {
		const found: string[] = [];
		for (const [i, pair] of two(from)) {
			const { s, from, to } = together(pair, "hug");
			const t = (from + to) / 2;
			for (const [id, other] of [IDS, IDS.toReversed()] as [Id, Id][]) {
				const { made, pieces } = s.cast[other].dressed;
				const body = bodyOf(s, other, t);
				const skins = [made, ...pieces].map((it) => body.shape(it));
				for (const [k, it] of palmsOf(s, id).entries()) {
					const far = offThem(middleOf(bodyOf(s, id, t).shape(it)), skins);
					if (!(far < 0.045))
						found.push(`${i} ${id} ${SIDES[k]}: ${far.toFixed(3)} off`);
				}
			}
			// (Flesh and cloth give by as much.)
			for (let at = from; at < to; at += 0.25) {
				const deep = deepest(s, at);
				if (!(deep < 0.055))
					found.push(`${i} ${(at - from).toFixed(2)}: ${deep.toFixed(3)} deep`);
			}
		}
		expect(found).toEqual([]);
	},
);

/** Metres from one picture to the next, at the most. */
const quickest = { hand: 0.09, elbow: 0.09, head: 0.05, hips: 0.045 };
test.each(twos)(
	"nothing of them leaps as they come, do it and go back, from the pair %i on",
	(from) => {
		const joints = ["left_hand", "right_hand", "left_elbow", "right_elbow"];
		joints.push("head", "hips");
		const found: string[] = [];
		for (const [i, pair] of two(from))
			for (const how of [
				"hold-hands",
				"hug",
				"dance",
				"shake-hands",
				"hand-spelling",
			]) {
				const { s } = together(pair, how);
				for (const id of IDS) {
					const most = joints.map(() => 0);
					let last: Vector3[] | undefined;
					for (let t = 0; t < s.seconds; t += PICTURE) {
						const body = bodyOf(s, id, t);
						const is = joints.map((it) => body.joint(it));
						for (const [k, it] of is.entries())
							if (last) most[k] = Math.max(most[k]!, it.distanceTo(last[k]!));
						last = is;
					}
					for (const [k, joint] of joints.entries()) {
						const kind = joint.replace(/.*_/, "") as keyof typeof quickest;
						if (!(most[k]! < quickest[kind]))
							found.push(
								`${i} ${how} ${id}: ${joint} goes ${most[k]!.toFixed(3)}`,
							);
					}
				}
			}
		expect(found).toEqual([]);
	},
);
