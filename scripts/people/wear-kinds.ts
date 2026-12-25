/** Every garment there is, and the other lists a choice is made from. */
import { bottoms } from "./wear-bottoms";
import { type Choice, type Detail, type Kind, kind } from "./wear-kind";
import { oldBottoms, oldOvers, oldTops } from "./wear-old";
import { overs } from "./wear-overs";
import { tops } from "./wear-tops";

const none: Kind = kind({ name: "none", label: "なし", colours: [] });
export const garments: Record<"top" | "over" | "bottom", Kind[]> = {
	top: [none, ...tops, ...oldTops],
	over: [none, ...overs, ...oldOvers],
	bottom: [none, ...bottoms, ...oldBottoms],
};
const hipPockets: Detail[] = [
	"slant",
	"coins",
	"cargo",
	"kangaroo",
	"lowFlaps",
	"fourPockets",
	"patchPockets",
	"welt",
];
/** Whether there is a pocket at the hips in any of what is worn. */
export const pocketed = (wear: Record<keyof typeof garments, string>) =>
	(["top", "over", "bottom"] as const).some((part) =>
		garments[part]
			.find(({ name }) => name === wear[part])
			?.details.some((it) => hipPockets.includes(it)),
	);
/** Whether the arms are bare from the shoulder on. */
export const sleeveless = (wear: Record<keyof typeof garments, string>) =>
	(["top", "over"] as const).every(
		(part) =>
			!garments[part].find(({ name }) => name === wear[part])?.top?.sleeve,
	);
/** An apron hangs over their lap. */
export const aproned = ({ top }: { top: string }) =>
	garments.top.some(
		({ name, details }) => name === top && details.includes("apron"),
	);

export const patterns: Choice[] = [
	{ name: "plain", label: "無地" },
	{ name: "stripes", label: "ボーダー" },
	{ name: "plaid", label: "チェック" },
	{ name: "dots", label: "水玉" },
	{ name: "flowers", label: "花柄" },
	{ name: "leaves", label: "リーフ柄" },
	{ name: "pinstripe", label: "ピンストライプ" },
	{ name: "tweed", label: "ツイード" },
	{ name: "denim", label: "デニム" },
	{ name: "cable", label: "ケーブル編み" },
	{ name: "uprights", label: "縦じま" },
	{ name: "splashed", label: "かすり" },
];
export const belts: Choice[] = [
	{ name: "none", label: "なし" },
	{ name: "brown", label: "茶の革" },
	{ name: "black", label: "黒の革" },
	{ name: "tan", label: "明るい革" },
	{ name: "cloth", label: "布ベルト" },
];
