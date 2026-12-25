/** A few years on. */
import { c, type Kind, kind } from "../wear-kind";
import { jacket } from "../wear-overs";
import { shirt } from "../wear-tops";
import { both, type World } from "./world";

const overs: Kind[] = [
	kind({
		name: "slantJacket",
		label: "斜めに閉じる上着",
		top: {
			...jacket,
			hem: 0.79,
			ease: 0.024,
			loose: 0.5,
			neck: "band",
			collar: "stand",
			padded: 0.02,
			sleeveEase: 0.02,
			cuff: "plain",
		},
		details: ["aslant"],
		colours: c("stone", "charcoal", "teal", "white", "grey", "navy"),
	}),
];
const bottoms: Kind[] = [
	kind({
		name: "flightSuit",
		label: "船内服",
		style: "work",
		alone: true,
		top: {
			...shirt,
			hem: 1.04,
			tail: 0,
			ease: 0.022,
			loose: 0.6,
			neck: "band",
			collar: "stand",
			sleeve: 1.98,
			sleeveEase: 0.024,
			cuff: "shirt",
			waist: 1.06,
		},
		bottom: {
			shape: "trousers",
			top: 1.08,
			ease: 0.024,
			knee: 0.042,
			end: 0.046,
			hem: 0.07,
		},
		details: ["zip", "chestZips", "belted", "cargo"],
		colours: c("blue", "rust", "stone", "navy"),
	}),
];
export const future: World = {
	name: "future",
	label: "近い未来",
	garments: { over: overs, bottom: bottoms },
	now: true,
	roles: [
		{
			name: "astronaut",
			label: "船内服の宇宙飛行士",
			ages: [26, 66],
			gloves: [10, ["workGloves"]],
			slung: [8, ["rucksack"]],
			often: [3, 3],
			blocks: [9, ["yoke", "sleeves", "collar"]],
			mark: [8, ["ring", "mountain", "wave", "dots"]],
			...both({
				top: ["tee"],
				bottom: ["flightSuit"],
				shoes: ["workBoots", "sneakers"],
			}),
			colours: {
				gloves: c("white", "stone"),
				slung: c("white", "stone", "grey"),
				bottom: c("blue", "rust", "navy"),
			},
			hairs: {
				women: ["ponytail", "bun", "bob", "pixie", "shortAfro"],
				men: ["short", "buzz", "sidePart", "shortAfro"],
			},
			necklace: [0, [], []],
		},
		{
			name: "engineer",
			label: "技術者",
			ages: [22, 70],
			gloves: [7, ["gloves"]],
			often: [4, 4],
			overBlocks: [7, ["yoke", "sleeves", "chestBand"]],
			mark: [5, ["ring", "diamond"]],
			...both({
				top: ["turtleneck", "longTee"],
				over: [9, ["vest", "slantJacket"]],
				bottom: ["cargo", "slim"],
				shoes: ["workBoots", "runners"],
			}),
			colours: {
				top: c("charcoal", "white", "teal"),
				over: c("stone", "grey", "rust"),
				bottom: c("charcoal", "navy", "grey"),
			},
			necklace: [0, [], []],
		},
		{
			name: "citizen",
			label: "街の人",
			ages: [18, 85],
			often: [8, 8],
			blocks: [4, ["halves", "chestBand", "yoke"]],
			overBlocks: [6, ["halves", "sleeves", "yoke", "edges"]],
			...both({
				top: ["turtleneck", "longTee"],
				over: [8, ["slantJacket"]],
				bottom: ["slim", "palazzo", "easyTrousers"],
				shoes: ["slipOns", "ankleBoots"],
			}),
			colours: {
				bottom: c("charcoal", "stone", "white", "teal", "grey"),
				trim: c("teal", "coral", "grey"),
			},
		},
	],
};
