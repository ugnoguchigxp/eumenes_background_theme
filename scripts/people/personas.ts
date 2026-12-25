/** Who goes about in what: the hair and clothes that belong together, for people nobody has dressed by hand. */
import type { dice } from "./asked";
import { type Hairdo, hairKinds } from "./hair";
import type { Outfit } from "./outfit";

type Dice = ReturnType<typeof dice>;
/** Names out of the lists; the same name more than once comes up more often. */
interface Set {
	top: string[];
	/** With how many of ten people something goes over it. */
	over?: [often: number, names: string[]];
	bottom: string[];
	shoes: string[];
	patterns?: string[];
}
interface Persona {
	name: string;
	label: string;
	ages: [from: number, to: number];
	/** How usual for women and for men. */
	often: [women: number, men: number];
	women?: Set;
	men?: Set;
	/** Hats, for so many of ten. */
	hat?: [often: number, names: string[]];
	/** What of these goes with it, for so many of ten each. */
	necklace?: [often: number, women: string[], men: string[]];
	belt?: boolean;
	/** Colours held together: the over and the bottom in one. */
	suit?: boolean;
	fit?: [low: number, high: number];
}

const casualShoes = ["sneakers", "sneakers", "runners", "slipOns"];
export const personas: Persona[] = [
	{
		name: "everyday",
		label: "ふだん着",
		ages: [18, 60],
		often: [8, 10],
		women: {
			top: ["tee", "teeTucked", "longTee", "sweater", "shirtRolled", "blouse"],
			over: [3, ["cardigan", "denimJacket", "longCardigan"]],
			bottom: ["straight", "slim", "wide", "palazzo", "longSkirt"],
			shoes: [...casualShoes, "flats", "ankleBoots"],
			patterns: ["plain", "plain", "stripes", "flowers"],
		},
		men: {
			top: ["tee", "longTee", "shirtRolled", "sweatshirt", "shirt"],
			over: [3, ["denimJacket", "cardigan", "workJacket"]],
			bottom: ["straight", "chinos", "straight", "slim"],
			shoes: [...casualShoes, "workBoots"],
			patterns: ["plain", "plain", "stripes", "plaid"],
		},
		belt: true,
	},
	{
		name: "student",
		label: "学生",
		ages: [18, 26],
		often: [6, 6],
		women: {
			top: ["hoodie", "sweatshirt", "sweater", "tee", "shirt"],
			over: [3, ["denimJacket", "trackJacket", "cardigan"]],
			bottom: ["pleatedSkirt", "shortSkirt", "wide", "slim", "straight"],
			shoes: ["sneakers", "sneakers", "loafers", "ankleBoots"],
			patterns: ["plain", "plain", "stripes"],
		},
		men: {
			top: ["hoodie", "hoodie", "sweatshirt", "tee", "longTee"],
			over: [3, ["denimJacket", "trackJacket", "parka"]],
			bottom: ["sweatpants", "wide", "straight", "slim"],
			shoes: ["sneakers", "sneakers", "runners"],
			patterns: ["plain", "plain", "stripes"],
		},
		fit: [0, 0.8],
	},
	{
		name: "office",
		label: "勤め人",
		ages: [23, 64],
		often: [6, 6],
		women: {
			top: ["blouse", "shirtTucked", "turtleneck"],
			over: [8, ["blazer"]],
			bottom: ["slim", "straight", "pleatedSkirt", "culottes"],
			shoes: ["flats", "loafers", "flats"],
		},
		men: {
			top: ["shirtTucked", "shirtTucked", "shirtVest"],
			over: [9, ["blazer"]],
			bottom: ["slim", "straight"],
			shoes: ["leather", "leather", "loafers"],
			patterns: ["plain", "plain", "pinstripe"],
		},
		necklace: [6, ["chain", "pearls"], ["tie", "tie", "bowTie"]],
		suit: true,
		belt: true,
		fit: [-0.4, 0.2],
	},
	{
		name: "smart",
		label: "きれいめ",
		ages: [22, 70],
		often: [5, 5],
		women: {
			top: ["turtleneck", "sweater", "blouse"],
			over: [5, ["trench", "longCoat", "longCardigan"]],
			bottom: ["slim", "palazzo", "culottes", "longSkirt", "straight"],
			shoes: ["loafers", "ankleBoots", "flats", "tallBoots"],
		},
		men: {
			top: ["turtleneck", "sweater", "shirtTucked"],
			over: [6, ["longCoat", "blazer", "waistcoat", "trench"]],
			bottom: ["chinos", "straight", "slim"],
			shoes: ["leather", "loafers", "ankleBoots"],
		},
		necklace: [3, ["chain"], ["scarf"]],
		belt: true,
		fit: [-0.3, 0.3],
	},
	{
		name: "preppy",
		label: "学者風",
		ages: [19, 75],
		often: [2, 4],
		women: {
			top: ["shirt"],
			over: [10, ["knitVest", "cardigan"]],
			bottom: ["pleatedSkirt", "chinos", "straight"],
			shoes: ["loafers", "loafers", "sneakers"],
			patterns: ["plain", "stripes"],
		},
		men: {
			top: ["shirt"],
			over: [10, ["knitVest", "cardigan", "waistcoat"]],
			bottom: ["chinos", "straight"],
			shoes: ["loafers", "leather", "sneakers"],
			patterns: ["plain", "plaid"],
		},
		necklace: [2, [], ["bowTie", "tie"]],
		belt: true,
	},
	{
		name: "dress",
		label: "ワンピース",
		ages: [18, 80],
		often: [9, 0],
		women: {
			top: ["gatheredDress", "wrapDress", "looseDress"],
			over: [2, ["denimJacket", "cardigan"]],
			bottom: ["none"],
			shoes: ["flats", "sandals", "ankleBoots", "sneakers"],
			patterns: ["plain", "flowers", "leaves", "dots", "plain"],
		},
		necklace: [4, ["chain", "pearls"], []],
	},
	{
		name: "sari",
		label: "サリー",
		ages: [20, 80],
		often: [1, 0],
		women: {
			top: ["sari"],
			bottom: ["none"],
			shoes: ["sandals", "flats"],
			patterns: ["plain", "dots", "flowers"],
		},
		necklace: [6, ["chain", "pearls"], []],
	},
	{
		name: "worker",
		label: "作業着",
		ages: [20, 66],
		often: [2, 5],
		women: {
			top: ["longTee", "tee", "shirtRolled"],
			over: [3, ["workJacket", "vest"]],
			bottom: ["jumpsuit", "overalls", "cargo"],
			shoes: ["workBoots"],
			patterns: ["plain", "stripes"],
		},
		men: {
			top: ["longTee", "tee", "shirtRolled"],
			over: [4, ["workJacket", "vest"]],
			bottom: ["jumpsuit", "cargo", "overalls", "chinos"],
			shoes: ["workBoots"],
			patterns: ["plain", "plaid"],
		},
		hat: [2, ["beanie"]],
		belt: true,
	},
	{
		name: "hiker",
		label: "山歩き",
		ages: [20, 78],
		often: [3, 4],
		women: {
			top: ["longTee", "sweater", "shirt"],
			over: [9, ["parka", "vest"]],
			bottom: ["cargo", "slim", "chinos"],
			shoes: ["workBoots", "runners"],
			patterns: ["plain", "plaid", "stripes"],
		},
		men: {
			top: ["shirt", "longTee"],
			over: [9, ["parka", "vest", "vest"]],
			bottom: ["cargo", "chinos"],
			shoes: ["workBoots"],
			patterns: ["plaid", "plain"],
		},
		hat: [4, ["beanie"]],
		belt: true,
	},
	{
		name: "sport",
		label: "運動",
		ages: [18, 60],
		often: [4, 4],
		women: {
			top: ["tank", "tee", "longTee"],
			over: [4, ["trackJacket"]],
			bottom: ["slim", "sportShorts", "sweatpants"],
			shoes: ["runners"],
		},
		men: {
			top: ["tee", "tank", "sweatshirt"],
			over: [4, ["trackJacket"]],
			bottom: ["sportShorts", "sweatpants", "sweatpants"],
			shoes: ["runners"],
		},
		suit: true,
	},
	{
		name: "summer",
		label: "夏の休日",
		ages: [18, 75],
		often: [4, 5],
		women: {
			top: ["tank", "printShirt", "blouse", "tunic"],
			bottom: ["shorts", "culottes", "longSkirt", "palazzo"],
			shoes: ["sandals", "sandals", "slipOns"],
			patterns: ["plain", "flowers", "leaves"],
		},
		men: {
			top: ["printShirt", "printShirt", "tee"],
			bottom: ["shorts", "chinos", "shorts"],
			shoes: ["sandals", "slipOns", "sneakers"],
			patterns: ["leaves", "flowers", "leaves", "plain"],
		},
	},
	{
		name: "leather",
		label: "革ジャン",
		ages: [19, 55],
		often: [2, 3],
		women: {
			top: ["tee", "tank", "turtleneck"],
			over: [10, ["leatherJacket"]],
			bottom: ["slim", "slim", "shortSkirt"],
			shoes: ["ankleBoots", "workBoots"],
		},
		men: {
			top: ["tee", "turtleneck"],
			over: [10, ["leatherJacket"]],
			bottom: ["slim", "straight"],
			shoes: ["ankleBoots", "workBoots"],
		},
		fit: [-0.5, 0],
	},
	{
		name: "crafts",
		label: "手仕事",
		ages: [20, 60],
		often: [4, 2],
		women: {
			top: ["longTee", "sweater", "tee"],
			bottom: ["overalls", "jumpsuit", "overalls"],
			shoes: ["sneakers", "workBoots", "slipOns"],
			patterns: ["stripes", "stripes", "plain"],
		},
		men: {
			top: ["longTee", "tee"],
			bottom: ["overalls"],
			shoes: ["workBoots", "sneakers"],
			patterns: ["stripes", "plain"],
		},
		hat: [3, ["beanie"]],
	},
	{
		name: "embroidered",
		label: "刺しゅうの服",
		ages: [20, 80],
		often: [3, 1],
		women: {
			top: ["embroidered", "tunic"],
			over: [2, ["longCardigan"]],
			bottom: ["borderSkirt", "longSkirt", "wide", "straight"],
			shoes: ["sandals", "flats", "ankleBoots"],
		},
		men: {
			top: ["embroidered"],
			bottom: ["chinos", "wide"],
			shoes: ["sandals", "slipOns"],
		},
		necklace: [4, ["chain"], []],
	},
	{
		name: "street",
		label: "重ね着の街着",
		ages: [18, 38],
		often: [4, 5],
		women: {
			top: ["hoodie", "tee", "sweatshirt"],
			over: [5, ["parka", "denimJacket", "trackJacket"]],
			bottom: ["wide", "cargo", "shortSkirt"],
			shoes: ["sneakers", "workBoots", "runners"],
		},
		men: {
			top: ["hoodie", "tee", "sweatshirt"],
			over: [5, ["parka", "denimJacket", "trackJacket"]],
			bottom: ["wide", "cargo", "sweatpants"],
			shoes: ["sneakers", "workBoots", "runners"],
		},
		hat: [3, ["beanie"]],
		fit: [0.2, 1],
	},
	{
		name: "elder",
		label: "年配のふだん着",
		ages: [60, 99],
		often: [14, 14],
		women: {
			top: ["blouse", "sweater", "tunic", "shirt"],
			over: [6, ["cardigan", "cardigan", "longCardigan", "vest"]],
			bottom: ["straight", "longSkirt", "chinos"],
			shoes: ["loafers", "slipOns", "flats"],
			patterns: ["plain", "flowers", "dots"],
		},
		men: {
			top: ["shirt", "shirt", "sweater"],
			over: [7, ["cardigan", "vest", "waistcoat", "knitVest"]],
			bottom: ["chinos", "straight"],
			shoes: ["leather", "loafers", "slipOns"],
			patterns: ["plaid", "plain", "stripes"],
		},
		hat: [2.5, ["flatCap"]],
		belt: true,
	},
	{
		name: "headscarf",
		label: "ヒジャブ",
		ages: [18, 80],
		often: [2, 0],
		women: {
			top: ["tunic", "blouse", "sweater"],
			over: [7, ["longCardigan", "longCoat"]],
			bottom: ["wide", "longSkirt", "straight"],
			shoes: ["flats", "sneakers", "loafers"],
		},
		hat: [10, ["hijab"]],
	},
	{
		name: "turban",
		label: "ターバン",
		ages: [20, 85],
		often: [0, 1],
		men: {
			top: ["shirt", "shirtTucked"],
			over: [8, ["waistcoat", "blazer"]],
			bottom: ["straight", "chinos"],
			shoes: ["leather", "sandals", "loafers"],
		},
		hat: [10, ["turban"]],
	},
	{
		name: "kilt",
		label: "キルト",
		ages: [20, 70],
		often: [0, 0.5],
		men: {
			top: ["sweater", "shirtRolled"],
			over: [3, ["waistcoat"]],
			bottom: ["shortSkirt"],
			shoes: ["workBoots"],
		},
	},
];

const jeanCuts = new Set(["straight", "slim", "wide", "overalls", "shorts"]);
const denims = ["#4c658c", "#8ea6c2", "#333c5c", "#4c658c", "#3b3b42"];
const knotted = /[bB]un$|[tT]ails?$|braid/;
const tweeds = new Set(["blazer", "longCoat", "waistcoat"]);

const light = (hex: string) => {
	const [r, g, b] = [1, 3, 5].map((i) =>
		Number.parseInt(hex.slice(i, i + 2), 16),
	) as [number, number, number];
	return (0.3 * r + 0.59 * g + 0.11 * b) / 255;
};
export interface About {
	sex: number;
	age: number;
	coily: number;
}
/** What the lists say of a garment by its name. */
export interface Closet {
	colours: (name: string) => string[];
	trims: (name: string) => string[];
	dress: (name: string) => boolean;
	alone: (name: string) => boolean;
}

/** Hair and clothes for somebody. The same dice give the same ones; every throw is made for everybody. */
export function dressedAs(d: Dice, about: About, closet: Closet) {
	const { sex, age, coily } = about;
	const man = sex > 0;
	const usual = personas.map(({ ages, often, women, men }) =>
		age < ages[0] || age > ages[1] || !(man ? men : women)
			? 0
			: often[man ? 1 : 0],
	);
	const pick = <T>(list: T[], much: number[]) => {
		let left = d.next() * much.reduce((a, b) => a + b, 0);
		return list.find((_, i) => (left -= much[i]!) < 0) ?? list[0]!;
	};
	const who = pick(personas, usual);
	const set = (man ? who.men : who.women)!;
	const top = d.of(set.top);
	const [mayOver, over] = [d.next() * 10, d.of(set.over?.[1] ?? ["none"])];
	const bottom = d.of(set.bottom);
	const worn = {
		top: closet.alone(bottom) ? "none" : top,
		over: mayOver < (set.over?.[0] ?? 0) ? over : "none",
		bottom: closet.dress(top) ? "none" : bottom,
		shoes: d.of(set.shoes),
	};
	/** A colour of the garment's own that stands apart from the one beside it. */
	const apart = (name: string, from: string | undefined, by: number) => {
		const all = closet.colours(name);
		const first = d.next();
		if (!all.length) return;
		const some = from
			? all.filter((it) => Math.abs(light(it) - light(from)) >= by)
			: all;
		const list = some.length ? some : all;
		return list[Math.floor(first * list.length)]!;
	};
	const [mayJeans, woven, blue] = [d.next(), d.next(), d.of(denims)];
	const jeans = !who.suit && jeanCuts.has(worn.bottom) && mayJeans < 0.55;
	const dyed = apart(worn.bottom, undefined, 0) ?? "#4b5058";
	const bottomColour = jeans ? blue : dyed;
	const topColour =
		apart(worn.top, worn.bottom === "none" ? undefined : bottomColour, 0.15) ??
		"#ece9e1";
	const own = apart(worn.over, topColour, 0.14) ?? bottomColour;
	const matched = d.next() < 0.75;
	const suited = !!who.suit && worn.over !== "none" && matched;
	const shoeColour = apart(worn.shoes, undefined, 0) ?? "#4a3a30";
	const trims = closet.trims(worn.shoes);
	const trim = d.next();
	const [low, high] = who.fit ?? [-0.3, 0.5];
	const cloth = woven < 0.16 ? "pinstripe" : woven < 0.34 ? "tweed" : "plain";
	const skirt = !worn.bottom.endsWith("Skirt")
		? "plain"
		: who.name === "kilt" || woven > 0.75
			? "plaid"
			: woven > 0.6
				? "flowers"
				: "plain";
	const jewels = who.necklace ?? [1, ["chain"], ["scarf"]];
	const [mayJewel, mayGlasses, mayRings, mayWatch, mayHat] = [
		d.next() * 10,
		d.next(),
		d.next(),
		d.next(),
		d.next() * 10,
	];
	const jewel = d.next();
	// Bare legs show under these.
	const skirted =
		!man && (worn.bottom === "none" || /Skirt|culottes/.test(worn.bottom));
	const [mayTights, legwear] = [
		d.next(),
		d.of(["black", "black", "grey", "navy", "brown", "wine"]),
	];
	const mine = man ? jewels[2] : jewels[1];
	const wear: Omit<Outfit, "frameColour" | "jewelColour" | "jewelSize"> = {
		...worn,
		topColour,
		overColour: suited ? bottomColour : own,
		bottomColour,
		shoeColour,
		// The waistcoat over a shirt goes with the trousers.
		trimColour:
			worn.top === "shirtVest"
				? bottomColour
				: (trims[Math.floor(trim * trims.length)] ?? "#d9d3c6"),
		pattern: d.of(set.patterns ?? ["plain"]),
		overPattern: suited || tweeds.has(worn.over) ? cloth : "plain",
		bottomPattern: jeans ? "denim" : suited ? cloth : skirt,
		fit: d.in(low, high),
		// By the same throw as the watch, so that nothing else about anybody changes.
		pushed: mayWatch > 0.85 ? 0.8 : 0,
		glasses:
			mayGlasses < (age > 50 ? 0.45 : 0.2)
				? d.of(["round", "square", "square", "half"])
				: "none",
		earrings:
			mayRings < (man ? 0.08 : 0.6)
				? d.of(["hoops", "studs", "drops"])
				: "none",
		watch: mayWatch < 0.35 ? d.of(["watch", "watch", "bangles"]) : "none",
		necklace:
			mayJewel < jewels[0] && mine.length
				? mine[Math.floor(jewel * mine.length)]!
				: "none",
		belt: who.belt ? d.of(["none", "brown", "black", "tan"]) : "none",
		tights: skirted && mayTights < 0.45 ? legwear : "none",
	};
	const kind = pick(
		hairKinds,
		hairKinds.map(({ women, men, ages, coily: [low, high] }) =>
			age < ages[0] || age > ages[1] || coily < low || coily > high
				? 0
				: man
					? men
					: women,
		),
	).name;
	const balding = d.next();
	const which = d.of(["receding", "crown", "horseshoe"] as const);
	const old = man ? Math.max(0, (age - 36) / 60) : 0;
	const hats = who.hat ?? [0.4, ["beanie"]];
	const hair: Partial<Hairdo> = {
		kind,
		long: d.in(-0.6, 0.6),
		full: d.in(-0.5, 0.6),
		part: d.of([-1, 1, -0.6, 0.6, 0]),
		fringe: d.in(-0.7, 0.7),
		line: d.in(-0.6, 0.6),
		recess: d.next() * (man ? 0.2 + old : 0.15),
		// Nobody ties up what does not grow on the crown.
		bald: balding >= old || knotted.test(kind) ? "none" : which,
		hat: mayHat < hats[0] ? d.of(hats[1]) : "none",
		hatColour: d.of([
			"#c08a34",
			"#6d2f38",
			"#3d5748",
			"#333c5c",
			"#85858a",
			"#6b4a35",
			"#b3aca0",
			"#2f6064",
		]),
	};
	return { persona: who.name, wear, hair };
}
