/** A house in numbers alone, near the river bank of ./play.fixture.ts: two who can hand things to each other, a table, and a peach that opens. */
import type { Registered } from "../src/play";
import {
	beat,
	body,
	registered as river,
	type LooseScene,
} from "./play.fixture";

const bank = river.stages["river-bank"]!;
export const registered: Registered = {
	stages: {
		...river.stages,
		house: {
			...bank,
			means: "A room",
			marks: {
				door: { means: "The door", at: [3, 0], spot: [3, -0.6] },
				table: {
					means: "Before the table",
					at: [0, 0],
					spot: [0, -0.6],
					high: 0.7,
				},
				beside: { means: "Beside it", at: [-0.9, 0], spot: [-0.9, -0.6] },
				tub: { means: "A tub", at: [-3, 0], spot: [-3, -0.6], afloat: true },
			},
			ways: [
				{ between: ["door", "table"] },
				{ between: ["door", "beside"], by: [[0, 1.4]] },
				{ between: ["beside", "tub"] },
				{ between: ["table", "tub"], by: [[-1, 1.4]] },
			],
			reach: [["table", "beside"]],
			streams: {},
		},
	},
	props: {
		...river.props,
		"giant-peach": {
			...river.props["giant-peach"]!,
			can: ["pickUp", "putDown", "drift", "open"],
		},
		baby: { version: 1, means: "A baby", can: ["pickUp", "putDown"] },
	},
};
export const bodies = {
	grandmother: body,
	grandfather: { ...body, handing: 2.4, turning: 1.6 },
};

/** They have the peach on the table, with a baby in it; she opens it, takes out the baby and gives it to him. */
export const houseWork = () => ({
	format: 2,
	title: "家",
	seed: 3,
	cast: [
		{ id: "grandmother", name: "おばあさん", person: {} },
		{ id: "grandfather", name: "おじいさん", person: {} },
	],
	props: [
		{ id: "peach", name: "桃", prop: "giant-peach" },
		{ id: "baby", name: "赤ん坊", prop: "baby" },
	],
	scenes: [
		{
			id: "home",
			title: "家",
			stage: "house",
			time: "day",
			begins: {
				at: {
					grandmother: "table",
					grandfather: "beside",
					peach: "table",
					baby: "peach",
				},
			},
			beats: [
				beat("b1", { id: "e1", do: "say", who: "grandmother", text: "さあ。" }),
				beat(
					"b2",
					{ id: "e2", do: "open", who: "grandmother", what: "peach" },
					{ id: "e3", do: "look", who: "grandfather", at: "peach" },
				),
				beat(
					"b3",
					{ id: "e4", do: "feel", who: "grandfather", mood: "surprised" },
					{ id: "e5", do: "say", who: "grandfather", text: "おや、赤ん坊だ。" },
				),
				beat("b4", {
					id: "e6",
					do: "pickUp",
					who: "grandmother",
					what: "baby",
				}),
				beat("b5", {
					id: "e7",
					do: "give",
					who: "grandmother",
					what: "baby",
					to: "grandfather",
				}),
				beat("b6", {
					id: "e8",
					do: "say",
					who: "grandfather",
					text: "よく来たね。",
				}),
			],
		},
	] as LooseScene[],
});
