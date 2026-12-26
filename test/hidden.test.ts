/** Who is behind somebody else in a picture: told to whoever writes a work, as nobody would see it before it is drawn. */
import { expect, test } from "bun:test";
import { hiddenFrom, crossedIn, hiddenIn } from "../scripts/judge/hidden";
import { registered } from "../scripts/play/registered";
import { check, type Registered, type Spot, timetables } from "../src/play";
import { beat, body, type Loose } from "./play.fixture";

const lens = { eye: [0, 1.5, 6], to: [0, 1.5, 0] } as const;
const stood = (who: string, at: Spot, tall = 1.5, eyes = tall) => {
	return { who, at, tall, eyes, ground: 0 };
};
const seen = (...all: ReturnType<typeof stood>[]) => [...hiddenIn(lens, all)];
/** A board, as wide as two people, that stands there. */
const board = (at: Spot, high = 2, yaw = 0) => {
	return { what: "board", at, yaw, foot: 0, size: [1.4, high, 0.1] } as const;
};

test("whoever stands right behind another is hidden, and the one before them is not", () => {
	expect(seen(stood("a", [0, 0]), stood("b", [0, 1]))).toEqual([["a", "b"]]);
	expect(seen(stood("a", [0.6, 0]), stood("b", [0, 1]))).toEqual([]);
});

test("behind a child or somebody who sits a face is seen, and behind shoulders that are higher it is not", () => {
	const behind = stood("a", [0, 0]);
	expect(seen(behind, stood("b", [0, 1], 1))).toEqual([]);
	expect(seen(behind, stood("b", [0, 1], 1.5, 0.9))).toEqual([]);
	// (Beside the head of a tall one, and yet behind the shoulder.)
	const small = stood("a", [0.2, 0], 1.2);
	expect(seen(small, stood("b", [0, 1], 1.9))).toEqual([["a", "b"]]);
	expect(seen(stood("a", [0.2, 0], 1.9), stood("b", [0, 1], 1.9))).toEqual([]);
});

test("behind a board nobody is seen, unless it is lower than they are, seen from its edge, or behind them", () => {
	const one = [stood("a", [0, 0])];
	const behind = (it: ReturnType<typeof board>) => [
		...hiddenIn(lens, one, [it]),
	];
	expect(behind(board([0.4, 1]))).toEqual([["a", "board"]]);
	expect(behind(board([0.4, 1], 1.2))).toEqual([]);
	expect(behind(board([0.4, 1], 2, Math.PI / 2))).toEqual([]);
	expect(behind(board([0, -0.5]))).toEqual([]);
});

test("in a scene it is told of whoever speaks or walks, and only if it lasts", () => {
	const scene = (...beats: Loose[]) => {
		const cast = ["mum", "son"].map((id) => ({ id, name: id, person: {} }));
		const at = { mum: "middle", son: "middle-beside" };
		const stage = "bamboo-path";
		const marks = Object.fromEntries(
			Object.entries(at).map(([who, mark]) => [who, `grove-${mark}`]),
		);
		const begins = { at: marks };
		const judged = check(
			{
				format: 2,
				title: "隠れる",
				seed: 1,
				cast,
				props: [],
				scenes: [{ id: "s", title: "場面", stage, time: "day", begins, beats }],
			},
			registered,
		);
		if (!judged.work) throw new Error(judged.faults[0]?.why);
		const bodies = { mum: body, son: body };
		const [table] = timetables(judged, registered, { bodies });
		const stages: Registered["stages"] = registered.stages;
		const plan = stages[stage]!;
		const [a, b] = ["grove-middle", "grove-middle-beside"].map(
			(mark) => plan.marks[mark]!.at,
		) as [Spot, Spot];
		// (Seen from where the one stands right before the other.)
		const [x, z] = [0, 1].map((i) => b[i]! + (b[i]! - a[i]!) * 5);
		const shot = { eye: [x!, 1.5, z!], to: [a[0], 1.5, a[1]] } as const;
		const near = { ...plan.shots.wide, ...shot };
		const shots = { above: near, medium: near, wide: near };
		const all: Registered = {
			...registered,
			stages: { ...stages, [stage]: { ...plan, shots } },
		};
		return hiddenFrom(table!, judged.work, all, {
			eyes: { mum: 1.5, son: 1.5 },
			groundAt: () => 0,
		}).map(({ who, by, does }) => [who, by, does]);
	};
	const text = "ここから先は、足もとが悪いので、ゆっくり歩いてください。";
	const say = (who: string, text: string) =>
		beat("b", { id: "e", do: "say", who, text });
	expect(scene(say("mum", text))).toEqual([["mum", "son", "says"]]);
	expect(scene(say("son", text))).toEqual([]);
	expect(scene(say("mum", "うん。"))).toEqual([]);
});

test("it is told of whoever walks right through what stands there, not of who goes past it or over it", () => {
	const crossed = (prop: string, mark: string) => {
		const judged = check(
			{
				format: 2,
				title: "通り抜ける",
				seed: 1,
				cast: [{ id: "mum", name: "mum", person: {} }],
				props: [{ id: "it", name: "it", prop }],
				scenes: [
					{
						id: "s",
						title: "場面",
						stage: "room",
						time: "day",
						begins: { at: { mum: "inside-door", it: mark } },
						beats: [
							beat("b", {
								id: "e",
								do: "walk",
								who: "mum",
								to: "floor-middle-beside",
							}),
						],
					},
				],
			},
			registered,
		);
		if (!judged.work) throw new Error(judged.faults[0]?.why);
		const [table] = timetables(judged, registered, { bodies: { mum: body } });
		return crossedIn(table!, judged.work, registered, {
			groundAt: () => 0,
		}).map(({ who, by }) => [who, by]);
	};
	expect(crossed("dynamo", "floor-middle")).toEqual([["mum", "it"]]);
	expect(crossed("dynamo", "behind-table")).toEqual([]);
	expect(crossed("sandsketch", "floor-middle")).toEqual([]);
});
