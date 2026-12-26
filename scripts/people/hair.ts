/** Hair, hats and full beards, grown on a person's own head. */
import { randomOf } from "../../src/algorithms/random";
import type { Person } from "./asked";
import { hairs, undyed } from "./choices";
import { beardArt, hairArt } from "./hair-art";
import { bearded } from "./hair-beard";
import { clumped, clumps, puffed, puffs } from "./hair-curls";
import { cuts, grown } from "./hair-cuts";
import { covers, hatted, pressed, tucks } from "./hair-hats";
import { shapes } from "./hat-shapes";
import { headReader, type Skull } from "./hair-head";
import { solids } from "./hair-mesh";
import { tied } from "./hair-tied";
import type { Hairline } from "./hairline";
import type { Model } from "./model";
import type { Made } from "./person";
import type { Art, Piece } from "./piece";
import type { Rig } from "./rig";

export interface Hairdo extends Hairline {
	/** One of `hairKinds`; "buzz" is only painted on. */
	kind: string;
	/** Longer or shorter and fuller or flatter than the kind is, -1 to 1. */
	long: number;
	full: number;
	/** Where it parts: -1 the person's right, 0 the middle, 1 the left. */
	part: number;
	/** Short side part, 0 to 1. Move the roots toward the temple, lift the forelock, or brush it across. */
	partDepth: number;
	frontLift: number;
	sweep: number;
	/** How far the hair in front hangs over the brow, -1 to 1. */
	fringe: number;
	hat: string;
	hatColour: string;
	/** Grey strands among the others, 0 to 1. */
	grey: number;
}
export const plainHair: Hairdo = {
	kind: "buzz",
	long: 0,
	full: 0,
	part: 0,
	partDepth: 0,
	frontLift: 0,
	sweep: 0,
	fringe: 0,
	line: 0,
	recess: 0,
	bald: "none",
	hat: "none",
	hatColour: "#5b6b78",
	grey: 0,
};
interface HairKind {
	name: string;
	label: string;
	/** How usual it is for women and for men, 0 to 1. */
	women: number;
	men: number;
	ages: [from: number, to: number];
	/** How tightly the hair it suits curls, 0 (straight) to 1 (coiled): as an origin's `coily`. */
	coily: [from: number, to: number];
}
const worn = (
	name: string,
	label: string,
	[women, men]: [number, number],
	ages: HairKind["ages"],
	coily: HairKind["coily"],
): HairKind => ({ name, label, women, men, ages, coily });
export const hairKinds: HairKind[] = [
	worn("buzz", "坊主", [0.05, 0.7], [18, 99], [0, 1]),
	worn("short", "短髪", [0.1, 1], [18, 99], [0, 0.6]),
	worn("sidePart", "七三", [0, 0.8], [18, 99], [0, 0.5]),
	worn("quiff", "立ち上げ", [0, 0.6], [18, 55], [0, 0.6]),
	worn("undercut", "ツーブロック", [0.05, 0.7], [18, 45], [0, 0.6]),
	worn("curtain", "センター分け", [0.1, 0.6], [18, 40], [0, 0.4]),
	worn("messy", "無造作", [0.1, 0.7], [18, 55], [0, 0.6]),
	worn("waves", "くせ毛の無造作", [0.2, 0.6], [18, 50], [0.05, 0.7]),
	worn("sweptWaves", "横に流した波", [0.05, 0.9], [18, 75], [0, 0.65]),
	worn("sweptBack", "後ろ流しの短髪", [0.05, 0.8], [20, 85], [0, 0.6]),
	worn("backWaves", "後ろへ流した波", [0.05, 0.7], [20, 80], [0, 0.65]),
	worn("mediumWaves", "中くらいの波", [0.35, 0.4], [18, 60], [0.05, 0.7]),
	worn("pixie", "ピクシー", [0.6, 0], [18, 90], [0, 0.6]),
	worn("bob", "ボブ", [1, 0.02], [18, 90], [0, 0.55]),
	worn("bangsBob", "前髪ボブ", [0.8, 0], [18, 62], [0, 0.4]),
	worn("shoulder", "肩まで", [0.9, 0.1], [18, 62], [0, 0.55]),
	worn("wavyBob", "ゆるい波のボブ", [0.8, 0.03], [18, 70], [0.05, 0.6]),
	worn("long", "長い直毛", [1, 0.08], [18, 62], [0, 0.45]),
	worn("longWaves", "長いウェーブ", [0.8, 0.05], [18, 62], [0.1, 0.75]),
	worn("curly", "巻き毛の短髪", [0.2, 0.6], [18, 70], [0.25, 0.85]),
	worn("tightCurls", "細かい短めカール", [0.15, 0.65], [18, 65], [0.25, 0.85]),
	worn("fluffy", "ふわふわの巻き毛", [0.6, 0.15], [18, 70], [0.25, 0.8]),
	worn("bigCurls", "長い巻き毛", [0.6, 0.05], [18, 65], [0.25, 1]),
	worn("cloudCurls", "まるく広がる巻き毛", [0.6, 0.1], [18, 70], [0.25, 1]),
	worn("shortAfro", "短いアフロ", [0.5, 0.9], [18, 99], [0.75, 1]),
	worn("afro", "アフロ", [0.5, 0.4], [18, 65], [0.75, 1]),
	worn("elder", "ふんわり高齢", [0.6, 0.8], [60, 99], [0, 0.6]),
	worn("wildElder", "広がるボサボサ髪", [0.1, 0.35], [40, 99], [0.1, 0.7]),
	worn("bun", "おだんご", [0.9, 0.1], [18, 99], [0, 1]),
	worn("looseBun", "ゆるい低いおだんご", [0.8, 0.03], [18, 80], [0, 0.8]),
	worn("slick", "ひっつめ", [0.7, 0.1], [18, 99], [0, 1]),
	worn("ponytail", "ポニーテール", [0.9, 0.05], [18, 60], [0, 0.75]),
	worn("lowTail", "低いひとつ結び", [0.5, 0.1], [18, 80], [0, 0.75]),
	worn("pigtails", "二つ編み", [0.5, 0], [18, 36], [0, 0.85]),
	worn("braid", "一本編み", [0.5, 0], [18, 66], [0, 0.8]),
	worn("shortLocs", "短いロックス", [0.15, 0.6], [18, 58], [0.75, 1]),
	worn("twists", "短いツイスト", [0.2, 0.7], [18, 60], [0.75, 1]),
	worn("longLocs", "長いロックス", [0.5, 0.3], [18, 60], [0.75, 1]),
];
export const hats: { name: string; label: string }[] = [
	{ name: "none", label: "なし" },
	{ name: "beanie", label: "ニット帽" },
	{ name: "flatCap", label: "ハンチング" },
	{ name: "hijab", label: "ヒジャブ" },
	{ name: "turban", label: "ターバン" },
	{ name: "kerchief", label: "手ぬぐいのかぶりもの" },
	{ name: "headband", label: "手ぬぐいの鉢巻き" },
	...Object.entries(shapes).map(([name, { label }]) => ({ name, label })),
	{ name: "veil", label: "ベール" },
	{ name: "hood", label: "頭巾" },
];
export { fullBeards } from "./hair-beard";

/**
 * How far these leave the forehead open, in steps of a hairline: drawn hair springs from high on the
 * brow, so that a parting shows as a peak over it.
 */
const open: Partial<Record<string, number>> = {
	waves: 3.6,
	sweptWaves: 3.6,
	mediumWaves: 3.4,
	curtain: 3.6,
	backWaves: 1.6,
	sweptBack: 1.8,
	pixie: 3.2,
	bob: 3.6,
	bangsBob: 3,
	wavyBob: 3.6,
	elder: 9,
	wildElder: 3.6,
	sidePart: 2.6,
	shoulder: 3.4,
	long: 3.4,
	longWaves: 3.4,
	curly: 3.2,
	tightCurls: 2.2,
	bigCurls: 3.6,
	cloudCurls: 3.4,
	shortAfro: 1.6,
	shortLocs: 3.2,
	twists: 3.2,
	fluffy: 3.6,
	afro: 1,
	longLocs: 3,
	bun: 2.2,
	looseBun: 3.4,
	pigtails: 3.2,
	braid: 3.2,
	ponytail: 1.8,
	lowTail: 1.8,
	slick: 1.4,
};
/** The hairline as this kind of hair has it: for what grows, and for what is painted on the scalp. */
export const grownFrom = (how: Hairdo): Hairdo =>
	/^(none|headband|crown|veil)$/.test(how.hat)
		? { ...how, line: how.line + (open[how.kind] ?? 0) }
		: how;

/** The hair of one kind on a head. */
function headOfHair(skull: Skull, person: Person, art: Art): Piece[] {
	const how = grownFrom(person.hair);
	const name = tucks(how.hat, how.kind) ? "looseBun" : how.kind;
	if (name === "buzz" || covers(how.hat)) return [];
	const next = randomOf(person.seed, 131);
	const under = pressed(skull, how.hat);
	const all = solids(under);
	if (name in cuts)
		grown(all, under, how, cuts[name as keyof typeof cuts], next);
	else if (name in puffs)
		puffed(all, under, how, puffs[name as keyof typeof puffs], next);
	else if (name in clumps)
		clumped(all, under, how, clumps[name as keyof typeof clumps], next);
	else tied[name]?.(all, under, how, next);
	return all.piece("hair", art);
}

/** `worn` is what the hair has to lie on: the clothes. */
export function hairdresser(model: Model, rig: Rig) {
	const read = headReader(model, rig);
	return (made: Made, person: Person, worn: Piece[]): Piece[] => {
		const how = person.hair;
		const skull = read(made, worn);
		const colour = hairs[person.look.hair][1];
		const art = hairArt(
			colour,
			how.grey,
			how.kind in puffs
				? "curled"
				: /Locs$|^twists$/.test(how.kind)
					? "twisted"
					: "smooth",
		);
		return [
			...headOfHair(skull, person, art),
			...bearded(
				skull,
				person.look.beard,
				hairArt(undyed(person.look.hair), how.grey, "smooth"),
				beardArt(undyed(person.look.hair), how.grey),
			),
			...hatted(skull, how),
		];
	};
}
