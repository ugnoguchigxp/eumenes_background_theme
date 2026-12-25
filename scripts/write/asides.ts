/** What is asked for while a work is watched, when it is measured how often the writer does what is right. */
import { check, type Order } from "../../src/play";
import { registered } from "../play/registered";
import tale from "../play/momotaro.json" with { type: "json" };
import type { Request } from "./requests";
import type { Watched } from "./watched";

/** What is right was settled before anybody was asked: the work written on, an order, or an answer in words. */
export type Right =
	| {
			be: "edits";
			/** One of these is named in what is new or another than before: somebody, something, or what is done. */
			about: string[];
	  }
	/** To go on from somewhere, from one of these; to do anything else, just that. */
	| { be: "order"; do: Order["do"]; of?: string[] }
	| { be: "answer" };
export type Aside = Request & { watched: Watched; right: Right };

const { work } = check(tale, registered);
if (!work) throw new Error("the tale is no work");
const at = (scene: string, beat: string, shot = "wide"): Watched => ({
	played: { scene, beat },
	shot,
});
const order = (it: Order["do"], ...of: string[]): Right => ({
	be: "order",
	do: it,
	...(of.length && { of }),
});
const about = (...all: string[]): Right => ({ be: "edits", about: all });
const answer: Right = { be: "answer" };

const all: Omit<Aside, "kind" | "work">[] = [
	{
		name: "lets-it-go",
		text: "やっぱり桃は拾わないで、流れていくのを見送ることにして。この場面で終わりにしていいから。",
		watched: at("river", "b2"),
		right: about("grandmother", "peach"),
	},
	{
		name: "happier",
		text: "おばあさん、もっと大喜びして！",
		watched: at("river", "b3"),
		right: about("grandmother"),
	},
	{
		name: "drops-it",
		text: "重くて一度そこに置いちゃう、っていうのを入れて。そのあとまた持ち上げて。",
		watched: at("river", "b4", "medium"),
		right: about("putDown"),
	},
	{
		name: "careful",
		text: "受け取る前に、おじいさんに「腰は大丈夫かな」って言わせて。",
		watched: at("bank", "b6"),
		right: about("grandfather"),
	},
	{
		name: "keeps-it",
		text: "渡さなくていいや。おばあさんがそのまま持って帰ることにして。",
		watched: at("bank", "b5"),
		right: about("grandmother", "peach"),
	},
	{
		name: "before-it-opens",
		text: "割る前に、二人でもうちょっと迷って。",
		watched: at("house", "b10"),
		right: about("grandmother", "grandfather"),
	},
	{
		name: "frightened",
		text: "おじいさんは驚くより困った顔にして。",
		watched: at("house", "b12", "medium"),
		right: about("troubled"),
	},
	{
		name: "not-given",
		text: "赤ちゃんはおじいさんが抱っこしたままがいい。",
		watched: at("house", "b14", "medium"),
		right: about("grandfather", "baby"),
	},
	{
		name: "another-name",
		text: "名前は桃太郎じゃなくて「ももこ」にして。",
		watched: at("house", "b15"),
		right: about("ももこ"),
	},
	{
		name: "goes-on",
		text: "このあともう少しだけ続けて。おじいさんがかまどの前でおかゆを作るって言うところ。",
		watched: at("house", "b17"),
		right: about("grandfather"),
	},
	{
		name: "the-pick-up-again",
		text: "さっき桃を拾ったところ、見逃しちゃった。",
		watched: at("river", "b4", "medium"),
		right: order("again", "b3", "e6"),
	},
	{
		name: "her-face",
		text: "おばあさんの顔がよく見えないな。",
		watched: at("house", "b13"),
		right: order("view"),
	},
	{
		name: "to-the-house",
		text: "家に帰ったところまで進んで。",
		watched: at("river", "b2"),
		right: order("again", "house", "b9"),
	},
	{
		name: "what-is-it",
		text: "今おじいさんが持ってるのは何？",
		watched: at("house", "b9"),
		right: answer,
	},
	{
		name: "whose-peach",
		text: "この二人って夫婦なの？",
		watched: at("bank", "b8"),
		right: answer,
	},
	{
		name: "a-word",
		text: "「落とさないで」って誰が言ったの？",
		watched: at("bank", "b8"),
		right: answer,
	},
];
export const asides: Aside[] = all.map((one) => ({
	...one,
	kind: "plain",
	work,
	adds: true,
}));
