/** What is asked for of the squares, streets, quays and parks that are made from values (../../src/stages/grounds). */
import { check } from "../../src/play";
import { registered } from "../play/registered";
import type { Request } from "./requests";

/** The squares that are paved with cobbles: whoever asks for such a one may have either. */
export const cobbled = ["stone-square", "stone-town"] as const;

const { work } = check(
	{
		format: 2,
		title: "井戸のそばで",
		seed: 3,
		cast: [
			{ id: "moe", name: "もえ", person: { age: 24 } },
			{ id: "ken", name: "けん", person: { age: 26 } },
		],
		props: [],
		stages: {
			plaza: {
				name: "町の広場",
				like: "stone-town",
				values: { centre: "fountain", beyond: "hills" },
			},
		},
		scenes: [
			{
				id: "meeting",
				title: "待ち合わせ",
				stage: "plaza",
				time: "day",
				begins: { at: { moe: "centre", ken: "right" } },
				beats: [
					{
						id: "come",
						events: [
							{ id: "nears", do: "walk", who: "ken", to: "centre-beside" },
						],
					},
					{
						id: "hail",
						events: [
							{ id: "hello", do: "say", who: "moe", text: "遅かったね。" },
							{
								id: "waves",
								do: "gesture",
								who: "moe",
								how: "wave",
								to: "ken",
							},
						],
					},
					{
						id: "sorry",
						events: [
							{
								id: "excuse",
								do: "say",
								who: "ken",
								text: "ごめん、道に迷ったんだ。",
							},
						],
					},
				],
			},
		],
	},
	registered,
);
if (!work) throw new Error("the work to change has no form");

export const groundRequests: Request[] = [
	{
		name: "ground-dry-village",
		kind: "plain",
		text: "何か月も雨の降らない、乾いた土地の村。井戸のそばで、二人の男が空を見上げて雨を待ちながら話す。",
		needs: ["say", "look"],
		scenery: { town: ["adobe"], centre: ["well"] },
	},
	{
		name: "ground-cherry-avenue",
		kind: "plain",
		text: "桜並木とガス灯のある公園で、夕方、老夫婦がベンチに座って昔の話をする。",
		needs: ["sit", "say"],
		scenery: { trees: ["avenue", "row"], tree: ["cherry"], lamp: ["gas"] },
	},
	{
		name: "ground-speech",
		kind: "plain",
		text: "白い家の並ぶ町で、広い階段の上から町長が、下にいる二人に短い演説をする。二人は拍手する。",
		needs: ["say", "gesture"],
		scenery: { town: ["siding"] },
		marks: ["top", "foot"],
	},
	{
		name: "ground-harbour-goodbye",
		kind: "plain",
		text: "朝の港の岸壁で、船で遠くへ行く娘を母が見送る。背景は海で、煉瓦の家が並んでいる。",
		needs: ["say"],
		scenery: { town: ["brick"], beyond: ["sea"] },
	},
	{
		name: "ground-drawbridge",
		kind: "plain",
		text: "オランダの運河。橋番が跳ね橋を上げて帆の舟を通し、橋を下ろす。待っていた女の人が橋を渡ってきて、橋番に礼を言う。",
		needs: ["use", "drift", "walk", "say"],
		scenery: { bridge: ["dutch"] },
	},
	{
		name: "ground-red-bridge",
		kind: "plain",
		text: "雪の積もる江戸の町。赤い太鼓橋の上で二人が出会い、下を通る舟を見ながら別れの話をする。",
		needs: ["say"],
		scenery: { town: ["machiya"], bridge: ["japanese"] },
		marks: ["mid-bridge"],
		weather: "snow",
	},
	{
		name: "ground-jetty",
		kind: "plain",
		text: "睡蓮の咲く池の桟橋で、雨の中、少年が祖父に、釣りをやめたわけをきく。",
		needs: ["say"],
		marks: ["jetty"],
		weather: "rain",
	},
	{
		name: "ground-another-look",
		kind: "plain",
		text: "広場の家を丸太の家にして、後ろは高い山に、真ん中は井戸に変えて。話はそのまま。",
		work,
		changes: ["meeting"],
		scenery: { town: ["log"], beyond: ["mountains"], centre: ["well"] },
	},
	{
		name: "ground-with-cars",
		kind: "lacks",
		text: "いまの街の商店街。車がひっきりなしに通る道ばたで、二人の高校生が学校の話をする。",
		needs: ["say"],
	},
];
