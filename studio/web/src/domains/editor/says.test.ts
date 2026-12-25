import { expect, it } from "bun:test";
import { sample, type Edit } from "@shared/play";
import { saysOf } from "./says";

const wait = { do: "wait", long: "short" } as const;
it.each<[string, Edit]>([
	["人を足した", { op: "addCast", person: { name: "", person: {} } }],
	["小道具を足した", { op: "addProp", thing: { name: "", prop: "p" } }],
	[
		"場面を足した",
		{
			op: "addScene",
			scene: {
				title: "",
				stage: "s",
				time: "day",
				begins: "as-left",
				beats: [],
			},
		},
	],
	["間を足した", { op: "addBeat", to: "river", beat: { events: [wait] } }],
	["間を足した", { op: "addEvent", to: "b1", event: wait }],
	["題を直した", { op: "change", set: { title: "桃" } }],
	["場面「土手へ運ぶ」を直した", { op: "change", id: "home", set: {} }],
	["「おばあさん」を直した", { op: "change", id: "grandmother", set: {} }],
	["作品の音を直した", { op: "change", set: { sound: { prelude: 3 } } }],
	[
		"「おばあさん」の声を直した",
		{ op: "change", id: "grandmother", set: { voice: { name: "lady" } } },
	],
	[
		"場面「土手へ運ぶ」の音を直した",
		{ op: "change", id: "home", set: { sound: null } },
	],
	["拾うの効果音を直した", { op: "change", id: "e5", set: { sounds: null } }],
	["語りと流れると見るを並べ替えた", { op: "move", id: "b1" }],
	["歩くを消した", { op: "remove", id: "e4" }],
	["カードを消した", { op: "remove", id: "e99" }],
])("says %s", (said, edit) => {
	expect(saysOf([edit], sample)).toBe(said);
});
