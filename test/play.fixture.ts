/** A small river bank in numbers alone, somebody to stand on it, and a work that has her pick up a peach. */
import type { Body, Registered } from "../src/play";

export const registered: Registered = {
	stages: {
		"river-bank": {
			version: 1,
			means: "A shallow place in a river, where washing is done",
			marks: {
				bank: { means: "The top of the bank", at: [8, 6], spot: [8, 5] },
				"washing-place": {
					means: "Where the washing is done",
					at: [2, 1],
					spot: [2, 0.4],
				},
				shallows: {
					means: "Where what the river brings comes to rest",
					at: [-2, 1.2],
					spot: [-2, 0.4],
					afloat: true,
				},
				upstream: {
					means: "In the river, out of reach",
					at: [-6, 2],
					spot: [-5, -0.6],
					afloat: true,
				},
			},
			ways: [
				{ between: ["bank", "washing-place"], by: [[6, 2]] },
				{ between: ["washing-place", "shallows"] },
			],
			streams: {
				"river-flow": {
					means: "The river, down to the shallows",
					from: "upstream",
					to: "shallows",
					by: [[-3.4, -0.5]],
					speed: 0.55,
				},
			},
			shots: {
				wide: { means: "All of it", eye: [0, 3, 12], to: [0, 1, 0], fov: 40 },
				medium: {
					means: "Whoever is in the shallows",
					eye: [1, 1.6, 5],
					to: [-2, 1, 1],
					fov: 35,
				},
				above: { means: "From high", eye: [0, 9, 9], to: [0, 0, 0], fov: 45 },
			},
			opening: "wide",
		},
	},
	props: {
		"giant-peach": {
			version: 1,
			means: "A peach so large that it takes both arms",
			can: ["pickUp", "putDown", "drift"],
		},
		stone: { version: 1, means: "A stone to beat washing on", can: [] },
	},
};

export const body: Body = {
	speed: 0.95,
	quickening: 1.5,
	turning: 2.5,
	lifting: 2.4,
	grasp: 0.55,
	handing: 1.8,
	reach: 0.55,
	front: 0.16,
};
export const bodies = { grandmother: body };

/** What a test may do with a work, or have in it that no work may. */
export type Loose = Record<string, unknown>;
export type LooseScene = Loose & {
	id: string;
	begins: "as-left" | { at: Record<string, string> };
	beats: { id: string; events: Loose[] }[];
};
/** Another each time: a test may spoil it. */
export const peachWork = () => ({
	format: 2,
	title: "桃",
	seed: 12,
	cast: [
		{
			id: "grandmother",
			name: "おばあさん",
			person: { seed: 12, sex: -1, age: 72 } as Loose,
		},
	],
	props: [{ id: "peach", name: "桃", prop: "giant-peach" }],
	scenes: [
		{
			id: "river",
			title: "川",
			stage: "river-bank",
			time: "morning",
			begins: { at: { grandmother: "washing-place", peach: "upstream" } },
			beats: [
				beat(
					"b1",
					{ id: "e1", do: "narrate", text: "川から大きな桃が流れてきました。" },
					{ id: "e2", do: "drift", what: "peach", along: "river-flow" },
					{ id: "e3", do: "look", who: "grandmother", at: "peach" },
				),
				beat("b2", {
					id: "e4",
					do: "walk",
					who: "grandmother",
					to: "shallows",
				}),
				beat("b3", {
					id: "e5",
					do: "pickUp",
					who: "grandmother",
					what: "peach",
				}),
				beat(
					"b4",
					{
						id: "e6",
						do: "say",
						who: "grandmother",
						text: "まあ、大きな桃だこと。",
					},
					{ id: "e7", do: "shot", shot: "medium" },
				),
			],
		},
	] as LooseScene[],
});
export type Raw = ReturnType<typeof peachWork>;
export function beat(id: string, ...events: Loose[]) {
	return { id, events };
}
/** The same with a second scene: she takes the peach up the bank and puts it down. */
export function twoScenes(): Raw {
	const work = peachWork();
	work.scenes.push({
		id: "home",
		title: "土手",
		stage: "river-bank",
		time: "morning",
		begins: "as-left",
		beats: [
			beat("b5", { id: "e8", do: "walk", who: "grandmother", to: "bank" }),
			beat("b6", {
				id: "e9",
				do: "putDown",
				who: "grandmother",
				what: "peach",
			}),
		],
	});
	return work;
}
