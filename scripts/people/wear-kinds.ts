/** Every garment there is, and the other lists a choice is made from. */
import { worlds } from "./costumes";
import { bottoms } from "./wear-bottoms";
import {
	type Choice,
	type Detail,
	type Kind,
	kind,
	wrapped,
} from "./wear-kind";
import { overs } from "./wear-overs";
import { tops } from "./wear-tops";

const none: Kind = kind({ name: "none", label: "なし", colours: [] });
/** What is worn in one world only, after what may be seen in any. */
const far = (slot: "top" | "over" | "bottom") =>
	worlds.flatMap(({ garments }) => garments?.[slot] ?? []);
export const garments: Record<"top" | "over" | "bottom", Kind[]> = {
	top: [none, ...tops, ...far("top")],
	over: [none, ...overs, ...far("over")],
	bottom: [none, ...bottoms, ...far("bottom")],
};
/** What may be seen in more than one world. */
export const common = {
	top: [none, ...tops],
	over: [none, ...overs],
	bottom: [none, ...bottoms],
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
/** Whether something of it is open at the breast, or crossed over there: a hand goes in between. */
export const breasted = (wear: Record<"top" | "over", string>) =>
	(["top", "over"] as const).some((part) => {
		const { top: cut } =
			garments[part].find(({ name }) => name === wear[part]) ?? {};
		return !!cut && (!!cut.open || cut.collar === "crossed");
	});
/** An apron hangs over their lap. */
export const aproned = ({ top }: { top: string }) =>
	garments.top.some(
		({ name, details }) => name === top && details.includes("apron"),
	);
/** Cloth is wound round both legs down to the shins: no long step can be taken in it. */
export const wound = ({ top }: { top: string }) =>
	garments.top.some(
		({ name, top: cut }) =>
			name === top && cut && wrapped(cut) && cut.hem < 0.45,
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
	{ name: "gingham", label: "ギンガム" },
	{ name: "houndstooth", label: "千鳥格子" },
	{ name: "argyle", label: "アーガイル" },
	{ name: "checks", label: "市松" },
	{ name: "diagonal", label: "斜めじま" },
	{ name: "bands", label: "幾何の帯" },
	{ name: "paisley", label: "ペイズリー風" },
	{ name: "tieDye", label: "絞り染め" },
	{ name: "hemmed", label: "裾の花" },
];
export const belts: Choice[] = [
	{ name: "none", label: "なし" },
	{ name: "brown", label: "茶の革" },
	{ name: "black", label: "黒の革" },
	{ name: "tan", label: "明るい革" },
	{ name: "cloth", label: "布ベルト" },
];
