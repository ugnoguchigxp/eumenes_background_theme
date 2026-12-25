/** Glasses, jewellery and the like. */
import { dice, type Person } from "./asked";
import { metals } from "./choices";
import { facer } from "./extras-face";
import { bowTie, chain, necks, necktie, pearls, scarf } from "./extras-neck";
import { bangles, cuff, gloveEnds, watch, wrists } from "./extras-wrist";
import type { Model } from "./model";
import type { Made } from "./person";
import type { Piece } from "./piece";
import type { Rig } from "./rig";
import type { Use } from "./shoes";
import type { Choice } from "./wear";

export interface Extra extends Choice {
	/** What it is worn to. */
	wear: Use[];
	/** Usually women -1, men 1, both 0. */
	sex: -1 | 0 | 1;
}
const every: Use[] = ["formal", "casual", "work", "sport"];
const one = (
	name: string,
	label: string,
	sex: Extra["sex"] = 0,
	wear: Use[] = every,
): Extra => ({ name, label, sex, wear });
const none = one("none", "なし");

export const extras: Record<
	"glasses" | "earrings" | "watch" | "necklace" | "gloves",
	Extra[]
> = {
	glasses: [
		none,
		one("round", "丸めがね"),
		one("rimlessRound", "細い丸めがね", 0, ["formal", "work", "casual"]),
		one("square", "四角いめがね"),
		one("thinSquare", "細い四角めがね", 0, ["formal", "work", "casual"]),
		one("half", "ハーフリム", 0, ["formal", "work", "casual"]),
		one("sunglasses", "サングラス", 0, ["casual", "sport"]),
	],
	earrings: [
		none,
		one("studs", "ピアス", 0),
		one("hoops", "フープ", -1, ["casual", "formal"]),
		one("drops", "ゆれるピアス", -1, ["formal", "casual"]),
	],
	gloves: [
		none,
		one("gloves", "手袋"),
		one("workGloves", "作業用の手袋", 0, ["work"]),
		one("longGloves", "長い手袋", -1, ["formal"]),
	],
	watch: [
		none,
		one("watch", "腕時計", 0, ["formal", "casual", "work", "sport"]),
		one("bangles", "バングル", -1, ["casual", "formal"]),
		one("both", "腕時計とバングル", -1, ["casual", "formal"]),
	],
	necklace: [
		none,
		one("chain", "ペンダント", 0, ["casual", "formal"]),
		one("pearls", "真珠", -1, ["formal"]),
		one("tie", "ネクタイ", 1, ["formal", "work"]),
		one("bowTie", "蝶ネクタイ", 1, ["formal"]),
		one("scarf", "スカーフ", 0, ["casual", "formal", "work"]),
	],
};

const [gold, silver] = [metals[0], metals[2]];
const stones = ["#ece6da", "#4f817d", "#93545a", "#566a92", "#c3a062"];
const ties = ["#35405e", "#6e3038", "#3f5446", "#4b4a50", "#8a6a3c", "#566b8a"];
const scarves = [
	"#a86a62",
	"#8d8a5e",
	"#6b7f93",
	"#b59a74",
	"#7c5f7a",
	"#8f4f42",
];
const straps = ["#3b2d26", "#2b2725", "#7a5238", "#8e9096"];

/** `worn` is what a necklace lies on. */
export function adorner(model: Model, rig: Rig) {
	const face = facer(model, rig);
	const wrist = wrists(model, rig);
	const neckline = necks(model, rig);

	function arms(made: Made, person: Person, worn: Piece[]) {
		const { watch: kind, gloves, glovesColour } = person.wear;
		const d = dice(person.seed * 131 + 3);
		const [metal, strap] = [d.of([gold, silver, silver]), d.of(straps)];
		const count = 1 + Math.floor(d.next() * 3);
		const dial = d.of(["#e9e5da", "#e9e5da", "#e9e5da", "#33394a"]);
		const own = [metal, d.of(metals), d.of(stones)];
		// Some watches are smart ones, and some wear bangles on both arms.
		const [smart, twice] = [d.next() < 0.3, d.next() < 0.25];
		const out: (Piece | undefined)[] = [];
		// Under gloves nothing else is seen at the wrists.
		if (gloves in gloveEnds)
			return [
				cuff(
					([1, -1] as const).map((g) => wrist(made, worn, g)),
					gloves,
					glovesColour,
				),
			];
		if (kind === "watch" || kind === "both") {
			const colours: [string, string, string] = smart
				? ["#20242c", "#2e2d30", "#2b2a2e"]
				: [dial, metal, strap];
			out.push(watch(wrist(made, worn, 1), smart, colours));
		}
		if (kind === "bangles" || kind === "both") {
			const sides: (1 | -1)[] = kind === "bangles" && twice ? [1, -1] : [-1];
			out.push(
				bangles(
					sides.map((g) => wrist(made, worn, g)),
					count,
					own,
				),
			);
		}
		return out;
	}

	function neck(made: Made, person: Person, worn: Piece[]) {
		const kind = person.wear.necklace;
		if (!extras.necklace.some((c) => c.name === kind && c !== none)) return;
		const d = dice(person.seed * 131 + 5);
		// All but a scarf goes under whatever is worn open over the shirt.
		const under = kind !== "scarf";
		const layers = worn.filter(
			(p) => !under || !(p.name === "over" || p.name === person.wear.over),
		);
		const line = neckline(made, layers);
		if (kind === "chain") return chain(line, d.of(metals), d.of(stones));
		if (kind === "pearls") return pearls(line, "#e9e3d8");
		if (kind === "tie")
			return necktie(line, d.of(ties), "#c9c2b2", d.next() < 0.4);
		// A bow is as dark as what is worn round it.
		if (kind === "bowTie") return bowTie(line, d.of(ties.slice(0, 4)));
		return scarf(line, d.of(scarves), "#d8d0c0");
	}

	return (made: Made, person: Person, worn: Piece[]): Piece[] => {
		const { wear, seed } = person;
		const stone = dice(seed * 131 + 7).of(stones);
		return [
			...face.glasses(made, wear.glasses, wear.frameColour),
			face.earrings(
				made,
				wear.earrings,
				[wear.jewelColour, stone],
				wear.jewelSize,
			),
			...arms(made, person, worn),
			neck(made, person, worn),
		].filter((p) => p !== undefined);
	};
}
