/** What is asked for with something in it that people put on, with a face that is hidden, or with somebody who is beaten for good. */
import { cobbled } from "./ground-requests";
import type { Request } from "./requests";

export const wearingRequests: Request[] = [
	{
		name: "wearing-necklace",
		kind: "plain",
		text: "夕方の庭の橋で、女神が弟の首に金の首飾りを掛けてあげる場面をお願いします。弟は少しいやがりますが、似合うと言われて照れます。",
		uses: ["put-on"],
		needs: ["say"],
		stage: "garden-pond",
		wants: { prop: "necklace" },
	},
	{
		name: "wearing-veil-lifted",
		kind: "plain",
		text: "夜の石畳の広場で結婚式。花嫁はベールで顔を隠しています。花婿がベールをめくると、花嫁の目が怒りで燃えていて、花婿は腰を抜かします。",
		uses: ["lift"],
		shows: ["blazing", "down"],
		stage: cobbled,
		wants: { prop: "veil" },
	},
	{
		name: "wearing-veil-hides",
		kind: "plain",
		text: "駅のホームで、有名な女優が人に気づかれないように、自分でベールをかぶって顔を隠します。友達がすぐに気づいて笑う、短い話。",
		uses: ["put-on"],
		needs: ["say"],
		stage: "station-platform",
		wants: { prop: "veil" },
	},
	{
		name: "wearing-struck-down",
		kind: "plain",
		text: "夜の石畳の広場で、雷の神が悪い王に雷を落とします。王は仰向けに倒れて、もう起き上がりません。神がひとこと言って終わり。",
		casts: ["thunder"],
		shows: ["flat"],
		needs: ["say"],
		stage: cobbled,
	},
	{
		name: "wearing-taken-off",
		kind: "plain",
		text: "お寺の縁側で、花嫁が自分でベールを外して、うれしそうな顔を母親に見せます。母親が泣き笑いで話しかけます。",
		uses: ["take-off"],
		needs: ["say"],
		stage: "temple-veranda",
		wants: { prop: "veil" },
	},
];
