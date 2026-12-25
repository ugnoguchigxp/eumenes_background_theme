/** What can be chosen of a person: the kinds of each feature, and the colours. */
import type { ShapingName } from "./sculpt";

/** Measures of people's own go by spreads among them, shapings by steps. */
export type FaceDials = Partial<Record<string, number>>;
export interface Kind {
	name: string;
	label: string;
	dials: FaceDials;
}
const kind = (
	name: string,
	label: string,
	dials: FaceDials & Partial<Record<ShapingName, number>> = {},
): Kind => ({ name, label, dials });

export const kinds = {
	contour: [
		kind("own", "そのまま"),
		kind("oval", "卵型", {
			jawWidth: -1.6,
			jawWide: -0.3,
			chinWide: -0.4,
			cheekFullness: 0.5,
			templeWidth: 0.6,
		}),
		kind("round", "丸顔", {
			faceLength: -2.4,
			cheekFull: 0.65,
			jawWide: 0.4,
			chinLength: -1,
			chinWide: 0.2,
			jawLong: -0.4,
		}),
		kind("long", "面長", {
			faceLength: 2.6,
			jawLong: 0.8,
			foreheadHeight: 1,
			cheekboneOut: -0.4,
			headWide: -0.3,
		}),
		kind("square", "四角", {
			jawWide: 1.15,
			jawCorner: 0.14,
			chinWide: 0.95,
			jawWidth: 0.7,
		}),
		kind("triangle", "逆三角", {
			jawWide: -0.8,
			chinWide: -0.45,
			templeWidth: 1.5,
			headWide: 0.3,
			chinLong: 0.2,
		}),
		kind("diamond", "ひし形", {
			cheekboneOut: 0.75,
			jawWide: -0.5,
			templeWidth: -1,
			chinWide: -0.2,
		}),
		kind("base", "ベース型", {
			jawWide: 0.95,
			jawCorner: 0.14,
			chinWide: -0.6,
			cheekboneOut: 0.4,
		}),
		kind("strongChin", "長いあご", {
			chinLong: 0.9,
			chinOut: 0.32,
			chinWide: 0.2,
		}),
		kind("shortChin", "小さいあご", {
			chinLong: -0.6,
			chinOut: -0.28,
			chinWide: -0.3,
		}),
		kind("plump", "ふっくら", {
			cheekFull: 0.7,
			jawWide: 0.45,
			cheekFullness: 0.8,
			chinWide: 0.4,
			chinLong: -0.2,
		}),
		kind("hollow", "ほおがこけた", {
			cheekFull: -0.9,
			cheekboneOut: 0.5,
			cheekboneFront: 0.4,
			cheekFullness: -1.4,
		}),
	],
	eyes: [
		kind("own", "そのまま"),
		kind("round", "丸い", {
			eyeUpper: 0.96,
			eyeLower: 0.72,
			eyeOuter: -0.64,
			eyeSize: 0.4,
		}),
		kind("almond", "アーモンド", {
			eyeOuter: 0.56,
			eyeTilt: 0.4,
			eyeUpper: 0.24,
		}),
		kind("long", "切れ長", {
			eyeOuter: 1.12,
			eyeInner: 0.64,
			eyeUpper: -0.56,
			eyeTilt: 0.56,
		}),
		kind("upturned", "つり目", {
			eyeTilt: 1.28,
			eyeOuterLift: 0.96,
			eyeInner: 0.48,
		}),
		kind("drooping", "たれ目", {
			eyeTilt: -1.12,
			eyeOuterLift: -0.96,
			eyeLower: 0.4,
		}),
		kind("sleepy", "眠そう", { eyeUpper: -1.2, eyeHood: 0.64 }),
		kind("big", "大きい", { eyeSize: 1.2, eyeUpper: 0.56 }),
		kind("small", "小さい", { eyeSize: -0.96, eyeUpper: -0.32 }),
		kind("deep", "彫りが深い", {
			eyeOut: -0.7,
			browOut: 0.8,
			eyeDepth: 1.4,
			noseRoot: 0.4,
		}),
		kind("flat", "はれぼったい", {
			eyeDepth: -1.0,
			browOut: -0.35,
			eyeUpper: -0.48,
			eyeHood: 0.48,
			eyeOut: 0.1,
		}),
		kind("narrow", "細い", { eyeUpper: -1.12, eyeLower: -0.8, eyeOuter: 0.48 }),
		kind("wide", "離れた", { eyeApart: 1.28, eyeSize: 0.24 }),
		kind("close", "寄った", { eyeApart: -1.12 }),
	],
	nose: [
		kind("own", "そのまま"),
		kind("straight", "すっと高い", {
			noseBridge: 2.4,
			noseRoot: 0.75,
			noseBridgeWidth: -0.52,
			nostrils: -0.3,
		}),
		kind("low", "低い", {
			noseBridge: -1.6,
			noseRoot: -0.5,
			noseTipOut: -0.3,
			noseBridgeWidth: 0.45,
		}),
		kind("hooked", "わし鼻", {
			noseHump: 1.5,
			noseTipHeight: -0.9,
			noseTipOut: 0.45,
		}),
		kind("upturned", "上向き", {
			noseTipHeight: 0.85,
			noseHump: -0.4,
			noseUpturn: 1.2,
		}),
		kind("round", "だんご鼻", {
			noseTip: 1,
			nostrils: 0.7,
			noseBridge: -0.75,
		}),
		kind("narrow", "細い", {
			noseWidth: -2.25,
			nostrils: -0.9,
			noseTip: -0.75,
			noseBridgeWidth: -0.9,
		}),
		kind("broad", "広い", {
			noseWidth: 2.4,
			nostrils: 1.2,
			noseBridgeWidth: 0.9,
		}),
		kind("long", "長い", {
			noseLength: 2.4,
			noseTipHeight: -0.6,
			noseTipOut: 0.35,
		}),
		kind("button", "小さい", {
			noseSize: -0.85,
			noseTipHeight: 0.52,
			noseHump: -0.45,
		}),
		kind("big", "大きい", { noseSize: 1.2 }),
		kind("flared", "小鼻が張った", { nostrils: 0.95, nostrilHeight: 0.6 }),
	],
	mouth: [
		kind("own", "そのまま"),
		kind("thin", "薄い", {
			lipUpperFull: -1.15,
			lipLowerFull: -1.15,
			upperLip: -1.35,
			lowerLip: -1.05,
		}),
		kind("full", "厚い", {
			lipUpperFull: 0.93,
			lipLowerFull: 1.08,
			mouthOut: 0.18,
		}),
		kind("small", "小さい", { mouthSize: -1.86 }),
		kind("wide", "大きい", { mouthWide: 0.93, mouthSize: 0.16 }),
		kind("smiling", "口角が上がった", { mouthCorner: 1.05, mouthWide: 0.46 }),
		kind("stern", "口角が下がった", { mouthCorner: -1.16 }),
		kind("pouting", "下唇が厚い", { lipLowerFull: 1.38, lipUpperFull: -0.46 }),
		kind("bow", "上唇が山形", {
			lipBow: 1.86,
			lipUpperFull: 0.7,
			mouthWide: -0.7,
		}),
		kind("forward", "口もとが出た", { mouthOut: 0.4, chinOut: -0.15 }),
	],
	ears: [
		kind("own", "そのまま"),
		kind("small", "小さい", { earSize: -0.6 }),
		kind("large", "大きい", { earSize: 0.7 }),
		kind("open", "立った", { earOut: 0.9 }),
		kind("lobed", "耳たぶが大きい", { earLobe: 1.1, earSize: 0.2 }),
		kind("pointed", "とがった", { earPoint: 1.15, earSize: 0.08 }),
	],
} satisfies Record<string, Kind[]>;
export type Feature = keyof typeof kinds;

/** A brow in millimetres on the standing face: from the nose, over its highest point, to its end. */
export interface Brow {
	name: string;
	label: string;
	line: [
		inner: [number, number],
		peak: [number, number],
		end: [number, number],
	];
	/** Half its height at the start, the middle, the peak and the end. */
	thick: [number, number, number, number];
	/** Up to 1: no gap between the strokes. */
	dense: number;
}
const brow = (
	name: string,
	label: string,
	line: Brow["line"],
	thick: Brow["thick"],
	dense = 0.6,
): Brow => ({ name, label, line, thick, dense });
export const brows = [
	brow(
		"natural",
		"自然",
		[
			[12.5, 1617.5],
			[38, 1622.8],
			[56.5, 1615.6],
		],
		[3.2, 4.4, 3.6, 0.9],
	),
	brow(
		"straight",
		"まっすぐ",
		[
			[12, 1619],
			[36, 1620.6],
			[56, 1618.2],
		],
		[3.2, 3.9, 3.4, 1],
	),
	brow(
		"boldStraight",
		"太いまっすぐ",
		[
			[11.5, 1618.4],
			[37, 1620.6],
			[56, 1617.6],
		],
		[4.4, 5.6, 5, 1.5],
		0.75,
	),
	brow(
		"softArch",
		"ゆるい弧",
		[
			[13, 1617],
			[36, 1624.2],
			[56.5, 1616],
		],
		[2.6, 3.3, 2.7, 0.7],
	),
	brow(
		"highArch",
		"高い弧",
		[
			[13.5, 1616.4],
			[39, 1627.6],
			[57.5, 1616.6],
		],
		[2.4, 3, 2.4, 0.6],
		0.65,
	),
	brow(
		"angled",
		"角のある",
		[
			[12, 1616],
			[44, 1626.6],
			[57, 1617.4],
		],
		[3, 4, 3.8, 0.6],
		0.7,
	),
	brow(
		"rising",
		"上がり眉",
		[
			[12, 1614.6],
			[46, 1626.4],
			[58, 1624],
		],
		[3.2, 4, 3.4, 0.9],
		0.68,
	),
	brow(
		"sinking",
		"下がり眉",
		[
			[13, 1622.6],
			[30, 1622.8],
			[55, 1612.8],
		],
		[3, 3.8, 3.4, 1.1],
	),
	brow(
		"thin",
		"細い",
		[
			[13.5, 1617.4],
			[39, 1624.6],
			[57, 1616.8],
		],
		[1.4, 1.8, 1.4, 0.4],
		0.75,
	),
	brow(
		"short",
		"短い",
		[
			[13, 1618],
			[32, 1622],
			[46, 1619.4],
		],
		[3.2, 4, 3.2, 1.1],
	),
	brow(
		"shortBold",
		"短くて太い",
		[
			[12.5, 1618.2],
			[30, 1621.4],
			[45, 1618.6],
		],
		[5, 6.4, 5.4, 2.2],
		0.74,
	),
	brow(
		"dots",
		"まろ眉",
		[
			[19, 1622],
			[26, 1623.4],
			[33, 1622],
		],
		[3.4, 4.6, 4.2, 2.6],
		0.5,
	),
	brow(
		"long",
		"長く流れる",
		[
			[12, 1617.4],
			[42, 1623.6],
			[62.5, 1614],
		],
		[2.8, 3.6, 2.9, 0.6],
	),
	brow(
		"bushy",
		"もじゃもじゃ",
		[
			[9, 1617.8],
			[37, 1622.8],
			[58.5, 1615.4],
		],
		[5.4, 6.8, 6, 2.2],
		0.4,
	),
	brow(
		"joined",
		"つながり気味",
		[
			[3.5, 1617],
			[35, 1622],
			[57, 1615.6],
		],
		[2.4, 5, 4.2, 1.1],
		0.5,
	),
];
/** Where a beard grows: the upper lip, below the lower lip, the chin, along the jaw, the cheeks. */
const beard = (
	name: string,
	label: string,
	zones: [number, number, number, number, number],
	dense = 1,
) => ({ name, label, zones, dense });
export const beards = [
	beard("none", "なし", [0, 0, 0, 0, 0], 0),
	beard("shadow", "そりあと", [1, 1, 1, 1, 0.6], 0.3),
	beard("stubble", "無精ひげ", [1, 1, 1, 1, 0.7], 0.55),
	beard("moustache", "口ひげ", [1, 0, 0, 0, 0]),
	beard("goatee", "あごひげ", [0, 1, 1, 0, 0]),
	beard("circle", "口とあご", [1, 1, 1, 0.15, 0]),
	beard("strap", "もみあげからあご", [0, 0, 0.8, 1, 0]),
	beard("full", "全体", [1, 1, 1, 1, 0.8]),
	beard("trimmed", "短く整えたひげ", [1, 1, 1, 1, 0]),
	beard("outline", "あごの線と細い口ひげ", [0, 0, 0, 1, -1]),
	// What stands off the face of these is built in ./hair-beard.ts.
	beard("longFull", "長いひげ", [1, 1, 1, 1, 0.8]),
	beard("bigMoustache", "立派な口ひげ", [0, 0, 0, 0, 0]),
	beard("longGoatee", "長いあごひげ", [0, 1, 1, 0, 0]),
];

/** Tones of skin from light to dark, each with room between them; and what goes with where people come from. */
export const skins = [
	"#fcd7b3",
	"#fac898",
	"#f3b680",
	"#e3a068",
	"#cc864f",
	"#ab693d",
	"#85492b",
	"#6b3b28",
];
export const hairs = {
	black: ["黒", "#1e1b1c"],
	blueBlack: ["青みの黒", "#20242c"],
	darkBrown: ["こげ茶", "#32251f"],
	brown: ["茶", "#523a2a"],
	chestnut: ["栗色", "#6d432c"],
	lightBrown: ["明るい茶", "#806146"],
	darkBlond: ["暗い金", "#ab8148"],
	honey: ["はちみつ色", "#c48c45"],
	blond: ["金", "#d7a858"],
	paleBlond: ["淡い金", "#dcc698"],
	auburn: ["赤茶", "#7a4029"],
	copper: ["赤毛", "#b0612f"],
	grey: ["灰", "#86837f"],
	silver: ["銀", "#b3b0ab"],
	white: ["白", "#e0dbd1"],
	lilac: ["藤色に染めた", "#b397b6"],
	blue: ["青に染めた", "#475f8f"],
	rose: ["桃色に染めた", "#c08a92"],
	moss: ["緑に染めた", "#6d8a70"],
} as const;
/** Colours nobody is born with. */
export const dyes = ["lilac", "blue", "rose", "moss"] as const;
/** The colour of brows and beard: whoever dyes their hair leaves those as they are. */
export const undyed = (hair: Hair) =>
	hairs[(dyes as readonly string[]).includes(hair) ? "brown" : hair][1];
/** What spectacles and jewellery are made of; the usual ones stand twice. */
export const frames = [
	"#2f2724",
	"#2f2724",
	"#6b4330",
	"#9a7f4e",
	"#83868c",
	"#6e3a3c",
] as const;
export const metals = ["#c3a062", "#c3a062", "#c2c4c8", "#c29a85"] as const;
export const irises = {
	darkBrown: ["こげ茶", "#33221a"],
	brown: ["茶", "#573a25"],
	hazel: ["はしばみ", "#64512e"],
	green: ["緑", "#5b6c50"],
	blue: ["青", "#5b7186"],
	grey: ["灰", "#747c80"],
} as const;
export type Hair = keyof typeof hairs;
export type Iris = keyof typeof irises;

export const origins = {
	middleEastern: {
		label: "中東系",
		skin: [0.28, 0.6],
		hair: ["black", "darkBrown", "brown"],
		iris: ["darkBrown", "brown", "hazel"],
	},
	asian: {
		label: "アジア系",
		skin: [0.1, 0.5],
		hair: ["black", "black", "darkBrown"],
		iris: ["darkBrown", "darkBrown", "brown"],
	},
	white: {
		label: "白人系",
		skin: [0, 0.32],
		hair: ["darkBrown", "brown", "lightBrown", "blond", "auburn"],
		iris: ["brown", "hazel", "green", "blue", "grey"],
	},
	black: {
		label: "黒人系",
		skin: [0.6, 1],
		hair: ["black", "black", "darkBrown"],
		iris: ["darkBrown", "darkBrown", "brown"],
	},
} satisfies Record<
	string,
	{ label: string; skin: [number, number]; hair: Hair[]; iris: Iris[] }
>;
export type Origin = keyof typeof origins;

/** Looks that are met with, each a mixture of the four groups that the model knows apart. */
export interface Blend {
	name: string;
	label: string;
	of: Partial<Record<Origin, number>>;
	skin: [light: number, dark: number];
	hair: Hair[];
	iris: Iris[];
	/** How tightly hair curls, 0 straight to 1. */
	coily: [low: number, high: number];
}
const dark: Hair[] = ["black", "black", "blueBlack", "darkBrown"];
export const blends: Blend[] = [
	{
		name: "eastAsian",
		label: "東アジア風",
		of: { asian: 1 },
		skin: [0.06, 0.34],
		hair: [...dark, "darkBrown", "brown"],
		iris: ["darkBrown", "darkBrown", "brown"],
		coily: [0, 0.2],
	},
	{
		name: "southeastAsian",
		label: "東南アジア風",
		of: { asian: 0.8, black: 0.1, middleEastern: 0.1 },
		skin: [0.28, 0.56],
		hair: dark,
		iris: ["darkBrown", "darkBrown", "brown"],
		coily: [0, 0.35],
	},
	{
		name: "southAsian",
		label: "南アジア風",
		of: { middleEastern: 0.65, asian: 0.2, black: 0.15 },
		skin: [0.4, 0.76],
		hair: dark,
		iris: ["darkBrown", "brown"],
		coily: [0.05, 0.5],
	},
	{
		name: "middleEastern",
		label: "中東風",
		of: { middleEastern: 1 },
		skin: [0.24, 0.5],
		hair: ["black", "darkBrown", "darkBrown", "brown"],
		iris: ["darkBrown", "brown", "hazel"],
		coily: [0.1, 0.6],
	},
	{
		name: "northEuropean",
		label: "北欧風",
		of: { white: 1 },
		skin: [0, 0.14],
		hair: ["blond", "paleBlond", "darkBlond", "lightBrown", "copper", "auburn"],
		iris: ["blue", "blue", "grey", "green"],
		coily: [0, 0.4],
	},
	{
		name: "southEuropean",
		label: "南欧風",
		of: { white: 0.7, middleEastern: 0.3 },
		skin: [0.12, 0.36],
		hair: ["darkBrown", "brown", "chestnut", "black", "lightBrown"],
		iris: ["brown", "hazel", "green", "darkBrown"],
		coily: [0.05, 0.6],
	},
	{
		name: "latin",
		label: "ラテン風",
		of: { white: 0.4, asian: 0.25, middleEastern: 0.2, black: 0.15 },
		skin: [0.22, 0.55],
		hair: ["black", "darkBrown", "brown", "chestnut"],
		iris: ["darkBrown", "brown", "hazel"],
		coily: [0.05, 0.65],
	},
	{
		name: "westAfrican",
		label: "西アフリカ風",
		of: { black: 1 },
		skin: [0.68, 1],
		hair: ["black", "black", "darkBrown"],
		iris: ["darkBrown", "darkBrown", "brown"],
		coily: [0.85, 1],
	},
	{
		name: "eastAfrican",
		label: "東アフリカ風",
		of: { black: 0.65, middleEastern: 0.35 },
		skin: [0.58, 0.88],
		hair: ["black", "darkBrown"],
		iris: ["darkBrown", "brown"],
		coily: [0.65, 1],
	},
	{
		name: "pacific",
		label: "太平洋風",
		of: { asian: 0.55, black: 0.35, white: 0.1 },
		skin: [0.42, 0.68],
		hair: ["black", "darkBrown", "darkBrown"],
		iris: ["darkBrown", "brown"],
		coily: [0.2, 0.75],
	},
	{
		name: "afroEuropean",
		label: "アフリカとヨーロッパの間",
		of: { black: 0.5, white: 0.5 },
		skin: [0.4, 0.66],
		hair: ["darkBrown", "black", "chestnut", "darkBlond"],
		iris: ["brown", "hazel", "darkBrown", "green"],
		coily: [0.6, 0.9],
	},
];

/** Where skin is tattooed: from and to, in millimetres from the shoulder, of the left arm and of the right. */
const inked = (
	name: string,
	label: string,
	arms: [number, number, number, number],
) => ({ name, label, arms });
export const tattoos = [
	inked("none", "なし", [0, 0, 0, 0]),
	inked("upper", "左の二の腕", [96, 236, 0, 0]),
	inked("sleeve", "左腕ぜんぶ", [96, 462, 0, 0]),
	inked("forearm", "右のひじから下", [0, 0, 282, 456]),
	inked("forearms", "両方のひじから下", [282, 456, 282, 456]),
];
/** Tights and long socks: painted on the legs, below what is worn over them, up to so many millimetres. */
export const tights: {
	name: string;
	label: string;
	colour?: string;
	to?: number;
	ringed?: boolean;
}[] = [
	{ name: "none", label: "なし" },
	{ name: "black", label: "黒", colour: "#2b2a2e" },
	{ name: "grey", label: "灰色", colour: "#6a6a70" },
	{ name: "navy", label: "紺", colour: "#343b52" },
	{ name: "brown", label: "茶", colour: "#5b4438" },
	{ name: "wine", label: "えんじ", colour: "#5c3039" },
	{ name: "white", label: "白", colour: "#ded9cd" },
	{ name: "whiteSocks", label: "白の長い靴下", colour: "#ded9cd", to: 432 },
	{ name: "navySocks", label: "紺の長い靴下", colour: "#343b52", to: 432 },
	{ name: "greySocks", label: "灰色の長い靴下", colour: "#77767a", to: 432 },
	{
		name: "ringedSocks",
		label: "線の入った長い靴下",
		colour: "#5c3039",
		to: 432,
		ringed: true,
	},
];
